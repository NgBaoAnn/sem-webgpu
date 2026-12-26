https://github.com/NgBaoAnn/sem-webgpu

# B1 · Qwen2.5 trên WebGPU và API CUDA

## Câu hỏi và đối chứng

Trên cùng GPU của một laptop, khi chuyển Qwen2.5-0.5B-Instruct q4 từ API CUDA cục bộ sang WebGPU trong Chrome, thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) thay đổi bao nhiêu? Nhóm đo thêm thời gian nạp (s) và bộ nhớ (MB).

- **A, đối chứng.** FastAPI và ONNX Runtime 1.23.2 với CUDA, gửi từng ID token qua SSE tại 127.0.0.1.
- **B, thay đổi.** Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0 trong Chrome 159.0.8154.113, dùng WebGPU.
- **Giữ cố định.** Cùng laptop, GPU, nguồn điện và [10 prompt tiếng Việt và tiếng Anh](data/prompts.json). Hai bên khớp [revision và SHA-256 của 5 tệp](src/cloud/model.json), gồm trọng số, tokenizer và cấu hình chat. Mỗi lượt gửi một yêu cầu độc lập, chọn token xác suất cao nhất và dừng tại EOS hoặc sau 128 token mới.

Hai cách triển khai khác cả runtime và kênh truyền ID nên không thể quy riêng chênh lệch cho WebGPU.

## Cách đo

[Môi trường](results/bench-laptop-1798174435406-41811f21/environment.json) ngày 25/12/2026 gồm Intel Core i5-12500H, 8,30 GB RAM theo Node, RTX 3050 Ti Laptop 4 GB (driver 546.30), Windows 11, Node 22.20.0, cắm sạc. Mã đo ở commit `4a3803c`, cây mã sạch.

`npm run measure -- --laptop` chạy 5 vòng, luân phiên AB/BA. Mỗi bên mở tiến trình mới, nạp model, làm nóng 2 lượt rồi đo 10 prompt. Tách hai engine vì khi [nạp đồng thời](results/trials/bench-laptop-1798172558345-54cf9107/summary.json), TTFT của A dao động 53,74–93,90 ms.

