# B1 · Qwen2.5 trên WebGPU và qua API Modal

Nhóm so sánh thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) trên cùng một laptop. Xem [đề tài](topic.md), [phân công](KE_HOACH.md), [quy trình](REQUIREMENTS.md) và [phần đối chứng](REPORT.md).

**Trạng thái** — Đã có demo WebGPU và API FastAPI. Repo lưu phép đo WebGPU 5 vòng trên Apple M2, một phiên thử Chrome và hai phiên API chạy qua 127.0.0.1 trên RTX 3050 Ti. Chưa chạy T4 trên Modal hay thí nghiệm A/B năm vòng. Không so sánh hiệu năng giữa các máy này.

## Chạy lại từ bản clone

Replay dùng Node.js từ 22.12 trở lên, đã thử với 22.20.0. Phiên benchmark WebGPU dùng Node 22.19.0. Mở terminal tại thư mục muốn chứa repo. Các thay đổi cần có trên nhánh được clone. Nếu nhận ZIP, giải nén và mở terminal ngay tại thư mục chứa `package.json`.

```sh
git clone https://github.com/NgBaoAnn/sem-webgpu.git
cd sem-webgpu
npm run measure -- --replay
npm test
```

Trên PowerShell có chặn script, thay `npm` bằng `npm.cmd`. Replay chỉ cần các module tích hợp của Node, không cần mạng, Python, GPU hay khóa. Khi chưa đặt `B1_MODE`, `npm run measure` mặc định replay. Cờ `--replay` luôn chạy ngoại tuyến kể cả khi đã cấu hình Modal. Thêm đường dẫn sau `--replay` để chọn một thư mục lượt chạy. Bỏ đường dẫn sẽ đọc toàn bộ `results/local-probe-*`, `results/loopback-*`, `results/modal-*` và `results/bench-*`. Với Chrome, kiểm tra lại ID, thời gian và RSS từ log, tách riêng hai lượt warm-up.

| Mẫu [chạy thử trên laptop](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/summary.json) | ID sinh ra | TTFT (ms) | Tốc độ (token/s) |
|---|---:|---:|---:|
| check-vi | 97 | 220,05 | 53,56 |
| check-en | 1 | 52,91 | Không đủ token |

Với API, replay giải mã lại các byte gốc trong `raw/*.json`, tính số đo rồi mới so với `summary.json`. Lệnh in `Replay matches summary.json` nếu khớp và trả mã lỗi khi có chênh lệch hoặc mẫu lỗi. Không sửa log gốc. [.gitattributes](.gitattributes) giữ ký tự xuống dòng LF trên Windows để biểu đồ khớp từng byte. [Phép tính tay, giới hạn và nguồn](REPORT.md) giải thích vì sao hai lượt này chưa đo được chênh lệch WebGPU và Modal.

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

## Đo 5 vòng trên laptop

Dùng macOS có Chrome hỗ trợ WebGPU phần cứng, Node 22.19.0 và npm như [phiên WebGPU](results/bench-local-1797877450073-e49e4ebd/environment.json). Giữ Chrome mở, tránh chuyển chế độ nguồn hoặc chạy tác vụ nặng. Cần mạng khi cài đặt và tải model lần đầu.

```sh
npm ci --ignore-scripts
npm run model
B1_MODE=local npm run measure
```

Có thể dùng `npm run measure -- --local` trên cả PowerShell. Bộ đo kiểm tra lại 5 SHA-256, mở Chrome riêng, nạp model một lần, chạy 2 prompt thử, 2 lượt làm nóng rồi chạy 5 vòng × [10 prompt](data/prompts.json). Chế độ này chỉ đo B. RSS tự động dùng CDP và `ps` trên macOS. Hệ khác không có số RSS.

### Đo cả Modal và WebGPU

Bảo An chạy trên cùng laptop với WebGPU sau khi Nhật Đạt xác nhận ngân sách và mở [endpoint của nhóm](docs/modal.md). Cài dependencies và tải model trước khi mở phiên tính phí. Dùng đúng các biến phía client trong hướng dẫn Modal. Trong khối `try`, chạy `npm run measure -- --cloud` để đánh thức container, rồi chạy ngay `npm run measure -- --ab` nếu lệnh đầu thành công. Trên macOS, với biến xác thực đã cấp cho shell, lệnh tương đương là `B1_MODE=ab npm run measure`. Không lưu khóa trong repo. Chế độ này tự chạy lại 2 prompt thử trong cùng phiên. Lệnh `--cloud` trước đó dùng thêm 2 lượt và chỉ để tránh hết giờ chờ khi container khởi động.

