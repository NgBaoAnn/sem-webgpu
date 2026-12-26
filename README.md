# B1 · Qwen2.5 trên WebGPU so với API CUDA trên cùng laptop

Nhóm so sánh thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) của cùng một mô hình khi chạy qua API CUDA cục bộ (A) và khi chạy trong Chrome bằng WebGPU (B). Xem [báo cáo](REPORT.md), [đề tài](topic.md), [phân công](KE_HOACH.md) và [quy trình](REQUIREMENTS.md).

| RTX 3050 Ti, 26/12/2026 | A · CUDA | B · WebGPU |
|---|---:|---:|
| TTFT (ms), [phiên 18:21](results/bench-laptop-1798284097237-de031690/summary.json) | 48,07 [47,84–51,17] | 90,89 [86,48–100,52] |
| TTFT (ms), [đo lại 18:27](results/bench-laptop-1798284477803-1cc46d1d/summary.json) | 48,50 [48,35–50,37] | 93,40 [88,08–101,71] |
| Tốc độ (token/s), phiên 18:21 | 62,73 [55,26–64,59] | 37,28 [35,82–40,53] |
| Tốc độ (token/s), đo lại 18:27 | 62,11 [59,83–62,61] | 37,40 [35,05–38,46] |

Mỗi ô là trung vị [min–max] của 5 vòng. WebGPU chờ lâu hơn và sinh chậm hơn ở 100/100 cặp. Các số này đo khi **Chrome ở trước các cửa sổ khác**. Khi nằm sau, WebGPU [chậm khoảng ba lần](REPORT.md#chrome-nằm-sau-cửa-sổ-khác-thì-webgpu-chậm-khoảng-ba-lần).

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

### Đối chiếu các phiên

Cuối lệnh replay có bảng tổng hợp hai phiên chính. Với A và B, bảng lấy trung vị [min–max] của cả 10 vòng. B − A tính trong từng phiên trước khi tổng hợp. Chỉ làm tròn khi xuất số.

| Chỉ số | CUDA | WebGPU | B − A theo phiên |
|---|---:|---:|---:|
| TTFT (ms) | 48,37 [47,84–51,17] | 91,08 [86,48–101,71] | +43,86 [+42,82 đến +44,89] |
| Tốc độ (token/s) | 62,33 [55,26–64,59] | 37,34 [35,05–40,53] | −25,09 [−25,46 đến −24,71] |

Cả **4/4** trung vị của phiên sau nằm trong min–max 5 vòng của phiên đầu. Replay khớp nghĩa là tính lại đúng từ log. Để kiểm tra khi đo mới, xem mục 2.

Chạy `npm run evidence` từ thư mục gốc. Lệnh chạy lại phép tính từ log gốc, kiểm tra từng `summary.json` và `chart.svg`, rồi in [bảng đối chiếu](results/laptop-comparison.json). Không cần cài thêm gói. `npm test` kiểm tra kết quả với tệp đã lưu.

- `across.between` chứa bảng trên. `across.second_against_first` và `first_against_second` lưu phép so hai chiều giữa hai phiên, gồm cả độ lệch ngoài khoảng.
- `window_order` tính lại phép thử đổi thứ tự cửa sổ từ từng lượt.
- `sessions` là hai phiên chính. `uncontrolled` là năm phiên trước đó, khi bộ đo chưa giữ hay ghi thứ tự cửa sổ. Mỗi mục có số cặp WebGPU chậm hơn, commit và B − A. Khi có dữ liệu, `telemetry` ghi theo vòng số mẫu, trạng thái, xung (MHz), nhiệt độ (°C), công suất (W) và tốc độ sinh.
- `main` và `repeat` ghi riêng hai phiên chính. Lệnh so cấu hình máy, nguồn, GPU, driver, trình duyệt và runtime giữa cả bảy phiên. Replay kiểm tra model, tham số sinh và ID đầu vào. Với cùng vòng và prompt, 50/50 cặp trùng ID nội dung đầu ra ở từng phiên.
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

Lần đầu, lệnh đo tải model khoảng 786 MB và kiểm tra SHA-256. Phép đo mất khoảng 8 phút. Cửa sổ Chrome tự mở và đóng 5 lần. Hãy cắm sạc, đóng ứng dụng nặng, không khóa màn hình và **không dùng máy** đến khi có dòng `laptop complete`. Bộ đo tự đưa Chrome lên trước và sẽ giành cửa sổ nếu bạn đang làm việc khác.

- Mỗi vòng, từng bên chạy trong tiến trình mới, nạp model, làm nóng 2 lượt rồi đo 10 [prompt](data/prompts.json). Thứ tự là A–B ở vòng lẻ, B–A ở vòng chẵn. Hai engine không bao giờ cùng nằm trong bộ nhớ.
- Bộ đo dừng nếu SHA-256, tham số sinh hoặc ID đầu vào khác nhau, nếu MatMulNBits không chạy trên CUDA, hoặc nếu Chrome không dùng GPU NVIDIA. Nó báo số cặp câu trả lời có ID đầu ra trùng nhau.
- Chrome trên Windows thường chọn GPU tích hợp, nên bộ đo thêm `--force_high_performance_gpu` để hai bên dùng cùng GPU. Cờ `--no-proxy-server` tránh việc Chrome treo khi dò proxy cho trang tại 127.0.0.1.
- Trên Windows, bộ đo giữ Chrome ở trước và in `Chrome in front { front, requests }`. Nếu `front` nhỏ hơn 50, có lượt bị gián đoạn. Xem ảnh hưởng của thứ tự cửa sổ bằng `node scripts/window-focus.mjs`, mất khoảng một phút, [kết quả của nhóm](results/window-focus-1798283543169.json).
- Bộ đo ghi mức hoạt động và xung GPU mỗi 500 ms, in trung vị ở cột `GPU MHz`. Khi so hai phiên, xem cột này trước. Kết quả trên máy khác sẽ khác.

Kiểm tra riêng API, không mở Chrome: `& $env:B1_PYTHON -m src.cloud.smoke public/models/qwen`. Kiểm thử Python: `& $env:B1_PYTHON -m unittest discover -s test`.

### Kiểm tra một phiên đo mới

- Trước khi chạy, giữ máy cắm sạc, dùng cùng chế độ nguồn (máy gốc dùng Legion Balance Mode), đóng tác vụ GPU khác và để máy về trạng thái nghỉ. Ghi lại khác biệt về máy, Chrome, driver hoặc chế độ nguồn khi báo kết quả.
- Sau `npm run measure -- --laptop`, xem bảng `vs the 10 published rounds`. Mỗi dòng có trung vị mới, min–max của 10 vòng đã công bố, cờ `in_range` và khoảng cách tới biên gần nhất nếu nằm ngoài. Lệnh so trước khi làm tròn. Kết quả ngoài khoảng vẫn được lưu. Hai mã phiên [được cố định trong mã](src/benchmark/comparison.mjs) nên phiên mới không làm rộng khoảng tham chiếu.
- Có thể xem lại bảng bằng `npm run measure -- --replay results/<tên-thư-mục-phiên-mới>`. Để thử luồng so sánh trên mọi máy, dùng `npm run measure -- --replay results/trials/bench-laptop-1798173046422-cd707ee0`. Đây là phiên thử cũ có `dirty: true`, chỉ dùng để kiểm tra lệnh.
- Nếu lệch, giữ toàn bộ log, xem `Chrome in front` và cột `GPU MHz` trước, rồi đối chiếu `environment.json` với [phiên 18:27](results/bench-laptop-1798284477803-1cc46d1d/environment.json). Không loại phiên hoặc suy ra nguyên nhân chỉ từ xung.

## 3. Đo riêng WebGPU (Windows hoặc macOS)

Chỉ cần Node, Chrome có WebGPU phần cứng và khoảng 1 GB trống. Chế độ này để Chrome tự chọn GPU, nạp model một lần rồi chạy 5 vòng.

```sh
npm ci --ignore-scripts
npm run measure -- --local
```

Repo có hai phiên loại này: [GPU Intel tích hợp trên laptop chính](results/bench-local-1798284919112-eccb2347/summary.json) và [Apple M2](results/bench-local-1797877450073-e49e4ebd/summary.json). Không ghép số của hai máy khác nhau thành một cặp A/B.

## 4. Đọc kết quả

Mỗi phiên có thư mục riêng `results/bench-<chế độ>-<thời điểm>-<mã>/` và không ghi đè phiên cũ.

| Tệp | Nội dung |
|---|---|
| [environment.json](results/bench-laptop-1798284097237-de031690/environment.json) | Máy, nguồn điện, commit, phiên bản, cấu hình, thời gian nạp và bộ nhớ GPU của từng vòng. |
| [raw/](results/bench-laptop-1798284097237-de031690/raw) | Từng lượt. `task` cho biết vòng, bên và prompt. A lưu byte SSE trong `raw.chunks`, B lưu ID trong `raw.received` và `raw.local`. Tất cả kèm mốc thời gian. |
| [memory.json](results/bench-laptop-1798284097237-de031690/memory.json) | Mẫu RSS theo bên và vòng. |
| [summary.json](results/bench-laptop-1798284097237-de031690/summary.json) | `headline` là số chính. `prompts` và `rounds` dẫn tới tệp gốc. `loads` là chi phí nạp, `delta` là B − A, `same_output` là số cặp trùng đầu ra. |
| [chart.svg](results/bench-laptop-1798284097237-de031690/chart.svg) | Trung vị và min–max của từng prompt. |

**Tính tay một mẫu.** Ở vòng 1, p01 có 45 token nội dung trên cả hai bên.

- [A](results/bench-laptop-1798284097237-de031690/raw/003-measure-1-A-p01.json) có TTFT = 14.146,27 − 14.095,10 = 51,17 ms. Tốc độ = 44 / 0,79222 = 55,54 token/s.
- [B](results/bench-laptop-1798284097237-de031690/raw/015-measure-1-B-p01.json) có TTFT = 58.835,68 − 58.697,60 = 138,07 ms. Tốc độ = 44 / 1,28764 = 34,17 token/s.

Các thư mục khác trong `results/`:

- [Phiên 1cc46d1d](results/bench-laptop-1798284477803-1cc46d1d/summary.json) là lần đo lại ngay sau phiên chính.
- Năm phiên `bench-laptop-*` còn lại (`41811f21`, `a199a7e3`, `e8d2f703`, `70326e45`, `b43d7c90`) và phiên Intel `d5567473` đo trước khi bộ đo giữ Chrome ở trước. Nhóm giữ lại để đối chiếu, không dùng làm số chính.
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
