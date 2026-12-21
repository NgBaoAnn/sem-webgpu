# B1 · Qwen2.5 trên WebGPU và qua API Modal

Nhóm so sánh thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) trên cùng một laptop. Xem [đề tài](topic.md), [phân công](KE_HOACH.md), [quy trình](REQUIREMENTS.md) và [phần đối chứng](REPORT.md).

**Trạng thái** — Đã có demo WebGPU và API FastAPI. Repo lưu một phiên Chrome trên Apple M2 và hai phiên API chạy qua 127.0.0.1 trên RTX 3050 Ti. Chưa chạy T4 trên Modal hay thí nghiệm A/B năm vòng. Không so sánh hiệu năng giữa các máy này.

## Chạy lại từ bản clone

Replay dùng Node.js từ 22.12 trở lên, đã thử với 22.20.0. Dùng Node 24 hoặc 26 cho demo WebGPU. Mở terminal tại thư mục muốn chứa repo. Các thay đổi cần có trên nhánh được clone. Nếu nhận ZIP, giải nén và mở terminal ngay tại thư mục chứa `package.json`.

```sh
git clone https://github.com/NgBaoAnn/sem-webgpu.git
cd sem-webgpu
npm run measure -- --replay
npm test
```

Trên PowerShell có chặn script, thay `npm` bằng `npm.cmd`. Replay chỉ cần các module tích hợp của Node, không cần mạng, Python, GPU hay khóa. Hiện `npm run measure` mặc định cũng replay để tránh gọi API ngoài ý muốn. Thêm đường dẫn sau `--replay` để chọn một thư mục lượt chạy. Bỏ đường dẫn sẽ đọc toàn bộ `results/local-probe-*`, `results/loopback-*` và `results/modal-*`. Với Chrome, kiểm tra lại ID, thời gian và RSS từ log, tách riêng hai lượt warm-up.

| Mẫu [chạy thử trên laptop](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/summary.json) | ID sinh ra | TTFT (ms) | Tốc độ (token/s) |
|---|---:|---:|---:|
| check-vi | 97 | 220,05 | 53,56 |
| check-en | 1 | 52,91 | Không đủ token |

Với API, replay giải mã lại các byte gốc trong `raw/*.json`, tính số đo rồi mới so với `summary.json`. Lệnh in `Replay matches summary.json` nếu khớp và trả mã lỗi khi có chênh lệch hoặc mẫu lỗi. Không sửa log gốc. [Phép tính tay, giới hạn và nguồn](REPORT.md) giải thích vì sao hai lượt này chưa đo được chênh lệch WebGPU và Modal.

## Chạy mới hoàn toàn trên laptop NVIDIA

Ví dụ cho Windows PowerShell, CPython 3.12 x64, GPU hỗ trợ CUDA 12 và driver tương thích. Dùng thư mục tạm bên ngoài repo cho môi trường Python và model. Nếu không có `py`, dùng đường dẫn đầy đủ đến CPython 3.12. Không cần đăng nhập Modal.

```powershell
$work = Join-Path $env:TEMP 'b1-qwen'
py -3.12 -m venv "$work/env"
$python = "$work/env/Scripts/python.exe"
& $python -m pip install -r src/cloud/requirements.txt uvicorn==0.38.0 httpx==0.28.1 modal==1.7.1
& $python -m pip install nvidia-cublas-cu12==12.4.5.8 nvidia-cuda-runtime-cu12==12.4.127 nvidia-cufft-cu12==11.2.1.3 nvidia-cudnn-cu12==9.6.0.74 nvidia-cuda-nvrtc-cu12==12.4.127
& $python -m unittest discover -s test -v
& $python -m src.cloud.engine "$work/model"
& $python -m src.cloud.smoke "$work/model"
```

Lệnh tải model chỉ cần chạy một lần. Tệp ONNX khoảng 786 MB, thư viện GPU cần thêm vài GB. Mỗi lần chạy `smoke` kiểm tra lại năm SHA-256, thử hai bước trên CUDA, mở FastAPI tại 127.0.0.1 trên cổng tạm, gọi Node để đo hai [prompt kiểm tra](src/cloud/probes.json), ghi một thư mục mới dưới `results/` và đóng máy chủ. Nếu thiếu CUDA hoặc trace không có MatMulNBits trên CUDA, chương trình dừng.

Hai lượt mới dùng cùng prompt với Chrome, khác hai mẫu minh họa phía trên. [Test đối chiếu](test/cloud.test.mjs) kiểm tra log đã lưu, gồm cấu hình, ID đầu vào, đầu ra và nội dung. Để kiểm tra độc lập cách đặt chat template, ID đầu vào và giải mã đầu ra với Transformers.js, dùng cùng thư mục model. Có thể thay thư mục kết quả bằng lần chạy mới.

