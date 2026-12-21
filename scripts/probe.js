import './model.js'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import pkg from '../package.json' with {type: 'json'}

const prompts = [
  'Reply with just the name of the capital of Japan.',
  'Write only the first five positive integers separated by spaces.',
]
const runId = 'local-probe-' + Date.now()
const dir = 'results/' + runId
await mkdir(dir + '/raw', { recursive: true })
const save = (name, value) => writeFile(dir + '/' + name + '.json', JSON.stringify(value, null, 2) + '\n')
const server = await createServer({server: {host:'127.0.0.1', port:0, hmr:false}, logLevel:'error'})
let browser, sampling = false, sampler
const samples = []
const warnings = new Set()
const env = {
  runId, kind: 'local-probe', started_at: new Date().toISOString(),
  os: os.platform(), release: os.release(), cpu: os.cpus()[0].model, ram_bytes: os.totalmem(),
  node: process.version, transformers: pkg.dependencies['@huggingface/transformers'],
  commit: execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),
  dirty: Boolean(execFileSync('git',['status','--porcelain','--','src','scripts','package*.json']).length),
}
if (env.os === 'darwin') env.macos = execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'}).trim()
try {
  await server.listen()
  browser = await chromium.launch({channel:'chrome', headless:false})
  env.browser = browser.version()
  const cdp = await browser.newBrowserCDPSession()
  const page = await browser.newPage()
  page.on('console', msg => {
    if (['warning','error'].includes(msg.type())) warnings.add(msg.text().slice(0,500))
  })
  // Count actual compute dispatches in this isolated demo tab, only during the probe.
  await page.addInitScript(() => {
    window.dispatches = 0
    if (!window.GPUComputePassEncoder) return
    const proto = GPUComputePassEncoder.prototype
    for (const key of ['dispatchWorkgroups', 'dispatchWorkgroupsIndirect']) {
      const dispatch = proto[key]
      proto[key] = function (...args) {
        window.dispatches++
        return dispatch.apply(this, args)
      }
    }
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.evaluate(async () => {
    window.localAPI = await import('/src/local/index.js')
    await window.localAPI.checkGPU()
  })
  const start = performance.now()
  let phase = 'baseline'
  async function sample() {
    const {processInfo} = await cdp.send('SystemInfo.getProcessInfo')
    const pids = processInfo.map(p => p.id).filter(id => id > 0)
    const rss = execFileSync('ps', ['-o','rss=', '-p',pids.join(',')], {encoding:'utf8'})
    const mb = rss.trim().split(/\s+/).reduce((sum, kb) => sum + Number(kb), 0) * 1024 / 1e6
    samples.push({phase, ms: performance.now() - start, mb})
  }
  await sample()
  phase = 'load'
  sampling = true
  sampler = (async () => {
    while (sampling) {
      await sleep(250)
      if (sampling) await sample()
    }
  })().catch(error => { env.samplingError = error.message.split("\n")[0] })
  env.load = await page.evaluate(async () => {
    window.engine = await window.localAPI.loadLocal()
    return window.engine.load
  })
  console.log('Loaded', env.load)
  for (const [i,prompt] of [...prompts,...prompts].entries()) {
    phase = (i < 2 ? 'warmup-' : 'trial-') + (i%2 + 1)
    const log = await page.evaluate(async prompt => {
      const before = window.dispatches
      const result = await window.engine.run(prompt)
      return {...result, gpu_dispatches: window.dispatches - before}
    },prompt)
    await save('raw/' + phase, {...log, runId, phase})
    console.log(phase, log.metrics, log.gpu_dispatches, log.response.slice(0,80))
    if (!log.gpu_dispatches || !log.metrics.count) throw Error('Missing GPU dispatch or generated tokens')
  }
  await sample()
  if (env.samplingError) throw Error(env.samplingError)
  const peak = Math.max(...samples.map(s => s.mb))
  env.memory = {method:'Chrome process RSS sum via CDP + ps, decimal MB, 250 ms sleep',
    baseline_mb: samples[0].mb, peak_mb: peak, delta_mb: peak - samples[0].mb}
  console.log(env.memory)
} catch (error) {
  env.error = error.message.split("\n")[0]
  throw error
} finally {
  sampling = false
  await sampler
  await browser?.close()
  await server.close()
  await save('environment', {...env, warnings:[...warnings]})
  await save('raw/memory', samples)
  console.log(dir)
}
