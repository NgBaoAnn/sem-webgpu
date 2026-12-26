import { mkdir, writeFile, readFile, readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { capture, summarize, isContent } from "./stream.mjs";
import { summarize as localMetrics } from "../local/metrics.js";
import { published, earlier, displayStudy } from "../benchmark/comparison.mjs";
import probes from "./probes.json" with { type: "json" };

const read = async path => JSON.parse(await readFile(path, "utf8"));
const write = (path, data) => writeFile(path, JSON.stringify(data, null, 2) + "\n", { flag: "wx" });

function display(rows) {
  console.table(rows.map(row => ({
    prompt: row.id,
    API: row.deployment,
    tokens: row.tokens,
    "TTFT (ms)": row.ttft_ms?.toFixed(2) ?? "-",
    "token/s": row.tokens_s?.toFixed(2) ?? "-",
    status: row.error ?? row.speed_unavailable ?? "ok",
  })));
}

async function run(port) {
  const deployment = port ? "loopback" : "modal";
  const dir = join("results", deployment + "-" + new Date().toISOString().replaceAll(":", "-") +
    "-" + randomUUID().slice(0, 8));
  let git = null, dirty = null;
  try {
    git = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    dirty = Boolean(execFileSync("git", ["status", "--porcelain", "--", "src", "package.json"],
      { encoding: "utf8" }).trim());
  } catch { /* ZIP without Git */ }
  const rows = [];
  for (const probe of probes) {
    const raw = await capture(probe, { port });
    if (!rows.length) {
      await mkdir(join(dir, "raw"), { recursive: true });
      await write(join(dir, "environment.json"), {
        phase: "probe", deployment, git, dirty, node: process.version, os: process.platform,
        clock: "performance.now() ms", token_count: "generated IDs excluding special tokens",
      });
    }
    await write(join(dir, "raw", probe.id + ".json"), raw);
    const row = summarize(raw);
    rows.push(row);
    display([row]);
    if (row.error) {
      process.exitCode = 1;
      break;
    }
  }
  await write(join(dir, "summary.json"), { mode: "probe", rows });
  console.log("probe", dir);
}

async function replayLocal(dir, env) {
  const rows = [];
  for (const phase of ["warmup-1", "warmup-2", "trial-1", "trial-2"]) {
    const log = await read(join(dir, "raw", phase + ".json"));
    if (log.backend !== "webgpu" || !(log.gpu_dispatches > 0) ||
        log.phase !== phase || log.runId !== env.runId || !isDeepStrictEqual(log.load, env.load)) {
      throw Error("Invalid WebGPU provenance: " + phase);
    }
    const events = log.events.map(({ ms, raw }) => ({ ms, ids: raw.filter(isContent) }));
    const metrics = localMetrics(events);
    if (!isDeepStrictEqual(metrics, log.metrics) ||
        events.some((e, i) => !isDeepStrictEqual(e.ids, log.events[i].ids))) {
      throw Error("WebGPU replay differs: " + phase);
    }
    rows.push({ id: phase, deployment: log.backend, tokens: metrics.count,
      ttft_ms: metrics.ttft_ms, tokens_s: metrics.tokens_per_second });
  }
  const memory = await read(join(dir, "raw", "memory.json"));
  const delta = Math.max(...memory.map(s => s.mb)) - memory[0].mb;
  if (delta !== env.memory.delta_mb) throw Error("RSS mismatch");
  console.log("replay", dir, "cache:", env.load.cache, "RSS delta (MB):", delta.toFixed(2));
  display(rows);
  console.log("Replay matches WebGPU logs (warmup excluded from trials)");
}

async function replay(dir) {
  const env = await read(join(dir, "environment.json"));
  if (env.kind === "benchmark") return (await import("../benchmark/run.mjs")).replayBenchmark(dir, env);
  if (env.kind === "local-probe") return replayLocal(dir, env);
  const rawDir = join(dir, "raw");
  const names = (await readdir(rawDir)).filter(name => name.endsWith(".json")).sort();
  if (!names.length) throw Error("No raw logs");
  const rows = [];
  for (const name of names) rows.push(summarize(await read(join(rawDir, name))));
  console.log("replay", dir);
  display(rows);
  const original = await read(join(dir, "summary.json"));
  const byId = (a, b) => a.id.localeCompare(b.id);
  if (!isDeepStrictEqual(rows.sort(byId), original.rows.sort(byId))) throw Error("Replay differs from summary.json");
  console.log("Replay matches summary.json");
  if (rows.some(r => r.error)) process.exitCode = 1;
}

async function comparePublished(summaries) {
  const { verifyBenchmark } = await import("../benchmark/run.mjs");
  const cohort = [];
  for (const id of published) {
    const dir = join("results", id);
    const saved = summaries.find(s => s.runId === id);
    cohort.push(saved ?? await verifyBenchmark(dir, await read(join(dir, "environment.json"))));
  }
  displayStudy(cohort, summaries.filter(s => s.complete && ![...published, ...earlier].includes(s.runId)));
}

const [mode, arg, extra] = process.argv.slice(2);
try {
  if (extra) throw Error("Too many arguments");
  if ((!mode && process.env.B1_MODE) || mode === "--ab" || mode === "--laptop" || mode === "--local") {
    const selected = mode?.slice(2) ?? process.env.B1_MODE;
    if (arg || !["ab", "laptop", "local"].includes(selected)) throw Error("Expected laptop, ab or local");
    const summary = await (await import("../benchmark/run.mjs")).runBenchmark(selected);
    if (selected === "laptop" && summary.complete) await comparePublished([summary]);
  } else if (mode === "--cloud" && !arg) await run();
  else if (mode === "--loopback" && Number(arg) > 0) await run(Number(arg));
  else if (!mode || mode === "--replay") {
    if (arg) {
      const summary = await replay(arg);
      if (summary?.mode === "laptop" && summary.complete && !published.includes(summary.runId)) {
        await comparePublished([summary]);
      }
    } else {
      const names = (await readdir("results")).filter(n => /^(modal|loopback|local-probe|bench)-/.test(n)).sort();
      if (!names.length) throw Error("No saved runs");
      const laptops = [];
      for (const name of names) {
        const summary = await replay(join("results", name));
        if (summary?.mode === "laptop") laptops.push(summary);
      }
      await comparePublished(laptops);
    }
  } else throw Error("Expected --replay [run_dir] or --laptop, --local, --cloud, --ab");
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
