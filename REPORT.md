https://github.com/NgBaoAnn/sem-webgpu

# B1 · Qwen2.5 trong trình duyệt bằng WebGPU so với API CUDA trên cùng laptop

## Câu hỏi và đối chứng

Trên cùng GPU của một laptop, khi chuyển Qwen2.5-0.5B-Instruct q4 từ API CUDA cục bộ sang WebGPU trong Chrome, thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) thay đổi bao nhiêu? Nhóm đo thêm thời gian nạp (s) và bộ nhớ (MB).

- **A, đối chứng.** FastAPI và ONNX Runtime 1.23.2 với CUDA, gửi từng ID token qua SSE tại 127.0.0.1.
- **B, thay đổi.** Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0 trong Chrome 159.0.8154.113, dùng WebGPU.
- **Giữ cố định.** Cùng laptop, GPU, nguồn điện và [10 prompt tiếng Việt và tiếng Anh](data/prompts.json). Hai bên khớp [revision và SHA-256 của 5 tệp](src/cloud/model.json), gồm trọng số, tokenizer và cấu hình chat. Mỗi lượt gửi một yêu cầu độc lập, chọn token xác suất cao nhất và dừng tại EOS hoặc sau 128 token mới.

**Biến so sánh là cách triển khai mô hình.** Cả hai đều dùng cùng một client Node để gửi prompt và nhận ID. Runtime, backend và đường truyền ID đi cùng từng phương án, nên không thể quy riêng chênh lệch cho WebGPU. ID đầu vào và ID nội dung đầu ra trùng khớp ở **50/50 cặp** trong phiên chính.

## Cách đo

[Môi trường](results/bench-laptop-1798174435406-41811f21/environment.json) ngày 25/12/2026 gồm Intel Core i5-12500H, 8,30 GB RAM theo Node, RTX 3050 Ti Laptop 4 GB (driver 546.30), Windows 11, Node 22.20.0, cắm sạc. Mã đo ở commit `4a3803c`, cây mã sạch.

Lệnh `npm run measure -- --laptop` chạy 5 vòng và đảo thứ tự A/B giữa các vòng. Mỗi vòng mở tiến trình mới cho từng bên, nạp model, làm nóng 2 lượt rồi đo 10 prompt. **Mỗi lúc chỉ có một engine trong bộ nhớ.** Trong [phiên thử đầu](results/trials/bench-laptop-1798172558345-54cf9107/summary.json), hai engine được nạp cùng lúc và TTFT của A dao động 53,74–93,90 ms giữa các vòng. Khi tách ra, khoảng này còn 47,46–48,45 ms.

Client Node dùng một đồng hồ `performance.now()` cho cả hai bên, từ lúc gửi đến lúc nhận ID nội dung. Loại ID đặc biệt, kể cả EOS. Với N ≥ 2 và hai mốc khác nhau, tốc độ bằng (N − 1) chia số giây từ token đầu đến token cuối. Ở vòng 1, p01 có 45 token nội dung trên cả hai bên.

- [A](results/bench-laptop-1798174435406-41811f21/raw/003-measure-1-A-p01.json) có TTFT = 12.058,89 − 12.010,55 = 48,34 ms. Tốc độ = 44 / 0,72857 = 60,39 token/s.
- [B](results/bench-laptop-1798174435406-41811f21/raw/015-measure-1-B-p01.json) có TTFT = 47.952,88 − 47.821,29 = 131,59 ms. Tốc độ = 44 / 1,15976 = 37,94 token/s.

## Kết quả

Mỗi ô A và B ghi trung vị [min–max] của 5 vòng. Với TTFT và tốc độ, mỗi vòng lấy trung vị của 10 prompt. Nhóm tính B − A và 100 × (B − A) / A trước khi làm tròn. [Đủ 50 lượt hợp lệ mỗi bên, không có lỗi](results/bench-laptop-1798174435406-41811f21/summary.json).

