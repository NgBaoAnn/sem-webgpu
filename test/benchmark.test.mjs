import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { replayBenchmark } from "../src/benchmark/run.mjs";
import { analyze, chart, stats } from "../src/benchmark/analysis.mjs";
import { protocol, schedule } from "../src/benchmark/protocol.mjs";
import { model, generation } from "../src/local/config.js";
import { summarize } from "../src/local/metrics.js";

const base = { protocol, runId: "fixture", mode: "ab", load: { seconds: 5 } };
const env = base;
const loads = Object.fromEntries(["A", "B"].map((arm, i) => [arm, [3, 1, 2, 5, 4].map(n =>
  ({ seconds: n + i, load: { seconds: n + i }, vram_baseline_mb: 0, vram_mb: 10 * n,
    gpu: [{ sm_mhz: 100 * n }, { sm_mhz: 100 * n }, { sm_mhz: 2000 }] }))]));

// Synthetic data only. Run the real SSE decoder and scheduler without any I/O.
function simulate({ mode = "ab", differ, restart, single, mismatch, fail, badGPU, logs, exhausted } = {}) {
  const env = { ...base, mode, ...(mode === "laptop" && { loads }) };
  const plan = schedule(env);
  let state = plan.next(), slot = exhausted ? 63 : 0, container = "first";
  while (!state.done) {
    const task = state.value;
    const { id, prompt, round, arm } = task;
    const raw = { id, prompt, sent_ms: 10 };
    if (arm === "A") {
      if (restart && round && container === "first") container = "second";
      const deployment = mode === "ab" ? "modal" : "loopback";
      const meta = { type: "meta", ...protocol.spec, deployment, ...(mode === "laptop" && { load_s: loads.A[round - 1].seconds }),
        probe_ops: { CUDAExecutionProvider: { MatMulNBits: 2 } }, input_ids: [10], container,
        cold_start: slot === 0, slot: ++slot };
      const chunk = (at_ms, data) => ({ at_ms, base64: Buffer.from("data: " + JSON.stringify(data) + "\n\n").toString("base64") });
      raw.deployment = deployment;
      raw.http = fail ? 429 : 200;
      raw.chunks = [chunk(11, meta), chunk(20, { type: "token", id: 7 }),
        chunk(120, { type: "token", id: differ && id === "p02" ? 9 : 8 }), chunk(130, { type: "done", count: 2, text: "ok" })];
    } else {
      const first = 20 + round * 10 + (id.startsWith("p") ? Number(id.slice(1)) : 0);
      const events = [{ ms: first, raw: [7], ids: [7] }];
      if (!(single && id === "p01" && round === 1)) events.push({ ms: first + 50, raw: [8], ids: [8] });
      events.push({ ms: first + 55, raw: [151645], ids: [] });
      raw.deployment = "webgpu";
      raw.local = { backend: "webgpu", prompt, load: mode === "laptop" ? loads.B[round - 1].load : env.load, model, generation, gpu_dispatches: badGPU ? 0 : 12,
        input_ids: [mismatch ? 9 : 10], events, metrics: summarize(events) };
      if (mode === "laptop") raw.foreground = !(round === 2 && id === "p03");
      raw.received = events.map(e => ({ at_ms: 10 + e.ms, ids: e.raw }));
    }
    logs?.push({ task, raw });
    state = plan.next({ task, raw });
  }
  if (mode === "laptop") {
    return analyze(env, state.value, ["A", "B"].flatMap(arm => [1, 2, 3, 4, 5].flatMap(round =>
      [{ arm, round, mb: 50 }, { arm, round, mb: 50 + 100 * round }])));
  }
  return analyze(env, state.value, [{ mb: 460 }, { mb: 710 }, { mb: 600 }]);
}

test("fixed unique prompts and median for even, odd and missing samples", () => {
  assert.equal(protocol.prompts.length, 10);
  for (const key of ["id", "prompt"]) assert.equal(new Set(protocol.prompts.map(p => p[key])).size, 10);
  assert.deepEqual(stats([4, null, 7, 0, 9]), { n: 4, median: 5.5, min: 0, max: 9 });
  assert.equal(stats([]).median, null);
  assert.equal(stats([2, 40, 1]).median, 2);
});

test("5 alternating rounds, 50 per arm, nested medians, signed and percentage deltas", () => {
  const s = simulate();
  assert.equal(s.complete, true);
  assert.equal(s.rows.length, 108);
  assert.equal(s.rss.delta_mb, 250);
  for (const side of Object.values(s.results)) {
    assert.deepEqual(side.counts, { ttft_ms: 50, tokens_s: 50 });
    assert.equal(side.prompts.p10.files.length, 5);
  }
  for (let i = 1; i <= 5; i++) {
    assert.equal(s.rows.filter(r => r.round === i).map(r => r.arm).join(""), (i % 2 ? "AB" : "BA").repeat(10));
  }
  assert.deepEqual(s.results.B.headline.ttft_ms, { n: 5, median: 55.5, min: 35.5, max: 75.5 });
  assert.deepEqual(s.results.B.prompts.p01.ttft_ms, { n: 5, median: 51, min: 31, max: 71 });
  assert.deepEqual(s.delta.tokens_s, { difference: 10, percent: 100 });
  assert.deepEqual(s.delta.ttft_ms, { difference: 45.5, percent: 455 });
});

