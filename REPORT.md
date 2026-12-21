https://github.com/NgBaoAnn/sem-webgpu

# B1 · Qwen2.5 trên WebGPU và qua API Modal

## Câu hỏi và đối chứng

Trên cùng laptop và tập prompt, chuyển Qwen2.5-0.5B-Instruct q4 từ API Modal sang WebGPU trong trình duyệt làm thay đổi thời gian chờ token đầu tiên (ms) và tốc độ sinh (token/s) bao nhiêu? Người dùng cần thêm bao nhiêu thời gian tải (s) và bộ nhớ (MB)?

**A** dùng FastAPI và ONNX Runtime trên Modal, dự kiến GPU T4. Máy chủ gửi từng ID token qua SSE. **B** dùng Transformers.js với WebGPU. Nhóm giữ cố định laptop, hệ điều hành, trình duyệt, 10 prompt, trọng số q4, tokenizer và chat template tại [cùng revision](src/cloud/model.json). Mỗi lượt gửi một yêu cầu độc lập. Mỗi bước chọn token có xác suất cao nhất, hệ số phạt lặp 1, dừng ở ID 151645 hoặc 151643 hoặc sau 128 token mới. Mỗi phía cần hai lượt làm nóng trước năm vòng đo, đảo thứ tự A/B giữa các vòng.

## WebGPU trên Apple M2

Sau khi model đã sẵn sàng, [50 lượt WebGPU](results/bench-local-1797877450073-e49e4ebd/summary.json) cho **TTFT trung vị 134,45 ms** và **34,65 token/s**. Chưa có phiên Modal được xác nhận ngân sách và endpoint, nên chưa thể tính chênh lệch A/B. Hai phép thử API qua localhost chỉ kiểm tra cách đo.

[Môi trường](results/bench-local-1797877450073-e49e4ebd/environment.json) ngày 22/12/2026 giờ Việt Nam gồm Apple M2, RAM 8 GiB, macOS 26.6, Chrome 159.0.8154.112, Node 22.19.0, Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0. Phiên chạy từ commit `91e7880` với cây mã đo sạch. Mỗi lượt có lệnh compute trên WebGPU. Chưa xác định được từng phép toán chạy trên CPU.

Nhóm tách hai lượt thử và hai lượt làm nóng, sau đó chạy tuần tự [10 prompt tiếng Việt và tiếng Anh](data/prompts.json) trong mỗi vòng. Mỗi ô vòng là trung vị của 10 prompt. Hai cột cuối tổng hợp 5 trung vị đó, trước khi làm tròn. Cả hai chỉ số đều đủ 50 mẫu. Phiên [bị ngắt trước đó](results/interrupted/bench-local-1797867259349-a5759f18) không tham gia thống kê.

| Chỉ số | Vòng 1 | Vòng 2 | Vòng 3 | Vòng 4 | Vòng 5 | Trung vị | Min–max |
|---|---:|---:|---:|---:|---:|---:|---:|
| TTFT (ms) | 138,31 | 133,22 | 132,16 | 134,45 | 147,35 | **134,45** | 132,16–147,35 |
| Tốc độ (token/s) | 34,95 | 34,65 | 34,78 | 33,82 | 31,75 | **34,65** | 31,75–34,95 |

[Biểu đồ từng prompt](results/bench-local-1797877450073-e49e4ebd/chart.svg) cho thấy khoảng theo vòng che bớt biến động của từng yêu cầu. Với p09, cả 5 câu trả lời đều có 22 token nhưng TTFT dao động từ 153,18 đến **456,80 ms**. [Lượt chờ lâu nhất](results/bench-local-1797877450073-e49e4ebd/raw/013-measure-1-B-p09.json) vẫn đạt 36,63 token/s sau token đầu. Chưa đủ bằng chứng xác định nguyên nhân, nên nhóm giữ nguyên mẫu.

## Đo và đối chiếu

Client Node dùng `performance.now()` từ lúc gửi tới khi nhận ID nội dung qua Playwright (B) hoặc SSE (A). B tính cả thời gian chuyển dữ liệu giữa Chrome và Node. A còn chịu ảnh hưởng của mạng, hàng đợi và cách gộp sự kiện. Nhiều ID trong một lần đọc SSE có chung mốc nhận. Tốc độ khi đó phản ánh thời điểm nhận ở client, không suy ra thời điểm GPU sinh từng ID. Bỏ qua metadata và ID đặc biệt. Với N ≥ 2 và hai mốc khác nhau, tốc độ bằng (N − 1) chia số giây từ ID đầu đến ID cuối.