| Chỉ số | A · API CUDA | B · WebGPU | B − A |
|---|---:|---:|---:|
| TTFT (ms) | 47,78 [47,46–48,45] | **89,09** [87,32–99,63] | +41,31 (+86,47%) |
| Tốc độ (token/s) | 60,06 [57,37–64,77] | **32,05** [31,54–39,41] | −28,01 (−46,64%) |
| Nạp model từ máy (s) | 4,88 [4,47–5,03] | 15,82 [14,46–16,32] | +10,95 |
| RSS tăng tối đa (MB) | 2.855,50 [2.601,98–3.082,65] | 3.050,47 [2.958,33–3.491,67] | +194,97 |
| Bộ nhớ GPU tăng (MB) | 2.518,68 [2.269,12–2.520,78] | 1.772,09 [1.771,04–1.772,09] | −746,59 |

**Với WebGPU, người dùng chờ thêm 41,31 ms và nhận ít hơn 28,01 token mỗi giây.** Khoảng min–max của A và B tách biệt ở cả hai chỉ số. Khoảng RSS chồng nhau, nên chưa kết luận bên nào tốn RAM hơn. Cuối vòng, mức tăng bộ nhớ toàn card với B thấp hơn A 746,59 MB tính theo trung vị.

**Chờ đến token cuối.** Từ lúc gửi đến ID nội dung cuối cùng, A mất 823,50 ms [766,78–856,36], B mất 1.710,67 ms [1.326,95–1.794,13]. [Phép tính từ log](results/laptop-comparison.json) dùng `last_ms − sent_ms` của từng lượt rồi lấy trung vị như bảng trên. Đây là thời gian nhận nội dung, chưa tính nạp mô hình hay vẽ chữ lên màn hình.

[Biểu đồ theo prompt](results/bench-laptop-1798174435406-41811f21/chart.svg) cho thấy TTFT trung vị của B ở p01 và p02 là 184,01 và 150,13 ms, so với 77,35 ms ở p05. Thứ tự cố định nên chưa tách được ảnh hưởng của vị trí và nội dung. Bảng chính giữ đủ 10 prompt. [Tính riêng p03–p10](scripts/evidence.mjs) ở cả hai bên vẫn cho TTFT của B cao hơn (85,90 so với 48,11 ms) và tốc độ thấp hơn (33,22 so với 60,67 token/s).

**Đo lại từ bản clone mới.** Ở [phiên thứ hai trên cùng máy](results/bench-laptop-1798175058807-a199a7e3/summary.json), A đạt 47,35 ms và 64,70 token/s, B đạt 93,66 ms và 32,85 token/s. Cả 50 cặp vẫn trùng ID đầu ra. Ba trong bốn trung vị nằm trong khoảng ở bảng trên. TTFT của A thấp hơn cận dưới 0,11 ms. [Đối chiếu theo vòng và prompt](test/evidence.test.mjs) cho thấy B có TTFT cao hơn và tốc độ thấp hơn ở **50/50 cặp trong từng phiên**. Nhóm không gộp hai phiên.

**Chrome mặc định chọn Intel trên máy này.** [Chrome trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) bỏ qua `powerPreference`. Phép so sánh trên phải mở Chrome với `--force_high_performance_gpu`. [Phiên riêng với lựa chọn mặc định](results/bench-local-1798173918476-d5567473/summary.json) chạy trên Intel gen-12lp, đủ 50 lượt, cho TTFT **227,26 ms** [214,78–303,24] và **16,08 token/s** [8,40–16,73]. Hai vòng cuối giảm còn 8,40 và 8,99 token/s cả ở callback trong Chrome lẫn ở Node. Mức giảm đã xuất hiện trước khi Node nhận ID, chưa rõ nguyên nhân. Phiên Intel chỉ nạp một lần cho cả 5 vòng. Vì lịch nạp khác nhau, không thể quy toàn bộ chênh lệch cho GPU.

## Khuyến nghị

