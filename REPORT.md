https://github.com/NgBaoAnn/sem-webgpu

# B1 · Qwen2.5 trong trình duyệt bằng WebGPU so với API CUDA trên cùng laptop

## Câu hỏi và đối chứng

Trên cùng một laptop và cùng GPU, khi chuyển Qwen2.5-0.5B-Instruct q4 từ API cục bộ dùng CUDA vào trình duyệt dùng WebGPU, thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) thay đổi bao nhiêu? Người dùng trả thêm bao nhiêu thời gian nạp (s) và bộ nhớ (MB)?

- **A, đối chứng.** FastAPI và ONNX Runtime 1.23.2 với CUDA, gửi từng ID token qua SSE tại 127.0.0.1.
- **B, thay đổi.** Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev trong Chrome 159, dùng WebGPU.
- **Giữ cố định.** Laptop, GPU, nguồn điện, [tệp trọng số q4, tokenizer và tham số sinh](src/cloud/model.json) có cùng SHA-256, [10 prompt tiếng Việt và tiếng Anh](data/prompts.json), một yêu cầu mỗi lần, chọn token xác suất cao nhất, tối đa 128 token mới.

Thứ thay đổi là nơi thực thi, gồm cả trình duyệt lẫn backend GPU đi kèm. Phép đo không tách riêng phần của từng lớp. ID đầu vào giống nhau, và **50/50 cặp câu trả lời có ID đầu ra trùng khớp**, nên hai bên sinh cùng số token.

## Cách đo

[Môi trường](results/bench-laptop-1798174435406-41811f21/environment.json) ngày 25/12/2026 gồm Intel Core i5-12500H, RAM 8 GB, RTX 3050 Ti Laptop 4 GB (driver 546.30), Windows 11, Node 22.20.0, cắm sạc. Mã đo ở commit `4a3803c`, cây mã sạch.

Lệnh `npm run measure -- --laptop` chạy 5 vòng và đảo thứ tự A/B giữa các vòng. Mỗi vòng mở tiến trình mới cho từng bên, nạp model, làm nóng 2 lượt rồi đo 10 prompt. **Mỗi lúc chỉ có một engine trong bộ nhớ.** Trong [phiên thử đầu](results/trials/bench-laptop-1798172558345-54cf9107/summary.json), hai engine được nạp cùng lúc và TTFT của A dao động 53,74–93,90 ms giữa các vòng. Khi tách ra, khoảng này còn 47,46–48,45 ms.

Client Node dùng một đồng hồ `performance.now()` cho cả hai bên, từ lúc gửi đến lúc nhận ID nội dung. Với N token, tốc độ bằng (N − 1) chia số giây từ token đầu đến token cuối. Tính tay với p01, vòng 1, 45 token:

- [A](results/bench-laptop-1798174435406-41811f21/raw/003-measure-1-A-p01.json): TTFT = 12.058,89 − 12.010,55 = 48,34 ms. Tốc độ = 44 / 0,72857 = 60,39 token/s.
- [B](results/bench-laptop-1798174435406-41811f21/raw/015-measure-1-B-p01.json): TTFT = 47.952,88 − 47.821,29 = 131,59 ms. Tốc độ = 44 / 1,15976 = 37,94 token/s.

## Kết quả

Số chính là trung vị của 5 vòng, trong ngoặc là min–max. Với TTFT và tốc độ, giá trị mỗi vòng là trung vị của 10 prompt. [Đủ 50 lượt hợp lệ mỗi bên, không có lỗi](results/bench-laptop-1798174435406-41811f21/summary.json).

| Chỉ số | A · API CUDA | B · WebGPU | B − A |
|---|---:|---:|---:|
| TTFT (ms) | 47,78 [47,46–48,45] | **89,09** [87,32–99,63] | +41,31 (+86,47%) |
| Tốc độ (token/s) | 60,06 [57,37–64,77] | **32,05** [31,54–39,41] | −28,01 (−46,64%) |
| Nạp model từ máy (s) | 4,88 [4,47–5,03] | 15,82 [14,46–16,32] | +10,95 |
| RSS tăng tối đa (MB) | 2.855,50 [2.601,98–3.082,65] | 3.050,47 [2.958,33–3.491,67] | +194,97 |
| Bộ nhớ GPU tăng (MB) | 2.518,68 [2.269,12–2.520,78] | 1.772,09 [1.771,04–1.772,09] | −746,59 |

WebGPU chậm hơn ở cả hai chỉ số, và khoảng min–max của hai bên không chồng nhau. Khoảng RSS có chồng nhau, nên chưa kết luận được bên nào tốn RAM hơn. WebGPU chiếm ít bộ nhớ GPU hơn. [Biểu đồ theo prompt](results/bench-laptop-1798174435406-41811f21/chart.svg) cho thấy B cần nhiều thời gian hơn ở hai prompt đầu mỗi vòng, dù đã làm nóng: trung vị p01 là 184,01 ms, còn p05 là 77,35 ms. Nhóm chưa xác định nguyên nhân và giữ nguyên các mẫu này.

