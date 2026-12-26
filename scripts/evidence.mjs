// Reproduce the extra comparisons in REPORT.md without a GPU or npm install.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { verifyBenchmark } from "../src/benchmark/run.mjs";
import { published, earlier, study } from "../src/benchmark/comparison.mjs";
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

// Each observation is a round median. Keep sessions separate.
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
  if (cold.length) {
    const second = s.rows.filter(r => r.phase === "warmup" && r.id === "trial-2" && r.arm === "B");
    assert.equal(second.length, protocol.rounds);
    arms.B.second_warmup_ttft_ms = spread(second.map(r => r.ttft_ms));
    arms.B.load_seconds_per_question = Object.fromEntries([1, 10, 50].map(n => [n, round(s.loads.B.seconds.median / n)]));
  }
  const b = [...chrome.keys()];
  // Arm A runs two tokens while starting to prove CUDA works, so its first request is not fully cold.
  if (cold.length) arms.A.sha_and_cuda_check_s = spread(cold.filter(r => r.arm === "A")
    .map(r => r.init_s - env.loads.A[r.round - 1].seconds));
  arms.B.node_minus_browser_ttft_ms = spread(b.map(r => r.ttft_ms - chrome.get(r).ttft_ms));
  arms.B.browser_tokens_s_by_round = byRound(b, r => chrome.get(r).tokens_per_second).map(round);
  arms.B.node_tokens_s_by_round = byRound(b, r => r.tokens_s).map(round);
  const telemetry = env.loads?.B[0].gpu && Object.fromEntries(["A", "B"].map(arm =>
    [arm, env.loads[arm].map(({ round: index, gpu }) => ({
      round: index, samples: gpu.length, states: [...new Set(gpu.map(g => g.pstate))],
      sm_mhz: spread(gpu.map(g => g.sm_mhz)), temp_c: spread(gpu.map(g => g.temp_c)),
      power_w: spread(gpu.map(g => g.power_w)), tokens_s: round(s.results[arm].rounds[index - 1].tokens_s.median),
    }))]));
  return { summary: s, telemetry, evidence: { runId, commit: env.commit, controls, ...arms } };
}

const cohort = [], older = [];
for (const id of published) cohort.push(await session(id));
for (const id of earlier) older.push(await session(id));
const [main, repeat] = cohort;
const intel = await session("bench-local-1798284919112-eccb2347");
for (const run of [...older, ...cohort]) assert.deepEqual(run.evidence.controls, main.evidence.controls);
const across = study(cohort.map(run => run.summary));
const describe = ({ summary: s, evidence, telemetry }) => {
  const rows = s.rows.filter(r => r.phase === "measure");
  const pairs = rows.filter(r => r.arm === "A").map(a => [a, rows.find(b => b.arm === "B" && b.round === a.round && b.id === a.id)]);
  assert.equal(new Set(pairs.map(([a]) => a.round + ":" + a.id)).size, 50);
  assert.ok(pairs.every(([, b]) => b));
  return { runId: evidence.runId, commit: evidence.commit, chrome_in_front: s.foreground ?? null, telemetry,
    delta: { ttft_ms: round(s.delta.ttft_ms.difference), tokens_s: round(s.delta.tokens_s.difference) },
    pairs: pairs.length,
    webgpu_later_first_token: pairs.filter(([a, b]) => b.ttft_ms > a.ttft_ms).length,
    webgpu_slower_tokens: pairs.filter(([a, b]) => b.tokens_s < a.tokens_s).length,
    ...Object.fromEntries(["A", "B"].map(arm => [arm, { ttft_ms: round(s.results[arm].headline.ttft_ms.median),
      tokens_s: round(s.results[arm].headline.tokens_s.median), gpu_mhz: s.loads[arm].sm_mhz ?? null }])) };
};
const sessions = cohort.map(describe), uncontrolled = older.map(describe);
const totals = list => Object.fromEntries(["pairs", "webgpu_later_first_token", "webgpu_slower_tokens"]
  .map(key => [key, list.reduce((sum, item) => sum + item[key], 0)]));
across.totals = totals(sessions);
across.totals_uncontrolled = totals(uncontrolled);

// One page, one prompt. Only the window order changed.
const focus = await read("results/window-focus-1798283543169.json");
const window_order = Object.fromEntries([["front", true], ["behind", false]].map(([name, front]) => {
  const rows = focus.rows.filter(r => r.front === front);
  assert.equal(rows.length, 9);
  return [name, { requests: rows.length, ttft_ms: spread(rows.map(r => r.ttft_ms)),
    tokens_s: spread(rows.map(r => r.tokens_per_second)), sm_mhz: spread(rows.flatMap(r => r.gpu.map(g => g.sm_mhz))) }];
}));
console.log(JSON.stringify({ across, window_order, sessions, uncontrolled, main: main.evidence, repeat: repeat.evidence, intel: intel.evidence }, null, 2));
