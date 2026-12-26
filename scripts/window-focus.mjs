// Same page, model and prompt. Only the window order changes: Chrome in front, then behind the previous window.
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { openBrowser } from "../src/benchmark/browser.mjs";
import { watchGpu } from "../src/benchmark/memory.mjs";
import { windowsFocus } from "../src/benchmark/window.mjs";
import { protocol } from "../src/benchmark/protocol.mjs";
import { stats } from "../src/benchmark/analysis.mjs";

if (process.platform !== "win32") throw Error("Windows only");
const before = windowsFocus();
const other = await before.current();
before.close();
const env = {}, rows = [], started = new Date();
const chrome = await openBrowser(env, [], ["--force_high_performance_gpu"]);
try {
  for (const probe of protocol.probes) await chrome.run(probe);
  const item = protocol.prompts.find(p => p.id === "p05");
  for (const front of [true, false, true, false, true, false]) {
    if (front) await chrome.front();
    else if (!await chrome.focus.raise(other)) throw Error("Could not raise the other window");
    await sleep(1500);
    const gpu = watchGpu();
    for (let i = 0; i < 3; i++) {
      const raw = await chrome.run(item);
      if (raw.error || raw.foreground !== front) throw Error("Window order changed during the test");
      rows.push({ front, ...raw.local.metrics });
    }
    gpu.stop();
    rows.slice(-3).forEach(r => { r.gpu = gpu.samples; });
    console.log(front ? "front " : "behind", rows.slice(-3).map(r => r.tokens_per_second.toFixed(1)).join(" "),
      "token/s", stats(gpu.samples.map(g => g.sm_mhz)).median, "MHz");
  }
} finally {
  await chrome.close();
}
const summary = Object.fromEntries([true, false].map(front => {
  const side = rows.filter(r => r.front === front);
  return [front ? "front" : "behind", { ttft_ms: stats(side.map(r => r.ttft_ms)), tokens_s: stats(side.map(r => r.tokens_per_second)) }];
}));
await mkdir("results", { recursive: true });
const file = "results/window-focus-" + started.getTime() + ".json";
await writeFile(file, JSON.stringify({ started: started.toISOString(), browser: env.browser, args: env.chrome_args,
  load: env.load, prompt: "p05", summary, rows }, null, 1) + "\n", { flag: "wx" });
console.log(summary, file);