**Đo lại từ bản clone mới** trên cùng máy, theo README, cho [phiên thứ hai](results/bench-laptop-1798175058807-a199a7e3/summary.json): A 47,35 ms và 64,70 token/s, B 93,66 ms và 32,85 token/s, vẫn 50/50 cặp trùng đầu ra. Ba trong bốn số nằm trong khoảng ở bảng trên. TTFT của A thấp hơn cận dưới 0,11 ms, nên khoảng 5 vòng của một phiên hơi hẹp hơn dao động thật giữa các phiên. Kết luận không đổi.

**Chrome không tự dùng GPU mạnh.** Trên laptop Windows có hai GPU, Chrome bỏ qua `powerPreference` và thường chọn GPU tích hợp ([Chrome](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips)). Phép so sánh trên phải mở Chrome với `--force_high_performance_gpu`. [Phiên riêng với lựa chọn mặc định](results/bench-local-1798173918476-d5567473/summary.json) chạy trên Intel gen-12lp, đủ 50 lượt, cho TTFT **227,26 ms** [214,78–303,24] và **16,08 token/s** [8,40–16,73]. Hai vòng cuối chỉ còn 8,40 và 8,99 token/s, chưa rõ nguyên nhân. Người dùng bình thường trên máy này sẽ gần với các số đó hơn.

## Khuyến nghị

- **Nên dùng WebGPU** khi không muốn người dùng cài Python và CUDA, khi prompt cần ở lại trên máy, và khi một phiên có nhiều lượt hỏi để bù thời gian nạp. Tốc độ 32,05 token/s vẫn hiển thị được theo luồng.
- **Không nên dùng** cho câu hỏi đơn lẻ, vì phải chờ thêm 15,82 s để nạp, chưa kể lần đầu tải 786.157.120 byte. Cũng nên tránh khi máy ít RAM, khi cần tốc độ cao nhất, hoặc khi phải chạy trên mọi trình duyệt. MDN xếp WebGPU vào nhóm [chưa đạt Baseline](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API). Nên có phương án dự phòng.
- **Trước khi triển khai**, đọc `adapter.info` để biết GPU thực tế và đo trên GPU tích hợp.

## Giới hạn

- Kết quả thuộc về một laptop, một model 0,5B và 10 prompt ngắn. GPU, driver, chế độ nguồn, nhiệt độ hoặc phiên bản Chrome khác có thể đổi kết quả. Nhóm không đo cloud, nên không kết luận về mạng hay chi phí thuê máy chủ.
- Hai bên dùng hai bản ONNX Runtime và hai kênh truyền khác nhau. TTFT của B gồm khoảng 1,81 ms (trung vị) chuyển từ Chrome sang Node, tính bằng hiệu giữa mốc Node và `local.metrics.ttft_ms` trong từng log.
- Một số phép toán của A như Gather và Concat chạy trên CPU, xem `probe_ops` trong log. B có lệnh WebGPU compute ở mọi lượt, nhưng nhóm chưa xác định được phép toán nào chạy trên CPU.
- Thư viện CUDA là bản 12.4 để hợp với driver 546.30, trong khi [tài liệu ONNX Runtime](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) ghi bản build 1.23 cần CUDA 12.8. Chương trình chạy đúng và đã xác nhận MatMulNBits trên CUDA, nhưng bản đúng khuyến nghị có thể cho tốc độ khác.
- RSS cộng theo tiến trình có thể đếm trùng vùng nhớ dùng chung. Bộ nhớ GPU là số của cả card, đọc cuối mỗi vòng, nên có thể bỏ sót đỉnh ngắn. Thời gian nạp không gồm mở tiến trình và kiểm tra SHA-256.
- [50 lượt trên Apple M2](results/bench-local-1797877450073-e49e4ebd/summary.json) là dữ liệu tham khảo từ máy khác, không dùng để tính chênh lệch.

## Nguồn

Các nguồn ghi (25/12) được đọc ngày 25/12/2026, các nguồn còn lại ngày 21–22/12/2026. Phiên bản thực tế lấy từ log và [khóa phụ thuộc](package-lock.json).

- WebGPU: [chọn GPU trong Chrome trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) (25/12), [trạng thái trên MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) (25/12), [`powerPreference` chỉ là gợi ý](https://developer.mozilla.org/en-US/docs/Web/API/GPU/requestAdapter) (25/12).
- ONNX Runtime: [yêu cầu CUDA](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) (25/12), [bản 1.23.2](https://pypi.org/project/onnxruntime-gpu/1.23.2/), [bản Web](https://www.npmjs.com/package/onnxruntime-web/v/1.31.0-dev.20260914-8d85527a0), [I/O Binding](https://onnxruntime.ai/docs/api/python/api_summary.html).
- Hugging Face: [trọng số](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx), [Transformers.js 4.3.2](https://github.com/huggingface/transformers.js/releases/tag/4.3.2), [q4 trên WebGPU](https://huggingface.co/docs/transformers.js/en/guides/dtypes).
- Client: [Node 22.20.0](https://nodejs.org/en/blog/release/v22.20.0) (25/12), [đồng hồ](https://nodejs.org/api/perf_hooks.html#performancenow), [Playwright](https://playwright.dev/docs/api/class-page#page-expose-function).
