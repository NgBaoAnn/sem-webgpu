import { model, generation } from './config.js'
import { summarize } from './metrics.js'

export async function checkGPU() {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter || adapter.info?.isFallbackAdapter) {
    throw Error('Cần WebGPU phần cứng. Hãy dùng Chrome với tăng tốc đồ họa trên localhost hoặc HTTPS.')
  }
  return adapter.info?.vendor || 'WebGPU'
}

export async function loadLocal(progress = () => {}) {
  await checkGPU()
  const { env, AutoTokenizer, AutoModelForCausalLM, TextStreamer } =
    await import('@huggingface/transformers')
  env.allowRemoteModels = false
  env.allowLocalModels = true
  env.localModelPath = '/models/'
  env.useBrowserCache = false
  const ort = env.backends.onnx
  ort.wasm.wasmPaths = new URL('/ort/', location.origin).href
  ort.wasm.numThreads = 1
  const start = performance.now()
  const tokenizer = await AutoTokenizer.from_pretrained('qwen')
  const network = await AutoModelForCausalLM.from_pretrained('qwen', {
    device: 'webgpu', dtype: model.dtype, progress_callback: progress,
  })
  const device = await ort.webgpu.device
  if (!device || device.adapterInfo?.isFallbackAdapter) throw Error('ONNX chưa khởi tạo GPU phần cứng.')
  const weight = performance.getEntriesByType('resource').findLast(r => r.name.endsWith('/model_q4.onnx'))
  const load = {
    seconds: (performance.now() - start) / 1000,
    source: 'localhost', transfer_bytes: weight?.transferSize ?? null,
    cache: !weight ? 'unknown' : weight.transferSize === 0 ? 'browser-cache' : 'server',
    vendor: device.adapterInfo?.vendor, architecture: device.adapterInfo?.architecture,
    runtime: ort.versions.web,
  }
  let busy = false
  async function run(prompt, onText = () => {}, onToken) {
    if (!prompt.trim() || busy) throw Error('Cần prompt hợp lệ và model rảnh.')
    busy = true
    const events = []
    let response = ''
    const streamer = new TextStreamer(tokenizer, {
      skip_prompt: true,
      token_callback_function(tokens) {
        const ms = performance.now() - startMs
        const raw = tokens.map(Number)
        onToken?.(raw)
        events.push({ ms, raw, ids: raw.filter(id => !tokenizer.all_special_ids.includes(id)) })
      },
      callback_function(text) {
        response += text
        onText(text)
      },
    })
    const started_at = new Date().toISOString()
    const startMs = performance.now()
    try {
      const formatted = tokenizer.apply_chat_template([{ role: 'user', content: prompt }],
        { tokenize: false, add_generation_prompt: true })
      const inputs = tokenizer(formatted, { add_special_tokens: false })
      await network.generate({ ...inputs, ...generation, streamer })
      return {
        started_at, backend: 'webgpu', prompt, input_ids: Array.from(inputs.input_ids.data, Number),
        model, generation, load, events, response, metrics: summarize(events),
      }
    } finally {
      busy = false
    }
  }
  return { run, load, dispose: () => network.dispose() }
}
