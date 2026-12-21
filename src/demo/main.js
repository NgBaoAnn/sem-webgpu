import { checkGPU, loadLocal } from '../local/index.js'

const el = id => document.getElementById(id)
const show = (id, text) => { el(id).textContent = text }
const fmt = value => value == null ? '—' : value.toFixed(2)
let engine, result
try {
  show('gpu', '● WebGPU · ' + await checkGPU())
  show('status', 'Lần đầu sẽ nạp model q4 từ máy.')
  el('run').disabled = false
} catch (error) {
  show('gpu', 'WebGPU không khả dụng')
  show('status', error.message)
}

document.querySelector('form').onsubmit = async event => {
  event.preventDefault()
  const prompt = el('prompt').value.trim()
  if (!prompt || el('run').disabled) return
  el('save').disabled = el('run').disabled = el('prompt').disabled = true
  show('answer', '')
  show('count', '0 token')
  show('ttft', '—')
  show('rate', '—')
  try {
    show('state', 'Đang nạp')
    show('status', 'Đang nạp model…')
    engine ??= await loadLocal(info => {
      if (info.file?.endsWith('.onnx') && info.total) {
        show('status', 'Đọc trọng số · ' + Math.round(100 * info.loaded / info.total) + '%')
      }
    })
    show('load', fmt(engine.load.seconds))
    show('status', 'Đang sinh token…')
    show('state', 'Đang chạy')
    result = await engine.run(prompt, text => { el('answer').textContent += text })
    show('ttft', fmt(result.metrics.ttft_ms))
    show('rate', fmt(result.metrics.tokens_per_second))
    show('count', result.metrics.count + ' token')
    show('state', 'Hoàn tất')
    show('status', 'Model đã sẵn sàng cho lượt tiếp theo.')
    el('save').disabled = false
  } catch (error) {
    show('state', 'Lỗi')
    show('status', error.message + (engine ? '' : ' Kiểm tra npm run model.'))
    console.error(error)
  } finally {
    el('run').disabled = el('prompt').disabled = false
  }
}

el('save').onclick = () => {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], {type:'application/json'}))
  link.download = 'webgpu-' + Date.now() + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