Client Node dùng một đồng hồ `performance.now()` cho cả hai bên, từ lúc gửi đến lúc nhận ID nội dung. Loại ID đặc biệt. Với N ≥ 2 và hai mốc khác nhau, tốc độ bằng (N − 1) chia số giây từ token đầu đến token cuối. Xem [phép tính tay cho một mẫu mỗi bên](README.md#4-đọc-kết-quả).

## Kết quả

[Phiên chính 11:53](results/bench-laptop-1798174435406-41811f21/summary.json) có 50 lượt hợp lệ mỗi bên. Bảng ghi trung vị [min–max] của 5 vòng. TTFT và tốc độ mỗi vòng lấy trung vị 10 prompt sau làm nóng. “Lượt đầu” là lượt làm nóng thứ nhất. Tính B − A và % so với A trước khi làm tròn.

| Chỉ số | A · API CUDA | B · WebGPU | B − A |
|---|---:|---:|---:|
| TTFT (ms) | 47,78 [47,46–48,45] | **89,09** [87,32–99,63] | +41,31 (+86,47%) |
| Tốc độ (token/s) | 60,06 [57,37–64,77] | **32,05** [31,54–39,41] | −28,01 (−46,64%) |
| Nạp model từ máy (s) | 4,88 [4,47–5,03] | 15,82 [14,46–16,32] | +10,95 |
| TTFT lượt đầu sau khi nạp (ms) | 87,07 [75,35–96,33] | 2.766,44 [1.870,37–2.898,21] | xem ghi chú |
| RSS tăng tối đa (MB) | 2.855,50 [2.601,98–3.082,65] | 3.050,47 [2.958,33–3.491,67] | +194,97 |
| Bộ nhớ GPU tăng (MB) | 2.518,68 [2.269,12–2.520,78] | 1.772,09 [1.771,04–1.772,09] | −746,59 |

WebGPU chờ thêm 41,31 ms và sinh ít hơn 28,01 token/s. Khoảng RSS chồng nhau nên chưa kết luận bên nào tốn RAM hơn. Riêng lượt làm nóng thứ hai, TTFT của B là 138,36 ms [128,28–160,48]. A đã chạy thử 2 token khi kiểm tra CUDA (cùng SHA-256 mất [1,25 s](results/laptop-comparison.json)), nên không so trực tiếp lượt đầu.

### Độ ổn định qua bốn phiên

[Bốn phiên](results/laptop-comparison.json) cùng máy và cấu hình, khác commit, mỗi phiên 50 cặp trùng ID đầu vào và đầu ra. Tách hai phiên thử do nạp đồng thời hoặc mã chưa commit. **B trả token đầu muộn hơn ở 200/200 cặp, sinh chậm hơn ở 155/200 cặp.** Bảng lấy trung vị [min–max] của bốn phiên, tính B − A trong từng phiên trước khi tổng hợp.

| Chỉ số | A · CUDA | B · WebGPU | B − A theo phiên |
|---|---:|---:|---:|
| TTFT (ms) | 65,62 [47,35–98,46] | 122,67 [89,09–201,95] | **+49,77 [+41,31 đến +118,49]** |
| Tốc độ (token/s) | 56,38 [26,69–64,70] | 31,42 [12,32–32,85] | **−29,93 [−40,37 đến +4,10]** |

**Chỉ 3/12 trung vị đo lại nằm trong khoảng phiên đầu** (4 chỉ số × 3 phiên). Lúc [12:04](results/bench-laptop-1798175058807-a199a7e3/summary.json), TTFT của A thấp hơn cận dưới 0,11 ms. Hai phiên tối đều lệch cả bốn chỉ số, tốc độ còn đảo chiều lúc [21:43](results/bench-laptop-1798209829124-e8d2f703/summary.json) (A 26,69, B 30,79 token/s). Các khoảng trên mô tả dữ liệu đã có, chưa được kiểm chứng bằng phiên mới.

Lúc [21:58](results/bench-laptop-1798210728410-70326e45/summary.json), B dao động giữa P0, P3 và P5 trong bốn vòng đầu (11,59–12,64 token/s), rồi giữ P0 ở 780 MHz trong vòng 5 (34,40 token/s). Ba phiên trước thiếu dữ liệu xung, nên chưa thể quy biến động cho xung GPU.

[Chrome trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) bỏ qua `powerPreference`, nên nhóm dùng `--force_high_performance_gpu`. [Mặc định trên Intel](results/bench-local-1798173918476-d5567473/summary.json), TTFT là 227,26 ms [214,78–303,24], tốc độ 16,08 token/s [8,40–16,73]. Phiên này chỉ nạp một lần cho 5 vòng, nên khác cả cách nạp lẫn GPU.

## Khuyến nghị

- **Chọn WebGPU** khi hỏi nhiều lượt và muốn tránh cài Python, CUDA. Chia 15,82 s nạp cho 10 hoặc 50 câu, [ước tính](results/laptop-comparison.json) riêng phần nạp là 1,58 hoặc 0,32 s/câu.
- **Ưu tiên CUDA** trên NVIDIA nếu cần token đầu nhanh hoặc chỉ hỏi một câu. Phiên chính, B nạp lâu hơn 10,95 s rồi chờ thêm 2,77 s cho token đầu.
- Cả hai chạy tại máy, không mất phí dịch vụ. WebGPU [chưa đạt Baseline](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API). Kiểm tra `device.adapterInfo` và chuẩn bị API dự phòng trước khi tải [786.157.120 byte](results/bench-laptop-1798174435406-41811f21/environment.json) trọng số từ localhost.

## Giới hạn

- Nhóm chỉ đo một laptop, một mô hình và 10 prompt ngắn. Thứ tự prompt cố định nên chưa tách được ảnh hưởng của vị trí và nội dung. Nhóm không khóa xung GPU và không đo cloud. Driver hoặc Chrome khác cũng có thể đổi kết quả.
- TTFT đo tại Node của B cao hơn thời gian ghi trong Chrome 1,81 ms theo trung vị 50 lượt. Chênh lệch này gồm cả gửi lệnh và nhận ID.
- Trace của A ghi nhận MatMulNBits trên CUDA, Gather và Concat trên CPU. B có lệnh compute WebGPU ở mọi lượt, chưa rõ phép nào chạy trên CPU. A dùng [CUDA Runtime 12.4.127](src/cloud/requirements-laptop.txt). Bảng của ONNX Runtime ghi 12.8 cho bản 1.23, nhưng [gói 1.23.2 tự báo](results/cuda-runtime.txt) được dựng với CUDA 12.2 và nạp đúng các DLL đã ghim (kiểm tra sau phiên đo).
- Mỗi vòng, A đo từ sau kiểm tra SHA-256 đến khi tạo xong phiên ONNX, B từ lúc bắt đầu nạp tokenizer đến khi thiết bị sẵn sàng. Cả hai loại thời gian mở tiến trình. RSS là [tổng WorkingSet64](src/benchmark/memory.mjs) lớn nhất trừ nền trước nạp, có thể đếm trùng bộ nhớ chung. Bộ nhớ GPU là số của toàn card cuối vòng trừ nền, có thể bỏ sót đỉnh ngắn.

## Nguồn

Đối chiếu ngày 25/12/2026. Phiên bản thực chạy lấy từ [log](results/laptop-comparison.json), ghim trong [Node](package-lock.json) và [Python](src/cloud/requirements.txt).

- A dùng [FastAPI](https://pypi.org/project/fastapi/0.121.1/), [SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) và [ONNX Runtime GPU 1.23.2](https://pypi.org/project/onnxruntime-gpu/1.23.2/) với [CUDA](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) và [I/O Binding](https://onnxruntime.ai/docs/api/python/api_summary.html).
- B dùng [Transformers.js 4.3.2](https://github.com/huggingface/transformers.js/releases/tag/4.3.2), [q4](https://huggingface.co/docs/transformers.js/en/guides/dtypes) và [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.0-dev.20260914-8d85527a0) với [WebGPU](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html). Cả hai dùng [trọng số Qwen](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx).
- Nhóm đọc thêm [hỗ trợ WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API), [chọn GPU trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips), [adapterInfo](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/adapterInfo), [lệnh compute](https://developer.mozilla.org/en-US/docs/Web/API/GPUComputePassEncoder/dispatchWorkgroups) và [transferSize](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/transferSize).
- Client dùng [Node 22.20.0](https://nodejs.org/en/blog/release/v22.20.0), [performance.now()](https://nodejs.org/api/perf_hooks.html#performancenow) và [Playwright](https://playwright.dev/docs/api/class-page#page-expose-function).
