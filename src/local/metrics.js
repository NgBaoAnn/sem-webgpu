export function summarize(events) {
  const tokens = events.filter(event => event.ids.length)
  const count = tokens.reduce((sum, event) => sum + event.ids.length, 0)
  const first = tokens[0]?.ms ?? null
  const last = tokens.at(-1)?.ms ?? null
  const grouped = tokens.some(event => event.ids.length > 1)
  return {
    count, first_content_ms: first, last_content_ms: last,
    ttft_ms: grouped ? null : first,
    tokens_per_second: !grouped && count > 1 && last > first
      ? (count - 1) * 1000 / (last - first) : null,
  }
}