- Mỗi phía có 2 lượt thử và 2 lượt làm nóng. Bộ đo so khớp revision, checksum, tham số sinh, ID đầu vào và kiểm tra backend. Lần lượt gửi A rồi B cho mỗi prompt ở vòng lẻ, B rồi A ở vòng chẵn. Không ghép hai phiên riêng lẻ thành một cặp.
- Mỗi phía cần 50 mẫu chính. A dùng 54 lượt nếu không có sự cố. Hạn mức của máy chủ là 64 lượt cho cùng mã ngân sách. Khi container đổi hoặc báo khởi động lại, lượt đó không vào thống kê. Bộ đo làm nóng lại A hai lần trước khi đo tiếp và lưu lý do cùng đường dẫn lượt cũ trong `retry`.
- Lỗi HTTP, timeout, sai ID hoặc sai backend làm dừng phiên. Xem `failure` và `rows`, kiểm tra ngân sách trước khi chạy phiên mới, ghi lý do vào nhật ký đo. Một token vẫn có TTFT. Không bù mẫu thiếu tốc độ bằng số 0. Nếu ngắt tiến trình trước khi ghi tổng hợp, giữ cả thư mục trong `results/interrupted/` và chạy lại từ đầu.

### Đọc và kiểm tra kết quả

Mỗi phiên có thư mục riêng `results/bench-<mode>-<timestamp>-<id>/`. Lần đo mới ghi thêm thư mục. Replay tính lại, so khớp toàn bộ JSON tổng hợp và SVG, trả mã khác 0 nếu sai hoặc thiếu mẫu.

```sh
npm run measure -- --replay results/bench-local-1797877450073-e49e4ebd
```

| Tệp mẫu | Cách đọc |
|---|---|
| [environment.json](results/bench-local-1797877450073-e49e4ebd/environment.json) | Máy, Git, phiên bản, đồng hồ, cấu hình, prompt, cache và tải model. |
| [Lượt p01 vòng 1](results/bench-local-1797877450073-e49e4ebd/raw/005-measure-1-B-p01.json) | `task` định danh lượt. `raw.sent_ms` và `raw.received` ghi ở Node. B giữ cả ID và văn bản trong `raw.local`. A lưu byte SSE trong `raw.chunks` kèm mốc nhận. |
| [memory.json](results/bench-local-1797877450073-e49e4ebd/memory.json) | Mẫu RSS từ trước khi nạp đến cuối phiên. |
| [summary.json](results/bench-local-1797877450073-e49e4ebd/summary.json) | `rows` có đường dẫn raw, mốc đầu và cuối, số token, trạng thái và lỗi. `results.B.prompts` và `rounds` chứa trung vị, min, max và file gốc. `headline` chỉ tính các vòng đủ 10 mẫu cho chỉ số đó. |
| [Biểu đồ](results/bench-local-1797877450073-e49e4ebd/chart.svg) | Chấm là trung vị, đoạn thẳng là min–max, số trong ngoặc là số mẫu hợp lệ. |

Chỉ so sánh khi `mode=ab` và `complete=true`. `delta` dùng B − A và 100 × (B − A) / A, bỏ trống phần trăm khi A bằng 0. TTFT thấp hơn và tốc độ cao hơn là tốt hơn. Xem [báo cáo](REPORT.md) về giới hạn của đồng hồ và cách tính.

## Chạy demo WebGPU

Dùng Node.js 22.19.0, 24 hoặc 26, npm, curl và Google Chrome có tăng tốc phần cứng. Chừa dung lượng cho dependencies và model q4 khoảng 786 MB. Chạy tại thư mục gốc của repo.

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

## Dùng API WebGPU trực tiếp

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

[Ba slide mở đầu của Nhật Đạt](docs/nhat-dat.pdf) · [Phần kết của Gia An](docs/gia-an.pdf) · [Lời thoại và cách ghép ba phần](docs/trinh-bay.md) · [Nhật ký AI](AI-LOG.md). Chỉ tạo `slides.pdf` và thêm đường dẫn video vào `TALK.md` sau khi nhận đủ bản của cả nhóm.
