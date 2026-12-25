// Published results are fixed observations, not thresholds for new machines.
import test from "node:test";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { events, isContent, summarize } from "../src/cloud/stream.mjs";
import { stats } from "../src/benchmark/analysis.mjs";

const read = path => JSON.parse(readFileSync(path, "utf8"));
const main = "results/bench-laptop-1798174435406-41811f21";
const repeat = "results/bench-laptop-1798175058807-a199a7e3";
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
  assert.deepEqual(outside, [["A", "ttft_ms", "-0.11"]]);
});

test("the only grouped API read is internal to p08, with distinct first and last receipts", () => {
  const grouped = primary.rows.filter(r => r.phase === "measure" && r.grouped);
  assert.equal(grouped.length, 1);
  const [row] = grouped;
  assert.equal(row.file, "raw/046-measure-2-A-p08.json");
  const { raw } = read(main + "/" + row.file);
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
  // First-token direction holds everywhere. Throughput direction does not, and the report says so.
  assert.deepEqual(evidence.sessions.map(s => s.webgpu_later_first_token), [50, 50, 50, 50]);
  assert.deepEqual(evidence.sessions.map(s => s.webgpu_slower_tokens), [50, 50, 5, 50]);
  const { browser_tokens_s_by_round, node_tokens_s_by_round } = evidence.intel.B;
  assert.deepEqual(browser_tokens_s_by_round, node_tokens_s_by_round);
});
