import assert from "node:assert/strict";
import { stats } from "./analysis.mjs";

// Freeze the published cohort. A new run must never widen its own reference range.
export const published = [
  "bench-laptop-1798174435406-41811f21",
  "bench-laptop-1798175058807-a199a7e3",
  "bench-laptop-1798209829124-e8d2f703",
  "bench-laptop-1798210728410-70326e45",
];
const metrics = ["ttft_ms", "tokens_s"];
const arms = ["A", "B"];
const round = x => Number(x.toFixed(2));
const bounds = ({ median, min, max }) => ({ median: round(median), min: round(min), max: round(max) });

export function compareRun(run, reference) {
  assert.ok(run.complete && run.mode === "laptop");
  const checks = {};
  for (const arm of arms) for (const key of metrics) {
    const value = run.results[arm].headline[key].median;
    const range = reference[arm][key];
    assert.ok([value, range.min, range.max].every(Number.isFinite));
    checks[arm + "_" + key] = {
      value: round(value), min: round(range.min), max: round(range.max),
      in_range: value >= range.min && value <= range.max,
      distance_outside: round(Math.max(0, range.min - value, value - range.max)),
    };
  }
  return checks;
}

export function referenceRanges(runs) {
  assert.deepEqual(runs.map(r => r.runId), published);
  const result = {};
  for (const arm of [...arms, "B_minus_A"]) {
    result[arm] = {};
    for (const key of metrics) {
      // Compute the difference within each session before taking the median.
      const values = runs.map(r => arm === "B_minus_A" ? r.delta[key].difference : r.results[arm].headline[key].median);
      assert.ok(values.every(Number.isFinite));
      result[arm][key] = stats(values);
    }
  }
  return result;
}

export function study(runs) {
  const ranges = referenceRanges(runs);
  const first = { A: runs[0].results.A.headline, B: runs[0].results.B.headline };
  const repeats = runs.slice(1).map(run => ({ runId: run.runId, checks: compareRun(run, first) }));
  const checks = repeats.flatMap(r => Object.values(r.checks));
  const between = {};
  for (const [arm, values] of Object.entries(ranges)) {
    between[arm] = Object.fromEntries(metrics.map(key => [key, bounds(values[key])]));
  }
  return { sessions: runs.length, between, against_first: {
    in_range: checks.filter(c => c.in_range).length, total: checks.length, repeats,
  } };
}

export function displayStudy(runs, extra = []) {
  const { between, against_first: check } = study(runs);
  console.log("Four published sessions: median [min, max] of session estimates");
  console.table(Object.entries(between).flatMap(([arm, values]) =>
    metrics.map(metric => ({ arm, metric, ...values[metric] }))));
  console.log("Repeat medians inside first session's five-round ranges: " + check.in_range + "/" + check.total);
  for (const run of extra) {
    console.log(run.runId, "vs four published sessions (descriptive only)");
    console.table(compareRun(run, referenceRanges(runs)));
  }
}
