import test from 'node:test'
import assert from 'node:assert/strict'
import { summarize } from '../src/local/metrics.js'

test('uses content token timing, excluding metadata and EOS', () => {
  assert.deepEqual(summarize([{ms:1,ids:[]},{ms:10,ids:[2]},{ms:20,ids:[3]},
    {ms:50,ids:[4]},{ms:60,ids:[]}]), {
    count:3, first_content_ms:10, last_content_ms:50, ttft_ms:10, tokens_per_second:50,
  })
})
test('grouped chunks do not provide per-token timing', () => {
  const result = summarize([{ms:5,ids:[1,2]}, {ms:6,ids:[3]}])
  assert.equal(result.count, 3)
  assert.equal(result.ttft_ms, null)
  assert.equal(result.tokens_per_second, null)
})
test('empty, single token or zero duration cannot yield throughput', () => {
  const e = {ms:0,ids:[1]}
  for (const list of [[],[e],[e,e]]) assert.equal(summarize(list).tokens_per_second,null)
  assert.equal(summarize([e]).ttft_ms,0)
  assert.equal(summarize([]).ttft_ms,null)
})
