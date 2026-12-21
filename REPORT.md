https://github.com/NgBaoAnn/sem-webgpu

# B1 · Qwen2.5 trên WebGPU và qua API Modal

## Câu hỏi và đối chứng

Trên cùng laptop và tập prompt, chuyển Qwen2.5-0.5B-Instruct q4 từ API Modal sang WebGPU trong trình duyệt làm thay đổi thời gian chờ token đầu tiên (ms) và tốc độ sinh (token/s) bao nhiêu? Người dùng cần thêm bao nhiêu thời gian tải (s) và bộ nhớ (MB)?

**A** dùng FastAPI và ONNX Runtime trên Modal, dự kiến GPU T4. Máy chủ gửi từng ID token qua SSE. **B** dùng Transformers.js với WebGPU. Nhóm giữ cố định laptop, hệ điều hành, trình duyệt, 10 prompt, trọng số q4, tokenizer và chat template tại [cùng revision](src/cloud/model.json). Mỗi lượt gửi một yêu cầu độc lập. Mỗi bước chọn token có xác suất cao nhất, hệ số phạt lặp 1, dừng ở ID 151645 hoặc 151643 hoặc sau 128 token mới. Mỗi phía cần hai lượt làm nóng trước năm vòng đo, đảo thứ tự A/B giữa các vòng.

## Môi trường và cách đo

[Phiên thử local](results/local-probe-1797862499445/environment.json) dùng Apple M2, RAM 8 GiB, macOS 26.2, Chrome 159.0.8154.110, Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0. Các phiên bản lấy từ môi trường chạy. Hai phía cần khớp [revision, SHA-256 và tham số sinh](src/local/config.js). Dùng một tin nhắn user mỗi lượt, áp dụng chat template của tokenizer, không thêm token đặc biệt lần thứ hai, giải mã greedy và dừng khi gặp EOS hoặc đủ 128 token mới.

Đồng hồ client bắt đầu trước khi áp dụng chat template. TTFT lấy từ callback ID đầu tiên có nội dung. Tốc độ sinh bằng số token nội dung trừ một chia cho số giây giữa token đầu và cuối. Sự kiện EOS vẫn được lưu riêng. Script đếm lệnh compute WebGPU trong lúc sinh để xác nhận có sử dụng GPU. Cách đếm này chưa xác định được từng phép toán chạy trên CPU.

### Kiểm tra trước thí nghiệm

Sau hai lượt làm nóng, hai prompt thử đã trả kết quả. Trong [lượt thử thứ hai](results/local-probe-1797862499445/raw/trial-2.json), 9 token nội dung đến từ 148,0 ms đến 415,3 ms. Tính lại bằng tay được 8 / 0,2673 ≈ 29,93 token/s. Đây là mẫu kiểm tra công thức. Chưa đủ dữ liệu để so sánh với Modal hoặc đưa ra khuyến nghị.

Phiên thử nạp model qua HTTP từ localhost trong 33,19 s, không tính bước tải trọng số từ Hugging Face. Tổng RSS của các tiến trình Chrome trong phiên riêng tăng từ 646,63 MB lên mức đỉnh quan sát 1.310,79 MB, chênh 664,16 MB. [Mẫu bộ nhớ](results/local-probe-1797862499445/raw/memory.json) lấy bằng CDP và ps với khoảng nghỉ 250 ms. RSS có thể đếm trùng bộ nhớ dùng chung và bỏ sót các đỉnh ngắn. Chưa đo được VRAM riêng. Phiên thử chạy trên cây mã đang phát triển, chưa phải kết quả chính thức.

## Kiểm tra API qua 127.0.0.1

Hai [log thử](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/raw) dùng FastAPI qua 127.0.0.1 trên Windows, Node 22.20.0, Python 3.12.14, ONNX Runtime 1.23.2 và RTX 3050 Ti Laptop, driver 546.30. Engine đã nạp trước khi gửi cả hai yêu cầu. Trace thăm dò ghi nhận 336 lần MatMulNBits trên CUDA. CPU cũng chạy Gather, Unsqueeze, Concat, Add, Equal và Where. Transformers.js 4.3.2 và Python cho cùng 44 ID đầu vào tiếng Việt và 42 ID tiếng Anh. Hai mẫu này dùng để kiểm tra tokenizer và cách đo SSE.

Đồng hồ phía client ghi lúc gửi và lúc nhận đủ từng sự kiện. Bỏ qua metadata và EOS. Trong [mẫu tiếng Việt](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/raw/check-vi.json), TTFT = 353,3762 − 133,3232 = **220,05 ms**. Với 97 token, tốc độ = 96 × 1.000 / (2.145,7399 − 353,3762) = **53,56 token/s**. [Mẫu tiếng Anh](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/raw/check-en.json) có TTFT **52,91 ms** và chỉ một token nên thiếu khoảng thời gian để tính tốc độ. Hai mẫu này chỉ minh họa cách tính.

## Đối chiếu hai prompt chung

Ở [lần thử API thứ hai](results/loopback-2026-12-21T14-27-59.116Z-ccc27de9/raw), mỗi prompt có 40 ID đầu vào giống hệt [log Chrome](results/local-probe-1797862499445/raw). Hai bên cùng sinh 2 token nội dung cho “Tokyo” và 9 cho “1 2 3 4 5”, đã loại EOS. Log ghi 786.157.120 byte truyền qua HTTP khi nạp trọng số từ localhost. Chrome giữ model trong bộ nhớ cho các lượt sau. Hai phép thử trên hai laptop chỉ xác nhận dữ liệu và cách đếm, chưa đo lợi ích của WebGPU so với Modal.

## Chi phí và giới hạn

Chưa gọi Modal hoặc dùng credit. [Dự toán](docs/modal.md) cho 30 phút tài nguyên T4, hai lõi CPU và 8 GiB RAM là khoảng 0,35 USD trước credit và các chi phí khác. Cần đối chiếu usage và tiền thực trả sau phiên đo. Độ trễ mạng, hàng đợi, thao tác kiểm tra hạn mức và gộp sự kiện có thể làm thay đổi thời điểm nhận token. Các runtime có thể khác nhau về độ chính xác số và cách phân bổ phép toán. Chỉ nên kết luận về trải nghiệm đầu cuối trên cấu hình đã đo. Chưa có dữ liệu A/B để kết luận phương án nào nhanh hơn.

## Nguồn kỹ thuật đã đọc ngày 21/12/2026

- Hugging Face · [trọng số ONNX](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx), [cấu hình sinh](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/blob/main/generation_config.json), [Transformers.js 4.3.2](https://github.com/huggingface/transformers.js/releases/tag/4.3.2) và [q4 trên WebGPU](https://huggingface.co/docs/transformers.js/en/guides/dtypes).
- Microsoft · [ONNX Runtime 1.23.2](https://pypi.org/project/onnxruntime-gpu/1.23.2/), [CUDA](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html), [I/O Binding](https://onnxruntime.ai/docs/api/python/api_summary.html) và [profiling](https://onnxruntime.ai/docs/performance/tune-performance/profiling-tools.html).
- Modal · [SDK 1.7.1](https://pypi.org/project/modal/1.7.1/), [streaming](https://modal.com/docs/guide/streaming-endpoints), [giá](https://modal.com/pricing), [thanh toán](https://modal.com/docs/guide/billing) và [ngân sách](https://modal.com/docs/guide/budgets).
