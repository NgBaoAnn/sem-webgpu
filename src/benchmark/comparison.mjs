import assert from "node:assert/strict";
import { stats } from "./analysis.mjs";

// Freeze the published cohort. A new run must never widen its own reference range.
export const published = [
  "bench-laptop-1798284097237-de031690",
  "bench-laptop-1798284477803-1cc46d1d",
];
// Same machine and settings, but nothing kept Chrome in front or logged whether it was.
export const earlier = [
  "bench-laptop-1798174435406-41811f21",
  "bench-laptop-1798175058807-a199a7e3",
  "bench-laptop-1798209829124-e8d2f703",
  "bench-laptop-1798210728410-70326e45",
  "bench-laptop-1798282694779-b43d7c90",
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
      // Ranges span every round of both sessions. Differences are taken within a session first.
      const values = runs.flatMap(r => arm === "B_minus_A" ? r.delta[key].difference : r.results[arm].rounds.map(x => x[key].median));
      assert.ok(values.every(Number.isFinite));
      result[arm][key] = stats(values);
    }
  }
  return result;
}

export function study(runs) {
  const ranges = referenceRanges(runs);
  const [first, second] = runs;
  const against = (run, ref) => {
    const checks = compareRun(run, { A: ref.results.A.headline, B: ref.results.B.headline });
    return { in_range: Object.values(checks).filter(c => c.in_range).length, total: 4, checks };
  };
  const between = {};
  for (const [arm, values] of Object.entries(ranges)) {
    between[arm] = Object.fromEntries(metrics.map(key => [key, bounds(values[key])]));
  }
  return { sessions: runs.length, between, second_against_first: against(second, first), first_against_second: against(first, second) };
}

export function displayStudy(runs, extra = []) {
  const { between, second_against_first: check } = study(runs);
  console.log("Two published sessions, Chrome in front: median [min, max] over 10 rounds. B - A per session");
  console.table(Object.entries(between).flatMap(([arm, values]) =>
    metrics.map(metric => ({ arm, metric, ...values[metric] }))));
  console.log("Second session medians inside the first session's five-round ranges: " + check.in_range + "/" + check.total);
  for (const run of extra) {
    console.log(run.runId, "vs the 10 published rounds (descriptive only)");
    console.table(compareRun(run, referenceRanges(runs)));
  }
}
