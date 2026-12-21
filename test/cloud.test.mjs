import { test } from "node:test";
import assert from "node:assert/strict";
import { capture, events, summarize } from "../src/cloud/stream.mjs";
import spec from "../src/cloud/model.json" with { type: "json" };
import { readFileSync } from "node:fs";
import { model, generation } from "../src/local/config.js";
import probes from "../src/cloud/probes.json" with { type: "json" };

test("two recorded loopback and Chrome trials match the shared input and output IDs", () => {
  const { model: id, generation: gen, ...rest } = spec;
  assert.deepEqual(model, { id, ...rest });
  assert.deepEqual({ num_beams: 1, ...generation }, gen);
  for (const probe of probes) {
    const read = dir => JSON.parse(readFileSync(dir + "/raw/" + probe.id + ".json"));
    const local = read("results/local-probe-1797862499445");
    const raw = read("results/loopback-2026-12-21T14-27-59.116Z-ccc27de9");
    const frames = [...events(raw)].map(e => e.data);
    assert.deepEqual(local.model, model);
    assert.deepEqual(local.generation, generation);
    assert.equal(local.prompt, probe.prompt);
    assert.equal(raw.prompt, probe.prompt);
    assert.deepEqual(local.input_ids, frames[0].input_ids);
    assert.deepEqual(local.events.flatMap(e => e.ids), frames.filter(e => e.type === "token").map(e => e.id));
    assert.equal(local.response, frames.at(-1).text);
  }
});

const frame = data => "data: " + JSON.stringify(data) + "\r\n\r\n";
const meta = frame({ type: "meta", ...spec, input_ids: [10], deployment: "loopback",
  probe_ops: { CUDAExecutionProvider: { MatMulNBits: 1 } }, container: "c", cold_start: false });
const token = frame({ type: "token", id: 7, delta: "đ" });
const end = count => frame({ type: "done", count, text: "đ".repeat(count) });
function raw(...parts) {
  return { id: "test", sent_ms: 10, deployment: "loopback", http: 200,
    chunks: parts.map(([at_ms, data]) => ({ at_ms, base64: Buffer.from(data).toString("base64") })) };
}

test("TTFT ignores metadata, handles split UTF-8 and multiple token IDs in one read", () => {
  const bytes = Buffer.from(token);
  const i = bytes.indexOf("đ") + 1;
  const sample = raw([11, ": ping\r\n\r\n" + meta], [12, bytes.subarray(0, i)],
    [35, bytes.subarray(i)], [135, token + token], [170, end(3)]);
  assert.equal([...events(sample)][1].data.delta, "đ");
  const result = summarize(sample);
  assert.equal(result.tokens, 3);
  assert.equal(result.ttft_ms, 25);
  assert.equal(result.tokens_s, 20);
});

test("one token and zero elapsed time retain only TTFT", () => {
  for (const n of [1, 2]) {
    const row = summarize(raw([15, meta + token.repeat(n) + end(n)]));
    assert.equal(row.ttft_ms, 5);
    assert.equal(row.tokens_s, null);
    assert.equal(row.speed_unavailable, n === 1 ? "single_token" : "same_timestamp");
  }
});

test("reject broken streams, clock regressions and mismatching models", () => {
  for (const sample of [
    { ...raw([20, meta + token + end(1)]), http: 500 },
    raw([20, meta + token]), raw([20, meta + token + end(2)]),
    raw([20, meta], [19, token + end(1)]), raw([12, meta + end(0)]),
    raw([20, meta + frame({ type: "error" })]), raw([20, meta + token + "data: "]),
    raw([20, meta.replace(spec.revision, "wrong") + token + end(1)]),
    raw([20, meta + frame({ type: "token", id: 151643 }) + end(1)]),
  ]) {
    const result = summarize(sample);
    assert.ok(result.error);
    assert.equal(result.tokens_s, null);
  }
});

test("HTTP error and timeout never store credentials or response headers", async t => {
  t.mock.method(global, "fetch", async () => new Response("private", {
    status: 429, headers: { "X-Test": "private" },
  }));
  const sample = await capture({ id: "p", prompt: "test" }, { port: 8888 });
  assert.equal(summarize(sample).error, "http_429");
  assert.ok(!JSON.stringify(sample).includes("private"));
  global.fetch.mock.mockImplementation(async (_, options) => {
    await new Promise(resolve => setTimeout(resolve, 10));
    throw Error("private");
  });
  const timeout = await capture({ id: "p", prompt: "test" }, { port: 8888, timeoutMs: 1 });
  assert.equal(timeout.error, "timeout");
  const failure = await capture({ id: "p", prompt: "test" }, { port: 8888 });
  assert.equal(failure.error, "network");
  assert.ok(!JSON.stringify(failure).includes("private"));
});

test("all replay logs match with network access blocked", async t => {
  t.mock.method(global, "fetch", () => { throw Error("Replay attempted a fetch"); });
  const before = process.argv;
  try {
    process.argv = ["node", "measure.mjs", "--replay"];
    await import("../src/cloud/measure.mjs");
    assert.equal(global.fetch.mock.callCount(), 0);
    assert.ok(!process.exitCode);
  } finally {
    process.argv = before;
  }
});
