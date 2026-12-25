https://github.com/NgBaoAnn/sem-webgpu

# B1 · Qwen2.5 trong trình duyệt bằng WebGPU so với API CUDA trên cùng laptop

## Câu hỏi và đối chứng

Trên cùng GPU của một laptop, khi chuyển Qwen2.5-0.5B-Instruct q4 từ API CUDA cục bộ sang WebGPU trong Chrome, thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) thay đổi bao nhiêu? Nhóm đo thêm thời gian nạp (s) và bộ nhớ (MB).

- **A, đối chứng.** FastAPI và ONNX Runtime 1.23.2 với CUDA, gửi từng ID token qua SSE tại 127.0.0.1.
- **B, thay đổi.** Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0 trong Chrome 159.0.8154.113, dùng WebGPU.
- **Giữ cố định.** Cùng laptop, GPU, nguồn điện và [10 prompt tiếng Việt và tiếng Anh](data/prompts.json). Hai bên khớp [revision và SHA-256 của 5 tệp](src/cloud/model.json), gồm trọng số, tokenizer và cấu hình chat. Mỗi lượt gửi một yêu cầu độc lập, chọn token xác suất cao nhất và dừng tại EOS hoặc sau 128 token mới.

**Biến so sánh là cách triển khai mô hình.** Runtime và đường truyền ID đi cùng từng phương án, nên không thể quy riêng chênh lệch cho WebGPU. ID đầu vào và ID nội dung đầu ra trùng khớp ở **50/50 cặp** trong phiên chính.

## Cách đo

[Môi trường](results/bench-laptop-1798174435406-41811f21/environment.json) ngày 25/12/2026 gồm Intel Core i5-12500H, 8,30 GB RAM theo Node, RTX 3050 Ti Laptop 4 GB (driver 546.30), Windows 11, Node 22.20.0, cắm sạc. Mã đo ở commit `4a3803c`, cây mã sạch.

Lệnh `npm run measure -- --laptop` chạy 5 vòng và đảo thứ tự A/B giữa các vòng. Mỗi vòng mở tiến trình mới cho từng bên, nạp model, làm nóng 2 lượt rồi đo 10 prompt. **Mỗi lúc chỉ có một engine trong bộ nhớ.** Trong [phiên thử đầu](results/trials/bench-laptop-1798172558345-54cf9107/summary.json), hai engine được nạp cùng lúc và TTFT của A dao động 53,74–93,90 ms giữa các vòng. Khi tách ra, khoảng này còn 47,46–48,45 ms.

