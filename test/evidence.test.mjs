// Published results are fixed observations, not thresholds for new machines.
import test from "node:test";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { events, isContent, summarize } from "../src/cloud/stream.mjs";
import { stats } from "../src/benchmark/analysis.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const main = "results/bench-laptop-1798284097237-de031690";
const repeat = "results/bench-laptop-1798284477803-1cc46d1d";
const older = "results/bench-laptop-1798174435406-41811f21";
const primary = read(main + "/summary.json");
const rerun = read(repeat + "/summary.json");

test("both laptop sessions agree on the direction for every matched round and prompt", () => {
  for (const session of [primary, rerun]) {
    assert.deepEqual(session.same_output, { same: 50, pairs: 50 });
    const pairs = new Map();
    for (const r of session.rows.filter(r => r.phase === "measure")) {
      assert.equal(r.status, "ok", r.file);
      const key = r.round + ":" + r.id;
      if (!pairs.has(key)) pairs.set(key, {});
      const pair = pairs.get(key);
      assert.ok(!pair[r.arm], r.file);
      pair[r.arm] = r;
    }
    assert.equal(pairs.size, 50);
    for (const [key, { A, B }] of pairs) {
      assert.ok(A.ttft_ms < B.ttft_ms && A.tokens_s > B.tokens_s, key);
    }
  }
  const outside = [];
  for (const arm of ["A", "B"]) {
    for (const metric of ["ttft_ms", "tokens_s"]) {
      const { min, max } = primary.results[arm].headline[metric];
      const { median } = rerun.results[arm].headline[metric];
      if (median < min || median > max) outside.push([arm, metric, (median - min).toFixed(2)]);
    }
  }
  assert.deepEqual(outside, []);
});

test("the only grouped API read is internal to p08, with distinct first and last receipts", () => {
  const grouped = read(older + "/summary.json").rows.filter(r => r.phase === "measure" && r.grouped);
  assert.equal(grouped.length, 1);
  const [row] = grouped;
  assert.equal(row.file, "raw/046-measure-2-A-p08.json");
  const { raw } = read(older + "/" + row.file);
  const times = [...events(raw)]
    .filter(({ data }) => data.type === "token" && isContent(data.id))
    .map(({ at_ms }) => at_ms);
  assert.equal(times.length, row.tokens);
  assert.equal(new Set(times).size, times.length - 1);
  assert.ok(times[0] < times[1] && times.at(-2) < times.at(-1));
  assert.equal(times[0], row.first_ms);
  assert.equal(times.at(-1), row.last_ms);
});

test("slide 3: recover the shared-engine trial TTFT range from its older SSE logs", () => {
  const dir = "results/trials/bench-laptop-1798172558345-54cf9107";
  const rounds = Array.from({ length: 5 }, () => []);
  for (const name of readdirSync(dir + "/raw")) {
    const { task, raw } = read(dir + "/raw/" + name);
    if (task.phase !== "measure" || task.arm !== "A") continue;
    const row = summarize(raw);
    assert.equal(row.error, undefined, name);
    rounds[task.round - 1].push(row.ttft_ms);
  }
  const medians = rounds.map(values => {
    assert.equal(values.length, 10);
    return stats(values).median;
  });
  assert.deepEqual(stats(medians), read(dir + "/summary.json").results.A.headline.ttft_ms);
});

test("a raw replay reproduces the published sensitivity and latency comparisons", () => {
  const output = execFileSync(process.execPath, ["scripts/evidence.mjs"], { encoding: "utf8" });
  const evidence = JSON.parse(output);
  assert.deepEqual(evidence, read("results/laptop-comparison.json"));
  for (const { A, B } of [evidence.main, evidence.repeat]) {
    assert.ok(A.p03_to_p10_ttft_ms.max < B.p03_to_p10_ttft_ms.min);
    assert.ok(A.p03_to_p10_tokens_s.min > B.p03_to_p10_tokens_s.max);
    assert.ok(A.send_to_last_content_ms.max < B.send_to_last_content_ms.min);
  }
  // First-token direction holds everywhere. One session without window control reversed throughput.
  const every = [...evidence.uncontrolled, ...evidence.sessions];
  assert.deepEqual(every.map(s => s.webgpu_later_first_token), [50, 50, 50, 50, 50, 50, 50]);
  assert.deepEqual(every.map(s => s.webgpu_slower_tokens), [50, 50, 5, 50, 50, 50, 50]);
  const { browser_tokens_s_by_round, node_tokens_s_by_round } = evidence.intel.B;
  assert.deepEqual(browser_tokens_s_by_round, node_tokens_s_by_round);
});

test("two sessions with Chrome in front agree, and window order alone changes WebGPU speed", () => {
  const { across, sessions, uncontrolled, window_order: { front, behind } } = read("results/laptop-comparison.json");
  assert.deepEqual(across.totals, { pairs: 100, webgpu_later_first_token: 100, webgpu_slower_tokens: 100 });
  assert.deepEqual(across.totals_uncontrolled, { pairs: 250, webgpu_later_first_token: 250, webgpu_slower_tokens: 205 });
  assert.deepEqual([across.second_against_first.in_range, across.first_against_second.in_range], [4, 2]);
  assert.deepEqual(sessions.map(s => s.chrome_in_front), [{ front: 46, requests: 50 }, { front: 50, requests: 50 }]);
  assert.ok(uncontrolled.every(s => s.chrome_in_front === null));
  assert.ok(behind.tokens_s.max < front.tokens_s.min);
});

test("a new estimate just outside the frozen range is detected before rounding", async () => {
  const { compareRun, published, referenceRanges } = await import("../src/benchmark/comparison.mjs");
  const runs = published.map(id => read("results/" + id + "/summary.json"));
  const ref = referenceRanges(runs);
  const trial = structuredClone(primary);
  trial.runId = "extra";
  const ttft = trial.results.A.headline.ttft_ms;
  ttft.median = ref.A.ttft_ms.max;
  assert.equal(compareRun(trial, ref).A_ttft_ms.in_range, true);
  ttft.median += 0.000001;
  assert.equal(compareRun(trial, ref).A_ttft_ms.in_range, false);
  assert.throws(() => referenceRanges([...runs, trial]));
  assert.throws(() => referenceRanges([runs[0], ...runs.slice(0, 3)]));
  assert.throws(() => compareRun({ ...trial, complete: false }, ref));
});
