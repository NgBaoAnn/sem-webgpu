import { chromium } from "playwright-core";
import { createServer } from "vite";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as sleep } from "node:timers/promises";

const exec = promisify(execFile);

// Timestamp at the Node client, just like capture() does for SSE. Keep the
// original browser times separately to quantify the automation overhead.
export async function openBrowser(env, memory) {
  const server = await createServer({ server: { host: "127.0.0.1", port: 0, hmr: false }, logLevel: "error" });
  let browser, sampling = false, sampler, active;
  async function close() {
    sampling = false;
    await sampler;
    try { await browser?.close(); } finally { await server.close(); }
  }
  try {
    await server.listen();
    browser = await chromium.launch({ channel: "chrome", headless: false });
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
    if (process.platform === "darwin") {
      const cdp = await browser.newBrowserCDPSession();
      async function sample() {
        const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
        const pids = processInfo.map(p => p.id).filter(id => id > 0);
        const { stdout: rss } = await exec("ps", ["-o", "rss=", "-p", pids.join(",")], { encoding: "utf8" });
        const mb = rss.trim().split(/\s+/).reduce((sum, kb) => sum + Number(kb), 0) * 1024 / 1e6;
        memory.push({ ms: performance.now(), phase: active?.id ?? (env.load ? "ready" : "load"), mb });
      }
      env.memory_method = "CDP Chrome process RSS sum via ps, decimal MB, 250 ms sleep";
      await sample();
      memory[0].phase = "baseline";
      sampling = true;
      sampler = (async () => {
        while (sampling) {
          await sleep(250);
          if (sampling) await sample();
        }
      })().catch(() => { env.memory_error = "RSS sampling interrupted"; });
    }
    env.load = await page.evaluate(async () => {
      window.engine = await window.api.loadLocal();
      return window.engine.load;
    });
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
      return active;
    }
    return { run, close };
  } catch (error) {
    await close();
    throw error;
  }
}