- **Nên dùng WebGPU** cho ứng dụng chạy nhiều lượt trong một phiên, cần xử lý tại máy mà không muốn yêu cầu người dùng cài Python và CUDA. Ví dụ, trợ lý đọc tài liệu có thể giữ mô hình cho nhiều câu hỏi liên tiếp. Cả hai phương án đều giữ prompt tại máy. Hỏi nhiều lần giúp chia đều thời gian nạp, nhưng tốc độ sinh của WebGPU vẫn thấp hơn trong phép thử này.
- **Ưu tiên API CUDA cục bộ** khi đã có môi trường NVIDIA và cần phản hồi nhanh. Nếu chỉ hỏi một câu sau khi mở ứng dụng, riêng khâu nạp của B đã lâu hơn A 10,95 s. Chrome ghi nhận [786.157.120 byte qua HTTP từ localhost](results/bench-laptop-1798174435406-41811f21/environment.json) mỗi lần nạp trọng số. Số này gồm cả phần dành cho header và không đo tải từ Internet.
- **Trước khi triển khai**, kiểm tra GPU mà thiết bị WebGPU thực sự dùng (`device.adapterInfo`). Nếu trình duyệt thiếu WebGPU hoặc máy ít RAM, cho phép chọn API cục bộ khi đã có CUDA hoặc báo rõ giới hạn trước khi tải trọng số.

## Giới hạn

- Nhóm chỉ đo một laptop, một mô hình và 10 prompt ngắn. GPU, driver, chế độ nguồn, nhiệt độ và phiên bản Chrome có thể đổi kết quả. Phép đo không đánh giá độ trễ mạng hay chi phí cloud.
- TTFT đo tại Node của B cao hơn thời gian ghi trong Chrome 1,81 ms theo trung vị 50 lượt. Chênh lệch gồm cả gửi lệnh và nhận callback. Ở [p08 vòng 2 của A](results/bench-laptop-1798174435406-41811f21/raw/046-measure-2-A-p08.json), hai ID giữa luồng đến cùng lúc. Mốc đầu và cuối vẫn riêng biệt. Tốc độ phản ánh lúc client nhận ID.
- Trace của A ghi nhận MatMulNBits trên CUDA, Gather và Concat trên CPU. B có lệnh compute WebGPU ở mọi lượt, chưa rõ phép nào chạy trên CPU. [Cấu hình cài đặt](src/cloud/requirements-laptop.txt) ghim gói CUDA Runtime 12.4.127. Bảng của ONNX Runtime ghi 12.8 cho bản dựng 1.23. Log xác nhận phép toán chạy trên CUDA, chưa xác nhận phiên bản DLL thực nạp.
- Mỗi vòng, A đo từ sau kiểm tra SHA-256 đến khi tạo xong phiên ONNX, B từ lúc bắt đầu nạp tokenizer đến khi thiết bị sẵn sàng. Cả hai loại thời gian mở tiến trình. [Bộ đo](src/benchmark/memory.mjs) lấy tổng WorkingSet64 của Python hoặc các tiến trình Chrome, nghỉ 250 ms giữa các mẫu. RSS là đỉnh quan sát trừ nền trước nạp, có thể đếm trùng bộ nhớ chung. Bộ nhớ GPU lấy số của toàn card cuối vòng trừ nền, có thể bỏ sót đỉnh ngắn.

## Nguồn

Đối chiếu ngày 25/12/2026. Phiên bản và thiết bị thực chạy lấy từ [log đối chiếu](results/laptop-comparison.json). Các gói được ghim trong [Node](package-lock.json) và [Python](src/cloud/requirements.txt).

- A dùng [FastAPI](https://pypi.org/project/fastapi/0.121.1/), [SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) và [ONNX Runtime GPU 1.23.2](https://pypi.org/project/onnxruntime-gpu/1.23.2/) với [CUDA](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) và [I/O Binding](https://onnxruntime.ai/docs/api/python/api_summary.html).
- B dùng [Transformers.js 4.3.2](https://github.com/huggingface/transformers.js/releases/tag/4.3.2), [q4](https://huggingface.co/docs/transformers.js/en/guides/dtypes) và [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.0-dev.20260914-8d85527a0) với [WebGPU](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html). Cả hai dùng [trọng số Qwen](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx).
- Nhóm kiểm tra [hỗ trợ WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API), [chọn GPU trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips), [adapterInfo](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/adapterInfo), [lệnh compute](https://developer.mozilla.org/en-US/docs/Web/API/GPUComputePassEncoder/dispatchWorkgroups) và [transferSize](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/transferSize).
- Client dùng [Node 22.20.0](https://nodejs.org/en/blog/release/v22.20.0), [performance.now()](https://nodejs.org/api/perf_hooks.html#performancenow) và [Playwright](https://playwright.dev/docs/api/class-page#page-expose-function).