```powershell
npm ci --ignore-scripts
node tools/check-tokenizer.mjs "$work/model" results/loopback-2026-12-21T14-27-59.116Z-ccc27de9
```

## Đối chứng trên Modal

[Hướng dẫn cấu hình endpoint và ngân sách](docs/modal.md) dành cho lần chạy đã được nhóm duyệt. Chỉ `npm run measure -- --cloud` mới gọi hai prompt qua Modal. Chưa có lệnh chạy đủ 100 mẫu A/B. Gia An có thể dùng lại `capture`, `events` và `summarize` trong [stream.mjs](src/cloud/stream.mjs) cho từng lượt A. Khi tích hợp, giữ cách lọc ID đặc biệt của WebGPU và tách cache HTTP khỏi trạng thái model đã nạp.

## Chạy demo WebGPU

Dùng Node.js 24 hoặc 26, npm, curl và Google Chrome có tăng tốc phần cứng. Chừa dung lượng cho dependencies và model q4 khoảng 786 MB. Chạy tại thư mục gốc của repo.

```sh
npm ci
npm run model
npm run dev
```

Mở địa chỉ localhost do Vite in ra. Nhập prompt và chọn **Chạy thử**. Lượt đầu nạp model từ máy. Các lượt tiếp theo dùng model trong bộ nhớ, mỗi lượt khởi tạo một hội thoại mới. Nút **Tải log JSON** lưu cả prompt, phản hồi, token ID và các mốc đo. Không nhập thông tin riêng tư vào dữ liệu dự định công bố.

`npm run model` tải các file còn thiếu hoặc sai checksum từ revision trong [config.js](src/local/config.js), xác minh SHA-256 và lưu vào `public/models/qwen/`. Chạy lại lệnh này nếu tải bị gián đoạn. Không commit model. WebGPU yêu cầu localhost hoặc HTTPS. Nếu Chrome không cấp adapter phần cứng, kiểm tra tăng tốc đồ họa và khởi động lại trình duyệt.

## Kiểm chứng local trên macOS

```sh
npm test
npm run probe
```

Probe kiểm tra checksum, mở một phiên Chrome riêng bằng Playwright, chạy hai lượt làm nóng và hai prompt thử rồi đóng phiên. Giữ cửa sổ này hoạt động đến khi kết thúc. Log nằm trong `results/local-probe-<timestamp>/`.

- `environment.json` lưu môi trường, thời gian nạp, dấu hiệu cache, cảnh báo runtime và mức tăng RSS. `raw/memory.json` lưu từng mẫu bộ nhớ.
- `raw/warmup-*.json` và `raw/trial-*.json` lưu các lượt riêng. `gpu_dispatches` đếm lệnh WebGPU compute trong lúc sinh. Nếu không thấy lệnh, probe báo lỗi. Số đếm này không xác định tỷ lệ phép toán chạy trên CPU.
- Mức nền lấy trước khi gọi bộ nạp. Script lấy danh sách PID của Chrome riêng qua CDP rồi cộng RSS từ `ps`, nghỉ 250 ms giữa các mẫu và lưu thời gian thực. Mức tăng là đỉnh quan sát được trừ nền, đơn vị MB thập phân. Có thể đếm trùng vùng nhớ chung hoặc bỏ lỡ đỉnh ngắn. Đây là RSS của cả phiên Chrome, không phải VRAM riêng.
- Thời gian nạp đo từ lúc bắt đầu tải tokenizer đến khi model và thiết bị sẵn sàng. Model được phục vụ từ máy. Thời gian tải file từ Hugging Face bằng CLI được loại riêng. `transfer_bytes` phản ánh giao dịch HTTP ở trình duyệt, không xác định cache của hệ điều hành.

## Ghép với benchmark

Dùng trong trình duyệt, gọi `loadLocal()` một lần rồi chạy tuần tự. Kết quả của `run` có thể ghi trực tiếp thành JSON. Không tính hai lượt làm nóng vào kết quả đo.

```js
import { loadLocal } from './src/local/index.js'

const engine = await loadLocal()
const log = await engine.run('Explain WebGPU.', text => console.log(text))
console.log(log.metrics, log.input_ids, log.events)
await engine.dispose()
```

Mỗi sự kiện có `ms` tính từ trước khi áp dụng chat template, `raw` chứa ID token do model sinh và `ids` loại token đặc biệt. Dùng `summarize(events)` trong [metrics.js](src/local/metrics.js) để tính lại. Probe chỉ kiểm chứng local, không thay thế 5 vòng benchmark chính thức.

## Trình bày

[Ba slide mở đầu của Nhật Đạt](docs/nhat-dat.pdf) · [Lời thoại và cách ghép ba phần](docs/trinh-bay.md) · [Nhật ký AI](AI-LOG.md). Chỉ tạo `slides.pdf` và thêm đường dẫn video vào `TALK.md` sau khi nhận đủ bản của cả nhóm.
