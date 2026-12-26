import { arms, protocol } from "./protocol.mjs";

export function stats(values) {
  const v = values.filter(Number.isFinite).sort((a, b) => a - b);
  const n = v.length, i = Math.floor(n / 2);
  return n ? { n, median: n % 2 ? v[i] : (v[i - 1] + v[i]) / 2, min: v[0], max: v.at(-1) }
    : { n: 0, median: null, min: null, max: null };
}

const metrics = ["ttft_ms", "tokens_s"];
const both = fn => Object.fromEntries(metrics.map(k => [k, fn(k)]));
const group = rows => ({ files: rows.map(r => r.file), ...both(k => stats(rows.map(r => r[k]))) });

export function analyze(env, { rows, failure }, memory) {
  const results = {};
  for (const arm of arms(env.mode)) {
    const all = rows.filter(r => r.arm === arm);
    const valid = all.filter(r => r.phase === "measure" && ["ok", "partial"].includes(r.status));
    const prompts = Object.fromEntries(protocol.prompts.map(({ id }) =>
      [id, group(valid.filter(r => r.id === id))]));
    const rounds = Array.from({ length: protocol.rounds }, (_, i) =>
      group(valid.filter(r => r.round === i + 1)));
    const headline = both(k => stats(rounds.filter(r => r[k].n === protocol.prompts.length).map(r => r[k].median)));
    results[arm] = { counts: both(k => valid.filter(r => Number.isFinite(r[k])).length),
      errors: all.filter(r => r.error).length, restarts: all.filter(r => r.status === "restart").length,
      partial: valid.filter(r => r.status === "partial").length, prompts, rounds, headline };
  }
  const complete = !failure && Object.values(results).every(side =>
    metrics.every(k => side.headline[k].n === protocol.rounds));
  const delta = results.A && complete ? both(k => {
    const a = results.A.headline[k].median, b = results.B.headline[k].median;
    return { difference: b - a, percent: a === 0 ? null : 100 * (b - a) / a };
  }) : null;
  const peak = memory.reduce((max, sample) => Math.max(max, sample.mb), 0);
  const rss = memory.length > 1 && !env.memory_error && !env.loads ? {
    baseline_mb: memory[0].mb, peak_mb: peak, delta_mb: peak - memory[0].mb, samples: memory.length,
  } : null;
  // Laptop runs load each engine once per round. RSS covers loading and that round's requests.
  const loads = env.loads && Object.fromEntries(Object.entries(env.loads).map(([arm, runs]) => {
    const rssDelta = runs.map((_, i) => {
      const mb = memory.filter(s => s.arm === arm && s.round === i + 1).map(s => s.mb);
      return mb.length > 1 ? Math.max(...mb) - mb[0] : null;
    });
    return [arm, { seconds: stats(runs.map(r => r.seconds)), rss_delta_mb: stats(rssDelta),
      vram_delta_mb: stats(runs.map(r => r.vram_mb - r.vram_baseline_mb)),
      // Median clock per round while requests ran. Sessions before this field was added omit it.
      ...(runs.every(r => r.gpu) && { sm_mhz: stats(runs.map(r => stats(r.gpu.map(g => g.sm_mhz)).median)) }) }];
  }));
  const compared = rows.filter(r => "same_output" in r);
  const same_output = compared.length ? { same: compared.filter(r => r.same_output).length, pairs: compared.length } : undefined;
  // Chrome in front of other windows for the whole request. Logs before this check omit it.
  const seen = rows.filter(r => r.phase === "measure" && typeof r.foreground === "boolean");
  const foreground = seen.length ? { front: seen.filter(r => r.foreground).length, requests: seen.length } : undefined;
  return { runId: env.runId, mode: env.mode, complete, failure, load: env.load, loads, same_output, foreground, rss, results, delta, rows };
}

export function displaySummary(summary) {
  const lines = [];
  const format = v => v.n ? v.median.toFixed(2) + " [" + v.min.toFixed(2) + ", " + v.max.toFixed(2) + "]" : "-";
  for (const [arm, s] of Object.entries(summary.results)) {
    console.log(arm, s.counts, "errors", s.errors, "restarts", s.restarts, "partial", s.partial);
    for (const [prompt, r] of Object.entries({ ...s.prompts, headline: s.headline })) {
      lines.push({ arm, prompt, "TTFT (ms)": format(r.ttft_ms), "token/s": format(r.tokens_s),
        "n TTFT/speed": r.ttft_ms.n + "/" + r.tokens_s.n });
    }
  }
  console.table(lines);
  console.log("load", summary.load, "RSS", summary.rss, "B - A", summary.delta);
  for (const [arm, l] of Object.entries(summary.loads ?? {})) {
    console.log(arm, "load (s)", format(l.seconds), "RSS + (MB)", format(l.rss_delta_mb), "VRAM + (MB)", format(l.vram_delta_mb), ...(l.sm_mhz ? ["GPU MHz", format(l.sm_mhz)] : []), "n", l.seconds.n);
  }
  if (summary.foreground) console.log("Chrome in front", summary.foreground);
  if (summary.same_output) console.log("identical output IDs", summary.same_output);
  console.log(summary.mode, summary.complete ? "complete" : "incomplete", summary.failure ?? "");
}

// Each mark shows one prompt's median and range across rounds.
export function chart(summary) {
  const svg = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1040 630" width="1040" height="630" font-family="Arial,sans-serif" fill="#112b44">
<rect width="1040" height="630" fill="white"/>
<text x="36" y="40" font-size="23" font-weight="bold">${{ ab: "A · Modal   /   B · WebGPU", laptop: "A · CUDA API   /   B · WebGPU", local: "B · WebGPU (local only)" }[summary.mode]} — ${summary.complete ? "5 rounds" : "incomplete"}</text>
<text x="36" y="70">Median and min–max per prompt · valid samples in parentheses</text>`];
  const sides = Object.entries(summary.results);
  metrics.forEach((key, i) => {
    const x = 36 + i * 504;
    const max = Math.max(1, ...sides.flatMap(([, s]) => Object.values(s.prompts).map(p => p[key].max)));
    svg.push(`<text x="${x}" y="111" font-size="20" font-weight="bold">${i ? "Throughput (token/s)" : "TTFT (ms)"}</text>`);
    const pos = n => x + 65 + 280 * n / max;
    for (let t = 0; t <= 4; t++) {
      const v = t * max / 4;
      svg.push(`<path d="M${pos(v)} 146v448" stroke="#dae4e7"/><text x="${pos(v)}" y="139" font-size="13" text-anchor="middle">${v.toFixed(1)}</text>`);
    }
    protocol.prompts.forEach(({ id }, j) => {
      const y = 170 + 44 * j;
      svg.push(`<text x="${x}" y="${y + 5}">${id}</text>`);
      for (const [arm, side] of sides) {
        const v = side.prompts[id][key], color = arm === "A" ? "#9a440e" : "#006b60";
        const cy = sides.length === 1 ? y : y + (arm === "A" ? -9 : 9);
        if (v.n) svg.push(`<path d="M${pos(v.min)} ${cy} H${pos(v.max)}" stroke="${color}" stroke-width="3"/><circle cx="${pos(v.median)}" cy="${cy}" r="5" fill="${color}"/>`);
        svg.push(`<text x="${x + 366}" y="${cy + 5}" fill="${color}" font-size="14">${arm} ${v.n ? v.median.toFixed(2) : "-"} (${v.n})</text>`);
      }
    });
  });
  return svg.join("\n") + "\n</svg>\n";
}
