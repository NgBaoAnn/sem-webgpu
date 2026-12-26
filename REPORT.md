https://github.com/NgBaoAnn/sem-webgpu

# B1 · Qwen2.5 trên WebGPU và API CUDA

## Câu hỏi và đối chứng

Trên cùng GPU của một laptop, khi chuyển Qwen2.5-0.5B-Instruct q4 từ API CUDA cục bộ sang WebGPU trong Chrome, thời gian chờ token đầu tiên (TTFT, ms) và tốc độ sinh (token/s) thay đổi bao nhiêu? Nhóm đo thêm thời gian nạp (s) và bộ nhớ (MB).

- **A, đối chứng.** FastAPI và ONNX Runtime 1.23.2 với CUDA, gửi từng ID token qua SSE tại 127.0.0.1.
- **B, thay đổi.** Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0 trong Chrome 159.0.8154.113, dùng WebGPU.
- **Giữ cố định.** Cùng laptop, GPU, nguồn điện và [10 prompt tiếng Việt và tiếng Anh](data/prompts.json). Hai bên khớp [revision và SHA-256 của 5 tệp](src/cloud/model.json), gồm trọng số, tokenizer và cấu hình chat. Mỗi lượt gửi một yêu cầu độc lập, chọn token xác suất cao nhất và dừng tại EOS hoặc sau 128 token mới.

Hai cách triển khai khác cả runtime và kênh truyền ID nên không thể quy riêng chênh lệch cho WebGPU.

## Cách đo

[Môi trường](results/bench-laptop-1798284097237-de031690/environment.json) ngày 26/12/2026 gồm Intel Core i5-12500H, 8,30 GB RAM theo Node, RTX 3050 Ti Laptop 4 GB (driver 546.30), Windows 11, Node 22.20.0, cắm sạc. Mã đo ở commit `dacbde6`, cây mã sạch.

`npm run measure -- --laptop` chạy 5 vòng, luân phiên AB/BA. Mỗi bên mở tiến trình mới, nạp model, làm nóng 2 lượt rồi đo 10 prompt. Bộ đo giữ hai điều kiện mà nhóm từng làm sai. **Mỗi lúc chỉ một engine được nạp**, vì khi [nạp đồng thời](results/trials/bench-laptop-1798172558345-54cf9107/summary.json), TTFT của A dao động 53,74–93,90 ms. **Chrome luôn ở trước các cửa sổ khác**, giống lúc người dùng chờ câu trả lời.