- [WebGPU p01, vòng 1](results/bench-local-1797877450073-e49e4ebd/raw/005-measure-1-B-p01.json) có 45 token. TTFT = 20.981,3534 − 20.806,2162 ≈ 175,14 ms. Tốc độ = 44 / 1,234816 ≈ 35,63 token/s.
- [API thử trên Windows, RTX 3050 Ti](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/raw) dùng ONNX Runtime 1.23.2. Mẫu tiếng Việt có TTFT = 353,3762 − 133,3232 ≈ 220,05 ms. Với 97 token, tốc độ = 96 / 1,792364 ≈ 53,56 token/s. Mẫu tiếng Anh có TTFT 52,91 ms và chỉ một token nên không tính tốc độ.
- Với [hai prompt chung](src/cloud/probes.json), [API laptop](results/loopback-2026-12-21T14-27-59.116Z-ccc27de9/raw) và [Chrome](results/bench-local-1797877450073-e49e4ebd/raw) khớp cả 40 ID đầu vào mỗi prompt, cùng trả “Tokyo” và “1 2 3 4 5”. [Kiểm thử](test/cloud.test.mjs) đối chiếu cấu hình, ID và đầu ra của lần thử gốc. Phiên A/B phải kiểm tra lại trên Modal, tách từng lần đổi container và làm nóng lại trước khi đo.

## Chi phí và khuyến nghị

Một lần nạp từ localhost mất **11,29 s**, truyền 786.157.120 byte trọng số qua HTTP, chưa tính tải từ Hugging Face. [427 mẫu RSS](results/bench-local-1797877450073-e49e4ebd/memory.json) cho thấy Chrome tăng từ 663,06 MB lên đỉnh 1.904,66 MB khi nạp, tăng **1.241,60 MB**. Nhóm dùng CDP lấy PID và cộng RSS bằng `ps`, nghỉ 250 ms giữa các mẫu. RSS có thể đếm trùng bộ nhớ dùng chung, bỏ sót đỉnh ngắn và không đo riêng VRAM. Chưa đo lặp tải theo trạng thái cache.

Với 50 yêu cầu dùng chung một lần nạp, chi phí nạp phân bổ khoảng **0,23 s/yêu cầu** (11,29 / 50). Người dùng đầu tiên vẫn phải chờ toàn bộ thời gian nạp. Nên thử WebGPU cho phiên nhiều lượt trên máy đủ bộ nhớ, nhất là khi cần giữ prompt tại máy. Với tác vụ một lần, máy thiếu RAM hoặc trình duyệt không cấp GPU phần cứng, nên có lựa chọn API. Chưa thể khẳng định API nhanh hơn hoặc rẻ hơn.

[Dự toán Modal](docs/modal.md) cho 30 phút với một T4, hai lõi CPU và 8 GiB RAM là khoảng 0,35 USD trước credit và chi phí khác. Chưa phát sinh lượt gọi Modal trong phép đo này. Chỉ tính B − A và 100 × (B − A) / A khi có đủ hai phía cùng phiên, bỏ phần trăm nếu A bằng 0. Kết quả hiện tại giới hạn ở một máy, một lần nạp và tập prompt trên.

## Nguồn kỹ thuật

Đọc ngày 21/12/2026, đối chiếu bổ sung ngày 22/12/2026.

- Client · [Node 22.19.0](https://nodejs.org/en/blog/release/v22.19.0), [đồng hồ](https://nodejs.org/api/perf_hooks.html#performancenow), [Playwright](https://playwright.dev/docs/api/class-page#page-expose-function), [gói ONNX Runtime Web](https://www.npmjs.com/package/onnxruntime-web/v/1.31.0-dev.20260914-8d85527a0). Phiên bản trên máy lấy từ log và [khóa phụ thuộc](package-lock.json).
- Hugging Face · [trọng số ONNX](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx), [cấu hình sinh](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/blob/main/generation_config.json), [Transformers.js 4.3.2](https://github.com/huggingface/transformers.js/releases/tag/4.3.2) và [q4 trên WebGPU](https://huggingface.co/docs/transformers.js/en/guides/dtypes).
- Microsoft · [ONNX Runtime 1.23.2](https://pypi.org/project/onnxruntime-gpu/1.23.2/), [CUDA](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html), [I/O Binding](https://onnxruntime.ai/docs/api/python/api_summary.html) và [profiling](https://onnxruntime.ai/docs/performance/tune-performance/profiling-tools.html).
- Modal · [SDK 1.7.1](https://pypi.org/project/modal/1.7.1/), [streaming](https://modal.com/docs/guide/streaming-endpoints), [giá](https://modal.com/pricing), [thanh toán](https://modal.com/docs/guide/billing) và [ngân sách](https://modal.com/docs/guide/budgets).
