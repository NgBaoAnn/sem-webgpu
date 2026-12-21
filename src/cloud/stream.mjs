import { isDeepStrictEqual } from "node:util";
import spec from "./model.json" with { type: "json" };

// Special IDs in the pinned tokenizer.json. Match the WebGPU streamer's content filter.
export const isContent = id => id < 151643 || id > 151656;

// Preserve byte boundaries, including split UTF-8 sequences. Do not persist headers or URLs.
export function connection(port) {
  let url, headers = { "Content-Type": "application/json", Accept: "text/event-stream" };
  if (port !== undefined) {
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid loopback port");
    url = "http://127.0.0.1:" + port + "/generate";
  } else {
    if (process.env.B1_ZERO_SPEND_CONFIRMED !== "yes" ||
        !Number.isFinite(Number(process.env.B1_CREDIT_USD)) || Number(process.env.B1_CREDIT_USD) < 1) {
      throw Error("Confirm the workspace spend limit and available credit before using --cloud or --ab");
    }
    const { B1_ENDPOINT, B1_PROXY_KEY, B1_PROXY_SECRET } = process.env;
    if (!/^https:\/\/[a-z0-9-]+\.modal\.run\/generate$/.test(B1_ENDPOINT) ||
        !B1_PROXY_KEY || !B1_PROXY_SECRET) throw Error("Check B1_ENDPOINT and proxy credentials");
    url = B1_ENDPOINT;
    headers["Modal-Key"] = B1_PROXY_KEY;
    headers["Modal-Secret"] = B1_PROXY_SECRET;
  }
  return { url, headers };
}

export async function capture({ id, prompt }, { port, timeoutMs = 120_000 } = {}) {
  const { url, headers } = connection(port);
  const options = {
    method: "POST", redirect: "error", headers, body: JSON.stringify({ prompt }),
    signal: AbortSignal.timeout(timeoutMs),
  };
  const raw = {
    id, prompt, deployment: port ? "loopback" : "modal", started: new Date().toISOString(),
    chunks: [], sent_ms: performance.now(),
  };
  try {
    const response = await fetch(url, options);
    raw.http = response.status;
    if (!response.ok || !/^text\/event-stream\b/i.test(response.headers.get("content-type"))) {
      raw.error = response.ok ? "invalid_content_type" : "http_" + response.status;
      await response.body?.cancel();
      return raw;
    }
    for await (const bytes of response.body) {
      raw.chunks.push({ at_ms: performance.now(), base64: Buffer.from(bytes).toString("base64") });
    }
  } catch {
    raw.error = options.signal.aborted ? "timeout" : "network";
  }
  return raw;
}

export function* events(raw) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let pending = "", previous = raw.sent_ms;
  if (!Number.isFinite(previous)) throw Error("missing_send_time");
  for (const { at_ms, base64 } of raw.chunks) {
    if (!Number.isFinite(at_ms) || at_ms < previous) throw Error("invalid_clock");
    previous = at_ms;
    pending += decoder.decode(Buffer.from(base64, "base64"), { stream: true });
    const frames = pending.split(/\r?\n\r?\n/);
    pending = frames.pop();
    for (const frame of frames) {
      const data = frame.split(/\r?\n/).filter(line => line.startsWith("data:"))
        .map(line => line.slice(5).trimStart()).join("\n");
      if (data) yield { data: JSON.parse(data), at_ms };
    }
  }
  if ((pending + decoder.decode()).trim()) throw Error("truncated_sse");
}

export function summarize(raw) {
  const out = { id: raw.id, deployment: raw.deployment, tokens: 0, ttft_ms: null, tokens_s: null };
  if (raw.http !== 200) {
    out.error = raw.error ?? (raw.http ? "http_" + raw.http : "missing_http_status");
    return out;
  }
  let meta, done, first, last, generated = 0;
  try {
    for (const { data, at_ms } of events(raw)) {
      if (done) throw Error("event_after_done");
      if (data.type === "error") throw Error("inference_error");
      if (!meta) {
        if (data.type !== "meta" || data.deployment !== raw.deployment ||
            !Object.keys(spec).every(key => isDeepStrictEqual(spec[key], data[key])) ||
            !(data.probe_ops?.CUDAExecutionProvider?.MatMulNBits > 0) ||
            typeof data.cold_start !== "boolean" || !data.container || !data.input_ids?.length) {
          throw Error("invalid_metadata");
        }
        meta = data;
        out.cold_start = meta.cold_start;
        out.container = meta.container;
        out.slot = meta.slot;
      } else if (data.type === "token") {
        if (!Number.isInteger(data.id) || data.id < 0 || data.id >= 151936 ||
            spec.generation.eos_token_id.includes(data.id) ||
            ++generated > spec.generation.max_new_tokens) throw Error("invalid_token");
        if (!isContent(data.id)) continue;
        out.tokens++;
        first ??= at_ms;
        last = at_ms;
      } else if (data.type === "done") {
        if (data.count !== generated || typeof data.text !== "string") throw Error("invalid_done");
        done = true;
      } else throw Error("unexpected_event");
    }
  } catch (e) {
    out.error = e instanceof SyntaxError || e instanceof TypeError ? "invalid_stream" : e.message;
  }
  if (raw.error) out.error = raw.error;
  if (!done) out.error ??= "missing_done";
  if (!out.tokens) out.error ??= "no_tokens";
  if (out.error) return out;
  out.ttft_ms = first - raw.sent_ms;
  if (last > first) out.tokens_s = (out.tokens - 1) * 1000 / (last - first);
  else out.speed_unavailable = out.tokens === 1 ? "single_token" : "same_timestamp";
  return out;
}
