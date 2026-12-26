# B1 · Qwen2.5 trên WebGPU so với API CUDA trên cùng laptop

Nhóm so sánh thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) của cùng một mô hình khi chạy qua API CUDA cục bộ (A) và khi chạy trong Chrome bằng WebGPU (B). Xem [báo cáo](REPORT.md), [đề tài](topic.md), [phân công](KE_HOACH.md) và [quy trình](REQUIREMENTS.md).

| [Phiên chính, RTX 3050 Ti](results/bench-laptop-1798174435406-41811f21/summary.json) | A · CUDA | B · WebGPU |
|---|---:|---:|
| TTFT, trung vị [min–max] của 5 vòng (ms) | 47,78 [47,46–48,45] | 89,09 [87,32–99,63] |
| Tốc độ, trung vị [min–max] của 5 vòng (token/s) | 60,06 [57,37–64,77] | 32,05 [31,54–39,41] |

**Chỉ chiều chênh lệch TTFT nhất quán qua bốn phiên.** Trong [dữ liệu](results/laptop-comparison.json) trên cùng máy, WebGPU chờ token đầu lâu hơn ở 200/200 cặp, nhưng chỉ sinh chậm hơn ở 155/200 cặp. Xem [bảng tổng hợp](REPORT.md#độ-ổn-định-qua-bốn-phiên).

Không cần tài khoản, khóa API hay trả phí.

## 1. Tính lại số liệu từ log (mọi máy)

Cần Git và Node.js từ 22.12, đã thử với 22.20.0. Không cần GPU, Python hay `npm install`.

```sh
git clone https://github.com/NgBaoAnn/sem-webgpu.git
cd sem-webgpu
npm run measure -- --replay
npm test
```

Replay đọc mốc thời gian và phản hồi gốc trong `raw/`, tính lại toàn bộ rồi so với `summary.json` và `chart.svg`. Lệnh in `Replay matches ...` cho từng phiên và trả mã khác 0 nếu có sai lệch. Thêm đường dẫn sau `--replay` để chọn một phiên. Khi không có tham số, `npm run measure` cũng chạy replay. Nếu PowerShell chặn script, thay `npm` bằng `npm.cmd`. [.gitattributes](.gitattributes) giữ ký tự xuống dòng LF trên Windows để biểu đồ khớp từng byte.

### Đối chiếu bốn phiên A/B và phiên Intel

Cuối lệnh replay có bảng tổng hợp bốn phiên RTX đã công bố. Mỗi chỉ số lấy trung vị của 10 prompt trong mỗi vòng, rồi trung vị của 5 vòng trong mỗi phiên. Bảng cuối lấy trung vị [min–max] của 4 giá trị theo phiên, với B − A tính trong từng phiên trước khi tổng hợp. Chỉ làm tròn khi xuất số.

| Chỉ số | CUDA | WebGPU | B − A theo phiên |
|---|---:|---:|---:|
| TTFT (ms) | 65,62 [47,35–98,46] | 122,67 [89,09–201,95] | +49,77 [+41,31 đến +118,49] |
| Tốc độ (token/s) | 56,38 [26,69–64,70] | 31,42 [12,32–32,85] | −29,93 [−40,37 đến +4,10] |

Chỉ **3/12** trung vị của ba phiên sau nằm trong min–max 5 vòng của phiên đầu. Replay khớp nghĩa là tính lại đúng từ log. Độ ổn định khi đo mới cần kiểm tra riêng theo mục 2.

Chạy `npm run evidence` từ thư mục gốc. Lệnh chạy lại phép tính từ log gốc, kiểm tra từng `summary.json` và `chart.svg`, rồi in [bảng đối chiếu](results/laptop-comparison.json). Không cần cài thêm gói. `npm test` kiểm tra kết quả với tệp đã lưu.

- `across.between` chứa bảng trên. `across.against_first` lưu từng phép so với khoảng phiên đầu, gồm cả độ lệch ngoài khoảng.
- `comparison` đối chiếu bốn trung vị lúc 12:04 với min–max phiên chính trước khi làm tròn. TTFT của A thấp hơn cận dưới 0,11 ms. Khoảng 5 vòng mô tả một phiên, không bảo đảm mọi lần đo mới đều nằm trong đó.
- `sessions` liệt kê bốn phiên A/B, số cặp WebGPU chậm hơn ở từng chỉ số, commit và chênh lệch B − A. Khi có dữ liệu, `telemetry` ghi theo vòng số mẫu, trạng thái, xung (MHz), nhiệt độ (°C), công suất (W) và tốc độ sinh.
- `main` và `repeat` ghi riêng hai phiên. Lệnh so cấu hình máy, nguồn, GPU, driver, trình duyệt và runtime giữa cả bốn phiên. Replay kiểm tra model, tham số sinh và ID đầu vào. Với cùng vòng và prompt, 50/50 cặp trùng ID nội dung đầu ra ở từng phiên.
- `first_request_ttft_ms` là TTFT của lượt đầu tiên ngay sau mỗi lần nạp. Đây là lượt làm nóng, không nằm trong số chính. API đã chạy thử 2 token lúc khởi động nên lượt đầu của A không lạnh như B. `sha_and_cuda_check_s` là thời gian của khâu đó cùng kiểm tra SHA-256.
- `send_to_last_content_ms` tính từ gửi đến token nội dung cuối. `p03_to_p10_*` chỉ dùng tám prompt cuối mỗi vòng để kiểm tra ảnh hưởng của hai prompt đầu. Cả hai phép tính lấy trung vị theo vòng rồi lấy trung vị và min–max qua năm vòng. Bảng chính vẫn dùng đủ 10 prompt.
- `intel.B` so tốc độ từng vòng theo đồng hồ bên trong Chrome và đồng hồ Node. Hai mốc đo riêng cho phép kiểm tra liệu tốc độ đã giảm ngay trong Chrome hay chỉ giảm khi nhận qua Playwright.

## 2. Đo lại A và B (Windows, GPU NVIDIA)

Cần Windows 11, GPU NVIDIA có khoảng 4 GB bộ nhớ, driver tương thích GPU và CUDA, Google Chrome, CPython 3.12 x64 và khoảng 5 GB trống. Chạy trong PowerShell tại thư mục gốc của repo.

```powershell
npm ci --ignore-scripts
py -3.12 -m venv "$env:TEMP/b1-qwen/env"
$env:B1_PYTHON = "$env:TEMP/b1-qwen/env/Scripts/python.exe"
& $env:B1_PYTHON -m pip install -r src/cloud/requirements-laptop.txt
npm run measure -- --laptop
```

**Lưu ý về CUDA.** [Gói cài trên laptop](src/cloud/requirements-laptop.txt) ghim CUDA Runtime 12.4.127. [Tài liệu ONNX Runtime](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) ghi CUDA 12.8 cho bản 1.23, nhưng [gói 1.23.2 tự báo](results/cuda-runtime.txt) được dựng với CUDA 12.2, và [PyPI](https://pypi.org/project/onnxruntime-gpu/1.23.2/) khai báo phụ thuộc `nvidia-cuda-runtime-cu12~=12.0`. Nếu API không khởi động, so thư viện trên máy với tệp đó bằng lệnh sau.

```powershell
& $env:B1_PYTHON -c "import onnxruntime as ort; ort.preload_dlls(directory=''); ort.print_debug_info()"
```

Nếu không có `py`, thay bằng đường dẫn đầy đủ tới `python.exe` của bản 3.12. Khi mở terminal mới, chỉ cần đặt lại `B1_PYTHON` rồi chạy dòng cuối.

Lần đầu, lệnh đo tải model khoảng 786 MB và kiểm tra SHA-256. Phép đo mất khoảng 8 phút. Cửa sổ Chrome tự mở và đóng 5 lần. Hãy cắm sạc, đóng ứng dụng nặng và để yên máy đến khi có dòng `laptop complete`.

- Mỗi vòng, từng bên chạy trong tiến trình mới, nạp model, làm nóng 2 lượt rồi đo 10 [prompt](data/prompts.json). Thứ tự là A–B ở vòng lẻ, B–A ở vòng chẵn. Hai engine không bao giờ cùng nằm trong bộ nhớ.
- Bộ đo dừng nếu SHA-256, tham số sinh hoặc ID đầu vào khác nhau, nếu MatMulNBits không chạy trên CUDA, hoặc nếu Chrome không dùng GPU NVIDIA. Nó báo số cặp câu trả lời có ID đầu ra trùng nhau.
- Chrome trên Windows thường chọn GPU tích hợp, nên bộ đo thêm `--force_high_performance_gpu` để hai bên dùng cùng GPU. Cờ `--no-proxy-server` tránh việc Chrome treo khi dò proxy cho trang tại 127.0.0.1.
- Bộ đo ghi mức hoạt động và xung GPU mỗi 500 ms, in trung vị ở cột `GPU MHz`. Khi so hai phiên, xem cột này trước. Kết quả trên máy khác sẽ khác.

Kiểm tra riêng API, không mở Chrome: `& $env:B1_PYTHON -m src.cloud.smoke public/models/qwen`. Kiểm thử Python: `& $env:B1_PYTHON -m unittest discover -s test`.

### Kiểm tra một phiên đo mới

- Trước khi chạy, giữ máy cắm sạc, dùng cùng chế độ nguồn (máy gốc dùng Legion Balance Mode), đóng tác vụ GPU khác và để máy về trạng thái nghỉ. Ghi lại khác biệt về máy, Chrome, driver hoặc chế độ nguồn khi báo kết quả.
- Sau `npm run measure -- --laptop`, xem bảng `vs four published sessions`. Mỗi dòng có trung vị mới, min–max giữa bốn phiên cũ, cờ `in_range` và khoảng cách tới biên gần nhất nếu nằm ngoài. Lệnh so trước khi làm tròn. Kết quả ngoài khoảng vẫn được lưu. Bốn mã phiên [được cố định trong mã](src/benchmark/comparison.mjs) nên phiên mới không làm rộng khoảng tham chiếu.
- Có thể xem lại bảng bằng `npm run measure -- --replay results/<tên-thư-mục-phiên-mới>`. Để thử luồng so sánh trên mọi máy, dùng `npm run measure -- --replay results/trials/bench-laptop-1798173046422-cd707ee0`. Đây là phiên thử cũ có `dirty: true`, chỉ dùng để kiểm tra lệnh.
- Nếu lệch, giữ toàn bộ log và đối chiếu `environment.json` (nguồn, GPU, trình duyệt, `loads.A/B[].gpu`) với [phiên 21:58](results/bench-laptop-1798210728410-70326e45/environment.json). Chỉ phiên này trong bốn phiên công bố có số đo GPU từng vòng. Không loại phiên hoặc suy ra nguyên nhân chỉ từ xung.

## 3. Đo riêng WebGPU (Windows hoặc macOS)

Chỉ cần Node, Chrome có WebGPU phần cứng và khoảng 1 GB trống. Chế độ này để Chrome tự chọn GPU, nạp model một lần rồi chạy 5 vòng.

```sh
npm ci --ignore-scripts
npm run measure -- --local
```

Repo có hai phiên loại này: [GPU Intel tích hợp trên laptop chính](results/bench-local-1798173918476-d5567473/summary.json) và [Apple M2](results/bench-local-1797877450073-e49e4ebd/summary.json). Không ghép số của hai máy khác nhau thành một cặp A/B.

## 4. Đọc kết quả

Mỗi phiên có thư mục riêng `results/bench-<chế độ>-<thời điểm>-<mã>/` và không ghi đè phiên cũ.

| Tệp | Nội dung |
|---|---|
| [environment.json](results/bench-laptop-1798174435406-41811f21/environment.json) | Máy, nguồn điện, commit, phiên bản, cấu hình, thời gian nạp và bộ nhớ GPU của từng vòng. |
| [raw/](results/bench-laptop-1798174435406-41811f21/raw) | Từng lượt. `task` cho biết vòng, bên và prompt. A lưu byte SSE trong `raw.chunks`, B lưu ID trong `raw.received` và `raw.local`. Tất cả kèm mốc thời gian. |
| [memory.json](results/bench-laptop-1798174435406-41811f21/memory.json) | Mẫu RSS theo bên và vòng. |
| [summary.json](results/bench-laptop-1798174435406-41811f21/summary.json) | `headline` là số chính. `prompts` và `rounds` dẫn tới tệp gốc. `loads` là chi phí nạp, `delta` là B − A, `same_output` là số cặp trùng đầu ra. |
| [chart.svg](results/bench-laptop-1798174435406-41811f21/chart.svg) | Trung vị và min–max của từng prompt. |

**Tính tay một mẫu.** Ở vòng 1, p01 có 45 token nội dung trên cả hai bên.

- [A](results/bench-laptop-1798174435406-41811f21/raw/003-measure-1-A-p01.json) có TTFT = 12.058,89 − 12.010,55 = 48,34 ms. Tốc độ = 44 / 0,72857 = 60,39 token/s.
- [B](results/bench-laptop-1798174435406-41811f21/raw/015-measure-1-B-p01.json) có TTFT = 47.952,88 − 47.821,29 = 131,59 ms. Tốc độ = 44 / 1,15976 = 37,94 token/s.

Các thư mục khác trong `results/`:

- [Phiên a199a7e3](results/bench-laptop-1798175058807-a199a7e3/summary.json) là lần đo lại từ bản clone mới, dùng để kiểm tra khả năng tái lập. Phiên [e8d2f703](results/bench-laptop-1798209829124-e8d2f703/summary.json) và [70326e45](results/bench-laptop-1798210728410-70326e45/summary.json) đo buổi tối, khi GPU chạy chậm hơn.
- `results/trials/` giữ hai phiên thử trước khi chốt mã. Phiên `…54cf9107` nạp hai engine cùng lúc và là lý do nhóm đổi cách đo. Phiên `…cd707ee0` dùng cách đo hiện tại, có thể replay bằng đường dẫn.
- `results/interrupted/` giữ các phiên bị dừng giữa chừng, không tham gia thống kê.
- `results/loopback-*` và `results/local-probe-*` là các lượt kiểm tra ban đầu.

## Chạy demo WebGPU

Dùng Node.js từ 22.12, npm, curl và Google Chrome có tăng tốc phần cứng. Chừa dung lượng cho dependencies và model q4 khoảng 786 MB. Chạy tại thư mục gốc của repo.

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

[slides.pdf](slides.pdf) · [Lời thoại và cách ghép video](docs/trinh-bay.md) · [Nhật ký AI](AI-LOG.md) · [Tự chấm](SELF_ASSESSMENT_REPORT.md). Đường dẫn video sẽ nằm trong `TALK.md` khi nhóm quay xong.

Phương án ban đầu dùng API trên Modal vẫn còn trong [tài liệu riêng](docs/modal.md). Nhóm chưa chạy phương án này và không dùng nó trong báo cáo.
