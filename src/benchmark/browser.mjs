import { chromium } from "playwright-core";
import { createServer } from "vite";
import { watchMemory } from "./memory.mjs";
import { windowsFocus } from "./window.mjs";

// Timestamp at the Node client, just like capture() does for SSE. Keep the
// original browser times separately to quantify the automation overhead.
export async function openBrowser(env, memory, args = []) {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0, hmr: false }, logLevel: "error" });
  let browser, watcher, active, focus, pid;
  async function close() {
    await watcher?.stop();
    focus?.close();
    try { await browser?.close(); } finally { await server.close(); }
  }
  try {
    await server.listen();
    // Everything is served from 127.0.0.1. Windows proxy detection can stall even loopback pages.
    env.chrome_args = ["--no-proxy-server", ...args];
    browser = await chromium.launch({ channel: "chrome", headless: false, args: env.chrome_args });
    env.browser = browser.version();
    const page = await browser.newPage();
    await page.addInitScript(() => {
      window.dispatches = 0;
      if (!window.GPUComputePassEncoder) return;
      const proto = GPUComputePassEncoder.prototype;
      for (const key of ["dispatchWorkgroups", "dispatchWorkgroupsIndirect"]) {
        const dispatch = proto[key];
        proto[key] = function (...args) {
          window.dispatches++;
          return dispatch.apply(this, args);
        };
      }
    });
    await page.exposeFunction("recordIds", ids => {
      active.received.push({ at_ms: performance.now(), ids });
    });
    await page.goto(server.resolvedUrls.local[0]);
    env.network = await page.evaluate(async () => {
      window.api = await import("/src/local/index.js");
      await window.api.checkGPU();
      return { effectiveType: navigator.connection?.effectiveType, rtt_ms: navigator.connection?.rtt };
    });
    if (["darwin", "win32"].includes(process.platform)) {
      const cdp = await browser.newBrowserCDPSession();
      const pids = async () => (await cdp.send("SystemInfo.getProcessInfo")).processInfo.map(p => p.id).filter(id => id > 0);
      watcher = await watchMemory(pids, () => active?.id ?? (env.load ? "ready" : "load"), memory, env);
    }
    if (process.platform === "win32") {
      const cdp = await browser.newBrowserCDPSession();
      pid = (await cdp.send("SystemInfo.getProcessInfo")).processInfo.find(p => p.type === "browser").id;
      focus = windowsFocus();
      await front();
    }
    env.load = await page.evaluate(async () => {
      window.engine = await window.api.loadLocal();
      return window.engine.load;
    });
    // Users look at the page they are waiting for, so measure with its window in front.
    async function front() {
      if (focus && !await focus.raise(pid)) throw Error("Could not bring Chrome to the front. Leave the desktop unlocked and idle.");
    }
    async function run({ id, prompt }) {
      active = { id, prompt, deployment: "webgpu", started: new Date().toISOString(),
        received: [], sent_ms: performance.now() };
      try {
        const log = await page.evaluate(async prompt => {
          const pending = [], before = window.dispatches;
          const out = await window.engine.run(prompt, undefined, ids => pending.push(window.recordIds(ids)));
          await Promise.all(pending);
          return { ...out, gpu_dispatches: window.dispatches - before };
        }, prompt);
        active.local = log;
      } catch {
        active.error = "webgpu_inference_failed";
      }
      if (focus) active.foreground = await focus.current() === pid;
      return active;
    }
    return { run, close, front, focus };
  } catch (error) {
    await close();
    throw error;
  }
}
