# B1 · Qwen2.5-0.5B-Instruct trên WebGPU và Modal

[Đề tài](topic.md) · [Yêu cầu](REQUIREMENTS.md) · [Phân công](KE_HOACH.md)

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

Mỗi sự kiện có `ms` tính từ trước khi áp dụng chat template, `raw` chứa ID token do model sinh và `ids` loại token đặc biệt. Dùng `summarize(events)` trong [metrics.js](src/local/metrics.js) để tính lại. Chưa có adapter Modal và bộ đo hai bên. Probe chỉ kiểm chứng local, không thay thế 5 vòng benchmark chính thức.
