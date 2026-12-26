import { isDeepStrictEqual as equal } from "node:util";
import { events, isContent, summarize } from "../cloud/stream.mjs";
import { summarize as localMetrics } from "../local/metrics.js";
import spec from "../cloud/model.json" with { type: "json" };
import probes from "../cloud/probes.json" with { type: "json" };
import prompts from "../../data/prompts.json" with { type: "json" };

export const protocol = { spec, probes, prompts, rounds: 5, warmups: 2 };
export const arms = mode => mode === "local" ? ["B"] : ["A", "B"];
const { model: id, generation, ...rest } = spec;

function decode(raw, arm, load) {
  if (raw.error) throw Error(raw.error);
  if (arm === "A") {
    const row = summarize(raw); // verifies SSE, pinned spec, CUDA and completion
    if (row.error) throw Error(row.error);
    const frames = [...events(raw)];
    const meta = frames[0].data;
    if (load && meta.load_s !== load.seconds) throw Error("load_mismatch");
    const tokens = frames.filter(f => f.data.type === "token" && isContent(f.data.id));
    return { ...row, input_ids: meta.input_ids, output_ids: tokens.map(t => t.data.id), init_s: meta.init_s,
      first_ms: tokens[0].at_ms, last_ms: tokens.at(-1).at_ms,
      grouped: new Set(tokens.map(t => t.at_ms)).size < tokens.length };
  }
  const log = raw.local;
  if (log?.backend !== "webgpu" || !(log.gpu_dispatches > 0) || !equal(log.load, load) ||
      !equal(log.model, { id, ...rest }) || !equal({ num_beams: 1, ...log.generation }, generation) ||
      log.prompt !== raw.prompt || !equal(log.metrics, localMetrics(log.events))) throw Error("invalid_webgpu_log");
  let prev = raw.sent_ms;
  if (!Number.isFinite(prev) || raw.received.length !== log.events.length ||
      log.events.flatMap(e => e.raw).length > generation.max_new_tokens) throw Error("invalid_trace");
  const trace = raw.received.map(({ ids, at_ms }, i) => {
    const content = ids.filter(isContent);
    if (!Number.isFinite(at_ms) || at_ms < prev || !equal(ids, log.events[i].raw) ||
        !equal(content, log.events[i].ids) || ids.some(n => !Number.isInteger(n) || n < 0 || n >= 151936)) {
      throw Error("invalid_callback");
    }
    prev = at_ms;
    return { ms: at_ms, ids: content };
  });
  const m = localMetrics(trace);
  if (!m.count) throw Error("no_tokens");
  const grouped = m.ttft_ms === null;
  return { foreground: raw.foreground, input_ids: log.input_ids, output_ids: trace.flatMap(e => e.ids), tokens: m.count, grouped,
    first_ms: m.first_content_ms, last_ms: m.last_content_ms,
    ttft_ms: grouped ? null : m.first_content_ms - raw.sent_ms, tokens_s: m.tokens_per_second,
    speed_unavailable: grouped ? "grouped_callback" : m.count === 1 ? "single_token" :
      m.tokens_per_second === null ? "same_timestamp" : undefined };
}

// The same state machine drives collection and replay. Never trust saved
// phase labels, exclusions, or cached metrics to select a measurement.
export function* schedule(env) {
  const sides = arms(env.mode), rows = [], inputs = new Map(), outputs = new Map(), laptop = env.mode === "laptop";
  let container, slot = 0, requests = 0, failure;
  function* request(arm, item, phase, round = 0, retry = null) {
    if (arm === "A" && !laptop && (requests++ >= 64 || slot >= 64)) {
      failure = "modal_slot_limit";
      return;
    }
    const file = String(rows.length + 1).padStart(3, "0") + "-" + phase + "-" + round + "-" + arm + "-" + item.id + ".json";
    const task = { runId: env.runId, file, arm, round, phase, retry, ...item };
    const { task: saved, raw } = yield task;
    if (!equal(task, saved) || raw.id !== item.id || raw.prompt !== item.prompt ||
        raw.deployment !== (arm === "B" ? "webgpu" : laptop ? "loopback" : "modal")) throw Error("Wrong log for " + file);
    const row = { file: "raw/" + file, arm, round, phase, retry, id: item.id,
      sent_ms: raw.sent_ms, status: "ok" };
    rows.push(row);
    try {
      const load = laptop ? env.loads[arm][round - 1] : arm === "B" ? { load: env.load } : null;
      const { input_ids, output_ids, ...metrics } = decode(raw, arm, arm === "B" ? load.load : load);
      Object.assign(row, metrics);
      if (!Array.isArray(input_ids) || !input_ids.length || !input_ids.every(Number.isInteger) ||
          (inputs.has(item.id) && !equal(inputs.get(item.id), input_ids))) throw Error("input_ids_mismatch");
      inputs.set(item.id, input_ids);
      if (arm === "A") {
        if (!Number.isInteger(row.slot) || row.slot <= slot || row.slot > 64) throw Error("invalid_slot");
        slot = row.slot;
        if ((row.cold_start && !laptop) || (container && container !== row.container)) row.status = "restart";
        container = row.container;
      }
      if (row.status === "ok" && row.speed_unavailable) row.status = "partial";
      if (phase === "measure" && row.status !== "restart") {
        const key = round + item.id;
        if (outputs.has(key)) row.same_output = equal(outputs.get(key), output_ids);
        else outputs.set(key, output_ids);
      }
    } catch (error) {
      row.status = "error";
      failure = row.error = error.message;
    }
    return row;
  }
  function* warm(arm, round = 0) {
    for (let i = 0; i < protocol.warmups && !failure; i++) {
      const row = yield* request(arm, probes[i], "warmup", round);
      if (row?.status === "restart") i = -1;
    }
  }
  // On one laptop only one engine is resident, so neither arm takes GPU memory from the other.
  // Each round is a fresh process per arm. Its first two requests are warmups.
  if (laptop) {
    for (let round = 1; round <= protocol.rounds; round++) {
      for (const arm of round % 2 ? sides : [...sides].reverse()) {
        container = undefined;
        slot = 0;
        yield* warm(arm, round);
        for (const item of prompts) if (!failure) yield* request(arm, item, "measure", round);
        if (failure) return { rows, failure };
      }
    }
    return { rows, failure: null };
  }
  for (const item of probes) for (const arm of sides) {
    yield* request(arm, item, "probe");
    if (failure) return { rows, failure };
  }
  for (const arm of sides) {
    yield* warm(arm);
    if (failure) return { rows, failure };
  }
  for (let round = 1; round <= protocol.rounds; round++) {
    const order = round % 2 ? sides : [...sides].reverse();
    for (const item of prompts) for (const arm of order) {
      let retry = null;
      while (!failure) {
        const row = yield* request(arm, item, "measure", round, retry);
        if (row?.status !== "restart") break;
        retry = { file: row.file, reason: "container_restart" };
        yield* warm(arm);
      }
      if (failure) return { rows, failure };
    }
  }
  return { rows, failure: null };
}
