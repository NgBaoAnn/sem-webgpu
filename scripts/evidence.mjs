// Reproduce the extra comparisons in REPORT.md without a GPU or npm install.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { verifyBenchmark } from "../src/benchmark/run.mjs";
import { stats } from "../src/benchmark/analysis.mjs";
import { protocol } from "../src/benchmark/protocol.mjs";
import { events } from "../src/cloud/stream.mjs";

const read = async file => JSON.parse(await readFile(file, "utf8"));
const round = x => Number(x.toFixed(2));
const spread = values => {
  assert.ok(values.length && values.every(Number.isFinite));
  const { median, min, max } = stats(values);
  return { median: round(median), min: round(min), max: round(max) };
};

// Each observation is a round median. Keep the two sessions separate.
function byRound(rows, metric) {
  return Array.from({ length: protocol.rounds }, (_, i) => {
    const values = rows.filter(r => r.round === i + 1).map(metric);
    assert.ok(values.length && values.every(Number.isFinite));
    return stats(values).median;
  });
}

async function session(runId) {
  const dir = "results/" + runId;
  const env = await read(dir + "/environment.json");
  assert.equal(env.runId, runId);
  const s = await verifyBenchmark(dir, env);
  assert.ok(s.complete && !env.dirty);
  if (env.mode === "laptop") assert.deepEqual(s.same_output, { same: 50, pairs: 50 });
  const rows = s.rows.filter(r => r.phase === "measure");
  const arms = {};
  const chrome = new Map();
  let backend;
  for (const row of rows) {
    assert.equal(row.status, "ok", row.file);
    const { raw } = await read(dir + "/" + row.file);
    if (row.arm === "A") {
      const { gpu, onnxruntime } = events(raw).next().value.data;
      backend ??= { gpu, onnxruntime };
      assert.deepEqual({ gpu, onnxruntime }, backend, row.file);
    } else {
      chrome.set(row, raw.local.metrics);
    }
  }
  const browser = (env.loads?.B ?? [{ load: env.load }]).map(({ load }) => {
    const { vendor, architecture, runtime, transfer_bytes } = load;
    return { vendor, architecture, runtime, transfer_bytes };
  });
  for (const item of browser) assert.deepEqual(item, browser[0]);
  const controls = { cpu: env.cpu, power: env.power, os: env.release, node: env.node,
    chrome: env.browser, transformers: env.transformers, backend, browser: browser[0] };
  // The headline excludes warmups. Report the first request after each fresh load separately.
  const cold = env.mode === "laptop" ? s.rows.filter(r => r.phase === "warmup" && r.id === "trial-1") : [];
  for (const arm of Object.keys(s.results)) {
    const side = rows.filter(r => r.arm === arm);
    const later = side.filter(r => !["p01", "p02"].includes(r.id));
    assert.equal(later.length, 8 * protocol.rounds);
    arms[arm] = {
      send_to_last_content_ms: spread(byRound(side, r => r.last_ms - r.sent_ms)),
      p03_to_p10_ttft_ms: spread(byRound(later, r => r.ttft_ms)),
      p03_to_p10_tokens_s: spread(byRound(later, r => r.tokens_s)),
      ...(cold.length && { first_request_ttft_ms: spread(byRound(cold.filter(r => r.arm === arm), r => r.ttft_ms)) }),
    };
  }
  const b = [...chrome.keys()];
  // Arm A runs two tokens while starting to prove CUDA works, so its first request is not fully cold.
  if (cold.length) arms.A.sha_and_cuda_check_s = spread(cold.filter(r => r.arm === "A")
    .map(r => r.init_s - env.loads.A[r.round - 1].seconds));
  arms.B.node_minus_browser_ttft_ms = spread(b.map(r => r.ttft_ms - chrome.get(r).ttft_ms));
  arms.B.browser_tokens_s_by_round = byRound(b, r => chrome.get(r).tokens_per_second).map(round);
  arms.B.node_tokens_s_by_round = byRound(b, r => r.tokens_s).map(round);
  return { summary: s, evidence: { runId, commit: env.commit, controls, ...arms } };
}

const main = await session("bench-laptop-1798174435406-41811f21");
const repeat = await session("bench-laptop-1798175058807-a199a7e3");
const intel = await session("bench-local-1798173918476-d5567473");
assert.deepEqual(main.evidence.controls, repeat.evidence.controls);
// Same laptop and code, evening. Kept because the throughput result changes with the GPU state.
const later = [await session("bench-laptop-1798209829124-e8d2f703"), await session("bench-laptop-1798210728410-70326e45")];
const sessions = [main, repeat, ...later].map(({ summary: s, evidence }) => {
  const rows = s.rows.filter(r => r.phase === "measure");
  const pairs = rows.filter(r => r.arm === "A").map(a => [a, rows.find(b => b.arm === "B" && b.round === a.round && b.id === a.id)]);
  return { runId: evidence.runId, pairs: pairs.length,
    webgpu_later_first_token: pairs.filter(([a, b]) => b.ttft_ms > a.ttft_ms).length,
    webgpu_slower_tokens: pairs.filter(([a, b]) => b.tokens_s < a.tokens_s).length,
    ...Object.fromEntries(["A", "B"].map(arm => [arm, { ttft_ms: round(s.results[arm].headline.ttft_ms.median),
      tokens_s: round(s.results[arm].headline.tokens_s.median), gpu_mhz: s.loads[arm].sm_mhz ?? null }])) };
});
// Compare unrounded estimates to the original ranges, even when the rerun falls outside.
const comparison = {};
for (const arm of ["A", "B"]) {
  for (const metric of ["ttft_ms", "tokens_s"]) {
    const { min, max } = main.summary.results[arm].headline[metric];
    const { median } = repeat.summary.results[arm].headline[metric];
    comparison[arm + "_" + metric] = {
      main_range: [round(min), round(max)], rerun: round(median),
      in_range: min <= median && median <= max,
      distance_outside: round(Math.max(0, min - median, median - max)),
    };
  }
}
console.log(JSON.stringify({ comparison, sessions, main: main.evidence, repeat: repeat.evidence, intel: intel.evidence }, null, 2));