test("laptop mode pairs the loopback API with WebGPU, repeated loads and output agreement", () => {
  const s = simulate({ mode: "laptop", differ: true });
  assert.ok(s.complete);
  assert.equal(s.rows.length, 120);
  assert.equal(s.rows.filter(r => r.phase === "measure").map(r => r.arm).join(""),
    ["A", "B", "B", "A", "A", "B", "B", "A", "A", "B"].map(a => a.repeat(10)).join(""));
  assert.deepEqual(s.results.A.counts, { ttft_ms: 50, tokens_s: 50 });
  assert.deepEqual(s.loads.A.seconds, { n: 5, median: 3, min: 1, max: 5 });
  assert.deepEqual(s.loads.B.rss_delta_mb, { n: 5, median: 300, min: 100, max: 500 });
  assert.equal(s.loads.B.vram_delta_mb.median, 30);
  assert.deepEqual(s.loads.A.sm_mhz, { n: 5, median: 300, min: 100, max: 500 });
  assert.deepEqual(s.same_output, { same: 45, pairs: 50 });
  assert.deepEqual(s.foreground, { front: 49, requests: 50 });
  assert.equal(simulate().foreground, undefined);
  assert.match(chart(s), /CUDA API/);
});

test("changed container without cold flag costs a separate attempt and two fresh warmups", () => {
  const s = simulate({ restart: true });
  const i = s.rows.findIndex(r => r.round === 1);
  assert.equal(s.rows[i].status, "restart");
  assert.deepEqual(s.rows.slice(i + 1, i + 3).map(r => r.phase), ["warmup", "warmup"]);
  assert.equal(s.rows[i + 3].retry.file, s.rows[i].file);
  assert.equal(s.results.A.counts.tokens_s, 50);
  assert.equal(s.rows.length, 111);
  assert.ok(s.complete);
});

test("single token retains TTFT, withholds incomplete round speed and comparison", () => {
  const s = simulate({ single: true });
  assert.deepEqual(s.results.B.counts, { ttft_ms: 50, tokens_s: 49 });
  assert.equal(s.results.B.headline.tokens_s.n, 4);
  assert.equal(s.results.B.headline.ttft_ms.n, 5);
  assert.equal(s.delta, null);
  assert.equal(s.complete, false);
});

test("stop on wrong input, missing dispatch or HTTP failure before spending more slots", () => {
  for (const [flag, error] of [["mismatch", "input_ids_mismatch"], ["badGPU", "invalid_webgpu_log"], ["fail", "http_429"]]) {
    const s = simulate({ [flag]: true });
    assert.equal(s.failure, error);
    assert.equal(s.rows.filter(r => r.arm === "A").length, 1);
    assert.equal(s.complete, false);
  }
});

test("stop at the last server slot even when this process made only one request", () => {
  const s = simulate({ exhausted: true });
  assert.equal(s.failure, "modal_slot_limit");
  assert.equal(s.rows.filter(r => r.arm === "A").length, 1);
  assert.equal(s.delta, null);
});

test("A/B replay verifies saved SSE and WebGPU timestamps, file order and chart offline", async t => {
  const logs = [];
  const s = simulate({ restart: true, logs });
  const dir = await mkdtemp(join(tmpdir(), "b1-replay-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  t.mock.method(global, "fetch", () => { throw Error("network forbidden"); });
  t.mock.method(console, "table", () => {});
  t.mock.method(console, "log", () => {});
  const save = (path, obj) => writeFile(join(dir, path), JSON.stringify(obj));
  await mkdir(join(dir, "raw"));
  for (const log of logs) await save("raw/" + log.task.file, log);
  await save("summary.json", s);
  await save("memory.json", { samples: [{ mb: 460 }, { mb: 710 }, { mb: 600 }], error: null });
  await writeFile(join(dir, "chart.svg"), chart(s));
  await replayBenchmark(dir, env);
  for (const arm of ["A", "B"]) {
    const log = logs.find(l => l.task.arm === arm && l.task.round === 2);
    const path = "raw/" + log.task.file;
    await save(path, { ...log, raw: { ...log.raw, sent_ms: 8 } });
    await assert.rejects(replayBenchmark(dir, env), /Replay differs/);
    await save(path, log);
  }
  await writeFile(join(dir, "chart.svg"), "changed");
  await assert.rejects(replayBenchmark(dir, env), /Replay differs/);
  await save("raw/" + logs[0].task.file, logs[1]);
  await assert.rejects(replayBenchmark(dir, env), /Wrong log/);
  assert.equal(global.fetch.mock.callCount(), 0);
});