Client Node dùng một đồng hồ `performance.now()` cho cả hai bên, từ lúc gửi đến lúc nhận ID nội dung. Loại ID đặc biệt. Với N ≥ 2 và hai mốc khác nhau, tốc độ bằng (N − 1) chia số giây từ token đầu đến token cuối. Xem [phép tính tay cho một mẫu mỗi bên](README.md#4-đọc-kết-quả).

## Kết quả

Mỗi ô A và B ghi trung vị [min–max] của 5 vòng. Với TTFT và tốc độ, mỗi vòng lấy trung vị của 10 prompt sau khi làm nóng. Hàng “lượt đầu” là lượt làm nóng thứ nhất của mỗi vòng, tách khỏi số chính. Nhóm tính B − A và 100 × (B − A) / A trước khi làm tròn. [Đủ 50 lượt hợp lệ mỗi bên, không có lỗi](results/bench-laptop-1798174435406-41811f21/summary.json), xem thêm [biểu đồ theo prompt](results/bench-laptop-1798174435406-41811f21/chart.svg).

| Chỉ số | A · API CUDA | B · WebGPU | B − A |
|---|---:|---:|---:|
| TTFT (ms) | 47,78 [47,46–48,45] | **89,09** [87,32–99,63] | +41,31 (+86,47%) |
| Tốc độ (token/s) | 60,06 [57,37–64,77] | **32,05** [31,54–39,41] | −28,01 (−46,64%) |
| Nạp model từ máy (s) | 4,88 [4,47–5,03] | 15,82 [14,46–16,32] | +10,95 |
| TTFT lượt đầu sau khi nạp (ms) | 87,07 [75,35–96,33] | 2.766,44 [1.870,37–2.898,21] | xem ghi chú |
| RSS tăng tối đa (MB) | 2.855,50 [2.601,98–3.082,65] | 3.050,47 [2.958,33–3.491,67] | +194,97 |
| Bộ nhớ GPU tăng (MB) | 2.518,68 [2.269,12–2.520,78] | 1.772,09 [1.771,04–1.772,09] | −746,59 |

**Trong phiên chính, WebGPU chờ thêm 41,31 ms và sinh ít hơn 28,01 token mỗi giây.** Khoảng min–max của A và B tách biệt ở cả hai chỉ số. Khoảng RSS chồng nhau, nên chưa kết luận bên nào tốn RAM hơn.

**Lượt hỏi đầu tiên trên WebGPU chậm hẳn.** Ngay sau khi nạp, B cần 2.766,44 ms để trả token đầu tiên. Từ lượt thứ hai, B còn 128–160 ms. A cần 87,07 ms, nhưng đã chạy thử 2 token lúc khởi động để kiểm tra CUDA, nên hai số này không so trực tiếp. Khâu kiểm tra đó và SHA-256 mất [1,25 s](results/laptop-comparison.json). Cộng cả vào, A vẫn nhanh hơn B.

**Đo lại nhiều lần.** Nhóm chạy thêm ba phiên cùng ngày, cùng máy, và giữ mọi phiên hoàn tất. [Mỗi phiên có 50 cặp](results/laptop-comparison.json) cùng vòng và prompt, ID đầu ra đều trùng.

| Phiên | TTFT A / B (ms) | Tốc độ A / B (token/s) | Cặp B chờ lâu hơn | Cặp B sinh chậm hơn |
|---|---:|---:|---:|---:|
| 11:53, phiên chính | 47,78 / 89,09 | 60,06 / 32,05 | 50/50 | 50/50 |
| 12:04, [clone mới](results/bench-laptop-1798175058807-a199a7e3/summary.json) | 47,35 / 93,66 | 64,70 / 32,85 | 50/50 | 50/50 |
| 21:43, [clone mới](results/bench-laptop-1798209829124-e8d2f703/summary.json) | 98,46 / 151,69 | 26,69 / 30,79 | 50/50 | **5/50** |
| 21:58, [có ghi xung GPU](results/bench-laptop-1798210728410-70326e45/summary.json) | 83,46 / 201,95 | 52,69 / 12,32 | 50/50 | 50/50 |

**WebGPU chờ token đầu lâu hơn ở 200/200 cặp. Tốc độ sinh thì không nhất quán**, phiên 21:43 còn đảo chiều. Phiên 21:58 cho thấy driver tự đổi mức hoạt động của card: A giữ mức P0, 780 MHz. B ở bốn vòng đầu chuyển giữa P0, P3 và P5, chỉ đạt 11,59–12,64 token/s, còn vòng 5 giữ P0 thì đạt 34,40 token/s. Ba phiên trước không ghi xung GPU, nên nhóm chưa chứng minh được đây là nguyên nhân của mọi chênh lệch.

**Chrome mặc định chọn Intel trên máy này.** [Chrome trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) bỏ qua `powerPreference`. Phép so sánh trên phải mở Chrome với `--force_high_performance_gpu`. [Phiên riêng với lựa chọn mặc định](results/bench-local-1798173918476-d5567473/summary.json) chạy trên Intel gen-12lp, đủ 50 lượt, cho TTFT **227,26 ms** [214,78–303,24] và **16,08 token/s** [8,40–16,73]. Hai vòng cuối giảm còn 8,40 và 8,99 token/s, chưa rõ nguyên nhân. Phiên Intel chỉ nạp một lần cho cả 5 vòng, nên không thể quy toàn bộ chênh lệch cho GPU.

## Khuyến nghị

- **Nên dùng WebGPU** cho ứng dụng hỏi nhiều lượt trong một phiên mà không muốn người dùng cài Python và CUDA. Cả hai bên đều giữ prompt tại máy.
- **Không nên dùng WebGPU** khi cần token đầu tiên nhanh nhất và máy đã có NVIDIA, lúc đó API CUDA tốt hơn ở mọi phiên. Cũng không nên dùng nếu người dùng chỉ hỏi một câu, vì B nạp lâu hơn A 10,95 s và lượt đầu còn chờ 2,77 s. Nếu phải chạy trên mọi trình duyệt, MDN ghi WebGPU [chưa đạt Baseline](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API).
- **Chi phí khác.** Không bên nào tốn phí dịch vụ. A cần GPU NVIDIA, Python và gói CUDA. Mỗi lần nạp, Chrome nhận [786.157.120 byte](results/bench-laptop-1798174435406-41811f21/environment.json) trọng số từ localhost.
- **Trước khi triển khai**, đọc `device.adapterInfo` để biết GPU thực dùng. Nếu thiếu WebGPU hoặc RAM, chuyển sang API hoặc báo rõ trước khi tải trọng số.

## Giới hạn

- Nhóm chỉ đo một laptop, một mô hình và 10 prompt ngắn. Min–max trong bảng chính chỉ mô tả một phiên. Giữa các phiên, kết quả dao động rộng hơn nhiều. Nhóm không khóa xung GPU và không đo cloud. Driver hoặc Chrome khác cũng có thể đổi kết quả.
- TTFT đo tại Node của B cao hơn thời gian ghi trong Chrome 1,81 ms theo trung vị 50 lượt. Chênh lệch này gồm cả gửi lệnh và nhận ID.
- Trace của A ghi nhận MatMulNBits trên CUDA, Gather và Concat trên CPU. B có lệnh compute WebGPU ở mọi lượt, chưa rõ phép nào chạy trên CPU. A dùng [CUDA Runtime 12.4.127](src/cloud/requirements-laptop.txt). Bảng của ONNX Runtime ghi 12.8 cho bản 1.23, nhưng [gói 1.23.2 tự báo](results/cuda-runtime.txt) được dựng với CUDA 12.2 và nạp đúng các DLL đã ghim (kiểm tra sau phiên đo).
- Mỗi vòng, A đo từ sau kiểm tra SHA-256 đến khi tạo xong phiên ONNX, B từ lúc bắt đầu nạp tokenizer đến khi thiết bị sẵn sàng. Cả hai loại thời gian mở tiến trình. RSS là [tổng WorkingSet64](src/benchmark/memory.mjs) lớn nhất trừ nền trước nạp, có thể đếm trùng bộ nhớ chung. Bộ nhớ GPU là số của toàn card cuối vòng trừ nền, có thể bỏ sót đỉnh ngắn.

## Nguồn

Đối chiếu ngày 25/12/2026. Phiên bản thực chạy lấy từ [log](results/laptop-comparison.json), ghim trong [Node](package-lock.json) và [Python](src/cloud/requirements.txt).

- A dùng [FastAPI](https://pypi.org/project/fastapi/0.121.1/), [SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) và [ONNX Runtime GPU 1.23.2](https://pypi.org/project/onnxruntime-gpu/1.23.2/) với [CUDA](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) và [I/O Binding](https://onnxruntime.ai/docs/api/python/api_summary.html).
- B dùng [Transformers.js 4.3.2](https://github.com/huggingface/transformers.js/releases/tag/4.3.2), [q4](https://huggingface.co/docs/transformers.js/en/guides/dtypes) và [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.0-dev.20260914-8d85527a0) với [WebGPU](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html). Cả hai dùng [trọng số Qwen](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx).
- Nhóm đọc thêm [hỗ trợ WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API), [chọn GPU trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips), [adapterInfo](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/adapterInfo), [lệnh compute](https://developer.mozilla.org/en-US/docs/Web/API/GPUComputePassEncoder/dispatchWorkgroups) và [transferSize](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/transferSize).
- Client dùng [Node 22.20.0](https://nodejs.org/en/blog/release/v22.20.0), [performance.now()](https://nodejs.org/api/perf_hooks.html#performancenow) và [Playwright](https://playwright.dev/docs/api/class-page#page-expose-function).
