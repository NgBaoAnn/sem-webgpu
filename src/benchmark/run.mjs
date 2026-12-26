import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { isDeepStrictEqual as equal } from "node:util";
import os from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { capture, connection } from "../cloud/stream.mjs";
import { protocol, schedule } from "./protocol.mjs";
import { vram, watchGpu } from "./memory.mjs";
import { startServer } from "./server.mjs";
import { analyze, chart, displaySummary } from "./analysis.mjs";
import pkg from "../../package.json" with { type: "json" };

const read = async path => JSON.parse(await readFile(path, "utf8"));
const save = (path, data) => writeFile(path, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

// Open one engine at a time for a round and record what it costs to hold it.
function laptopEngines(env, memory, openBrowser) {
  let key, engine;
  env.loads = { A: [], B: [] };
  async function close() {
    if (!engine) return;
    engine.entry.vram_mb = vram();
    const { samples, arm, round, gpu } = engine;
    gpu.stop();
    // Idle gaps would hide the clock the model actually ran at.
    engine.entry.gpu = gpu.samples.filter(s => engine.busy.some(([from, to]) => s.ms >= from && s.ms <= to));
    await engine.close();
    memory.push(...samples.map(s => ({ arm, round, ...s })));
    engine = null;
    await sleep(3000); // let the driver release memory before the next baseline
  }
  async function run(task) {
    const { arm, round } = task;
    if (key !== arm + round) {
      await close();
      const samples = [], info = {}, vram_baseline_mb = vram();
      const opened = arm === "A" ? await startServer(samples, info) :
        // Chrome on Windows ignores powerPreference and would use the integrated GPU.
        await openBrowser(info, samples, ["--force_high_performance_gpu"]);
      const entry = { round, seconds: info.load.seconds, vram_baseline_mb, ...(arm === "B" && { load: info.load }) };
      engine = { ...opened, entry, samples, arm, round, busy: [], gpu: watchGpu() };
      if (arm === "B" && info.load.vendor !== "nvidia") throw Error("Chrome did not select the NVIDIA GPU used by arm A");
      const { load, ...rest } = info;
      Object.assign(env, rest);
      env.loads[arm].push(entry);
      key = arm + round;
      console.log("round", round, arm, "load (s)", entry.seconds.toFixed(2));
    }
    await engine.front?.();
    const from = performance.now(), raw = await engine.run(task);
    if (task.phase === "measure") engine.busy.push([from, performance.now()]);
    return raw;
  }
  return { run, close };
}

export async function runBenchmark(mode) {
  if (mode === "ab") connection(); // validate credentials and budget before starting Chrome
  await import("../../scripts/model.js");
  const { openBrowser } = await import("./browser.mjs");
  const runId = "bench-" + mode + "-" + Date.now() + "-" + randomUUID().slice(0, 8);
  const dir = join("results", runId);
  const env = { kind: "benchmark", runId, mode, protocol, started: new Date().toISOString(),
    node: process.version, os: os.platform(), release: os.release(), cpu: os.cpus()[0].model,
    ram_bytes: os.totalmem(), transformers: pkg.dependencies["@huggingface/transformers"],
    clock: "Node performance.now() ms, fetch (A) or Playwright (B) send to content ID receipt",
    token_count: "generated IDs excluding special tokens", commit: git("rev-parse", "HEAD"),
    dirty: Boolean(git("status", "--porcelain", "--", "src", "scripts", "data", "package*.json", "vite.config.js")) };
  if (env.os === "darwin") env.macos = execFileSync("sw_vers", ["-productVersion"], { encoding: "utf8" }).trim();
  if (mode === "ab") {
    env.budget = { credit_usd: Number(process.env.B1_CREDIT_USD), zero_spend_confirmed: true,
      max_slots: 64, source: "operator confirmation, not a billing statement" };
  }
  if (env.os === "win32") {
    env.power = execFileSync("powershell", ["-NoProfile", "-Command", "Add-Type -A System.Windows.Forms;" +
      "'AC ' + [Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus + ', ' + (powercfg /getactivescheme)"],
      { encoding: "utf8" }).trim();
  }
  const memory = [], laptop = mode === "laptop";
  console.log(dir);
  const browser = laptop ? laptopEngines(env, memory, openBrowser) : await openBrowser(env, memory);
  let state;
  try {
    await mkdir("results", { recursive: true });
    await mkdir(dir);
    await mkdir(join(dir, "raw"));
    if (!laptop) await save(join(dir, "environment.json"), env);
    const plan = schedule(env);
    state = plan.next();
    while (!state.done) {
      const task = state.value;
      if (task.arm === "B") await browser.front?.();
      const raw = task.arm === "A" && !laptop ? await capture(task) : await browser.run(task);
      const entry = { task, raw };
      await save(join(dir, "raw", task.file), entry);
      console.log(task.file, raw.error ?? "");
      state = plan.next(entry);
    }
  } finally {
    await browser.close();
    if (laptop) await save(join(dir, "environment.json"), env); // loads are known only now
  }
  await save(join(dir, "memory.json"), { samples: memory, error: env.memory_error ?? null });
  const summary = analyze(env, state.value, memory);
  await save(join(dir, "summary.json"), summary);
  await writeFile(join(dir, "chart.svg"), chart(summary), { flag: "wx" });
  displaySummary(summary);
  console.log(dir);
  if (!summary.complete) process.exitCode = 1;
  return summary;
}

export async function verifyBenchmark(dir, env) {
  if (!equal(env.protocol, protocol) || !["ab", "laptop", "local"].includes(env.mode)) throw Error("Protocol mismatch");
  const plan = schedule(env);
  let state = plan.next();
  while (!state.done) state = plan.next(await read(join(dir, "raw", state.value.file)));
  if ((await readdir(join(dir, "raw"))).filter(f => f.endsWith(".json")).length !== state.value.rows.length) {
    throw Error("Unexpected raw logs");
  }
  const memory = await read(join(dir, "memory.json"));
  const summary = analyze({ ...env, memory_error: memory.error }, state.value, memory.samples);
  // JSON drops absent optional fields.
  if (!equal(JSON.parse(JSON.stringify(summary)), await read(join(dir, "summary.json"))) ||
      chart(summary) !== await readFile(join(dir, "chart.svg"), "utf8")) throw Error("Replay differs: " + dir);
  return summary;
}

export async function replayBenchmark(dir, env) {
  const summary = await verifyBenchmark(dir, env);
  console.log("replay", dir);
  displaySummary(summary);
  console.log("Replay matches summary.json and chart.svg");
  if (!summary.complete) process.exitCode = 1;
  return summary;
}