Client Node dùng một đồng hồ `performance.now()` cho cả hai bên, từ lúc gửi đến lúc nhận ID nội dung. Loại ID đặc biệt. Với N ≥ 2 và hai mốc khác nhau, tốc độ bằng (N − 1) chia số giây từ token đầu đến token cuối. Xem [phép tính tay cho một mẫu mỗi bên](README.md#4-đọc-kết-quả).

## Kết quả

Nhóm chạy hai phiên liên tiếp, mỗi phiên 50 lượt hợp lệ mỗi bên và 50/50 cặp trùng ID đầu ra. Bảng ghi trung vị [min–max] của 5 vòng. TTFT và tốc độ mỗi vòng lấy trung vị 10 prompt sau làm nóng. Bốn hàng cuối thuộc phiên 18:21. Tính B − A và % so với A trước khi làm tròn.

| Chỉ số | A · API CUDA | B · WebGPU | B − A |
|---|---:|---:|---:|
| TTFT (ms), [phiên 18:21](results/bench-laptop-1798284097237-de031690/summary.json) | 48,07 [47,84–51,17] | **90,89** [86,48–100,52] | +42,82 (+89,08%) |
| TTFT (ms), [phiên 18:27](results/bench-laptop-1798284477803-1cc46d1d/summary.json) | 48,50 [48,35–50,37] | **93,40** [88,08–101,71] | +44,89 (+92,55%) |
| Tốc độ (token/s), 18:21 | 62,73 [55,26–64,59] | **37,28** [35,82–40,53] | −25,46 (−40,58%) |
| Tốc độ (token/s), 18:27 | 62,11 [59,83–62,61] | **37,40** [35,05–38,46] | −24,71 (−39,79%) |
| Nạp model từ máy (s) | 4,94 [4,19–6,75] | 17,59 [12,83–23,06] | +12,65 |
| TTFT lượt đầu sau khi nạp (ms) | 107,66 [91,76–154,86] | 1.884,12 [910,61–2.797,03] | xem ghi chú |
| RSS tăng tối đa (MB) | 2.463,28 [1.980,16–3.023,93] | 2.822,97 [2.169,82–2.907,48] | +359,69 |
| Bộ nhớ GPU tăng (MB) | 2.283,80 [2.256,54–2.518,68] | 1.772,09 [1.762,66–1.774,19] | −511,71 |

**WebGPU chờ token đầu lâu hơn và sinh chậm hơn ở [100/100 cặp](results/laptop-comparison.json).** Cả 4 trung vị của phiên 18:27 nằm trong khoảng của phiên 18:21. Xét ngược lại là 2/4, lệch nhiều nhất 0,29 ms và 0,13 token/s. Card chạy gần cùng xung ở hai bên, 1.950 và 1.942 MHz ở phiên đầu, 1.927 và 1.920 MHz ở phiên sau. Ở phiên 18:21, Chrome không còn ở trước khi xong 4/50 lượt vì người đo dùng máy, nhóm vẫn giữ các lượt này. Khoảng RSS chồng nhau nên chưa kết luận bên nào tốn RAM hơn. A đã chạy thử 2 token khi kiểm tra CUDA (cùng SHA-256 mất [1,30 s](results/laptop-comparison.json)), nên không so trực tiếp lượt đầu.

### Chrome nằm sau cửa sổ khác thì WebGPU chậm khoảng ba lần

[Phép thử riêng](results/window-focus-1798283543169.json) giữ nguyên trang, model và prompt, chỉ đổi thứ tự cửa sổ qua lại ba lần, 9 lượt mỗi trạng thái.

| Cửa sổ Chrome | TTFT (ms) | Tốc độ (token/s) | Xung GPU (MHz) |
|---|---:|---:|---:|
| Ở trước | 82,60 [69,90–269,00] | 36,79 [33,26–41,63] | 1.972 |
| Nằm sau | 182,40 [161,60–295,80] | **12,33** [11,25–12,54] | 705 |

[Năm phiên trước đó](results/laptop-comparison.json) chưa giữ hay ghi thứ tự cửa sổ, và tốc độ của B dao động 12,32–32,85 token/s. Nhóm giữ log nhưng không dùng làm số chính. TTFT của B vẫn cao hơn ở 250/250 cặp, còn tốc độ thấp hơn ở 205/250 cặp. Riêng [phiên 21:43](results/bench-laptop-1798209829124-e8d2f703/summary.json), CUDA tụt còn 26,69 token/s và thấp hơn B. A không chạy trong Chrome nên cửa sổ không giải thích được, nhóm chưa rõ nguyên nhân.

[Chrome trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) bỏ qua `powerPreference`, nên nhóm dùng `--force_high_performance_gpu`. [Mặc định trên Intel](results/bench-local-1798284919112-eccb2347/summary.json), TTFT là 216,43 ms [213,70–234,42], tốc độ 17,50 token/s [16,30–18,24]. Phiên này chỉ nạp một lần cho 5 vòng, nên khác cả cách nạp lẫn GPU.

## Khuyến nghị

- **Chọn WebGPU** khi hỏi nhiều lượt và muốn tránh cài Python, CUDA. Chia 17,59 s nạp cho 10 hoặc 50 câu, [ước tính](results/laptop-comparison.json) riêng phần nạp là 1,76 hoặc 0,35 s/câu. Nhắc người dùng giữ trang ở trước trong lúc sinh.
- **Không nên chọn WebGPU** nếu máy có NVIDIA và cần phản hồi nhanh, chỉ hỏi một câu, hoặc người dùng hay chuyển sang cửa sổ khác trong lúc chờ. Ở phiên 18:21, B nạp lâu hơn 12,65 s rồi chờ thêm 1,88 s cho token đầu. Khi đó ưu tiên CUDA.
- Cả hai chạy tại máy, không mất phí dịch vụ. WebGPU [chưa đạt Baseline](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API). Kiểm tra `device.adapterInfo` và chuẩn bị API dự phòng trước khi tải [786.157.120 byte](results/bench-laptop-1798284097237-de031690/environment.json) trọng số từ localhost.

## Giới hạn

- Nhóm chỉ đo một laptop, một mô hình và 10 prompt ngắn. Thứ tự prompt cố định nên chưa tách được ảnh hưởng của vị trí và nội dung. Nhóm ghi nhưng không khóa xung GPU, và không đo cloud. Driver hoặc Chrome khác cũng có thể đổi kết quả.
- TTFT đo tại Node của B cao hơn thời gian ghi trong Chrome 2,04 ms theo trung vị 50 lượt. Chênh lệch này gồm cả gửi lệnh và nhận ID.
- Trace của A ghi nhận MatMulNBits trên CUDA, Gather và Concat trên CPU. B có lệnh compute WebGPU ở mọi lượt, chưa rõ phép nào chạy trên CPU. A dùng [CUDA Runtime 12.4.127](src/cloud/requirements-laptop.txt). Bảng của ONNX Runtime ghi 12.8 cho bản 1.23, nhưng [gói 1.23.2 tự báo](results/cuda-runtime.txt) được dựng với CUDA 12.2 và nạp đúng các DLL đã ghim (kiểm tra ngày 25/12, cùng môi trường).
- Mỗi vòng, A đo từ sau kiểm tra SHA-256 đến khi tạo xong phiên ONNX, B từ lúc bắt đầu nạp tokenizer đến khi thiết bị sẵn sàng. Cả hai loại thời gian mở tiến trình. RSS là [tổng WorkingSet64](src/benchmark/memory.mjs) lớn nhất trừ nền trước nạp, có thể đếm trùng bộ nhớ chung. Bộ nhớ GPU là số của toàn card cuối vòng trừ nền, có thể bỏ sót đỉnh ngắn.

## Nguồn

Đọc và đối chiếu ngày 25/12/2026. Phiên bản thực chạy lấy từ [log](results/laptop-comparison.json), ghim trong [Node](package-lock.json) và [Python](src/cloud/requirements.txt).

- A dùng [FastAPI](https://pypi.org/project/fastapi/0.121.1/), [SSE](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events) và [ONNX Runtime GPU 1.23.2](https://pypi.org/project/onnxruntime-gpu/1.23.2/) với [CUDA](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html) và [I/O Binding](https://onnxruntime.ai/docs/api/python/api_summary.html).
- B dùng [Transformers.js 4.3.2](https://github.com/huggingface/transformers.js/releases/tag/4.3.2), [q4](https://huggingface.co/docs/transformers.js/en/guides/dtypes) và [ONNX Runtime Web](https://registry.npmjs.org/onnxruntime-web/1.31.0-dev.20260914-8d85527a0) với [WebGPU](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html). Cả hai dùng [trọng số Qwen](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx).
- Nhóm đọc thêm [hỗ trợ WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API), [chọn GPU trên Windows](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips), [adapterInfo](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/adapterInfo), [lệnh compute](https://developer.mozilla.org/en-US/docs/Web/API/GPUComputePassEncoder/dispatchWorkgroups) và [transferSize](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceResourceTiming/transferSize).
- Client dùng [Node 22.20.0](https://nodejs.org/en/blog/release/v22.20.0), [performance.now()](https://nodejs.org/api/perf_hooks.html#performancenow) và [Playwright](https://playwright.dev/docs/api/class-page#page-expose-function).
