import {readFileSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const read = file => JSON.parse(readFileSync('../results/' + file, 'utf8'))
const evidence = read('laptop-comparison.json')
if (process.argv.includes('--verify')) {
  assert.deepEqual(JSON.parse(execFileSync(process.execPath, ['scripts/evidence.mjs'], {cwd:'..'})), evidence)
}
const run = read(evidence.main.runId + '/summary.json')
const {A,B} = run.results
const intel = read(evidence.intel.runId + '/summary.json').results.B.headline
const trial = read('trials/bench-laptop-1798172558345-54cf9107/summary.json')
const {front,behind} = evidence.window_order
writeFileSync('metrics.json', JSON.stringify({
  wait:[A.headline.ttft_ms,B.headline.ttft_ms],
  speed:[A.headline.tokens_s,B.headline.tokens_s],
  load:[run.loads.A.seconds,run.loads.B.seconds],
  windows:[front.tokens_s,behind.tokens_s],
  gpu:[intel,B.headline],
  trial:[trial.results.A.headline.ttft_ms,A.headline.ttft_ms]
}))
