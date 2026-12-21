https://github.com/NgBaoAnn/sem-webgpu

# B1 · WebGPU và Modal — bản nháp phần local

Khi chạy cùng Qwen2.5-0.5B-Instruct q4 trên trình duyệt thay cho Modal, thời gian nhận token đầu tiên (ms) và tốc độ sinh (token/s) thay đổi bao nhiêu? Chi phí nạp model (s) và mức tăng RAM phía client (MB) là bao nhiêu?

## Môi trường và cách đo

[Phiên thử local](results/local-probe-1797862499445/environment.json) dùng Apple M2, RAM 8 GiB, macOS 26.2, Chrome 159.0.8154.110, Transformers.js 4.3.2 và ONNX Runtime Web 1.31.0-dev.20260914-8d85527a0. Các phiên bản lấy từ môi trường chạy. Hai phía cần khớp [revision, SHA-256 và tham số sinh](src/local/config.js). Dùng một tin nhắn user mỗi lượt, áp dụng chat template của tokenizer, không thêm token đặc biệt lần thứ hai, giải mã greedy và dừng khi gặp EOS hoặc đủ 128 token mới.

Đồng hồ client bắt đầu trước khi áp dụng chat template. TTFT lấy từ callback ID đầu tiên có nội dung. Tốc độ sinh bằng số token nội dung trừ một chia cho số giây giữa token đầu và cuối. Sự kiện EOS vẫn được lưu riêng. Script đếm lệnh compute WebGPU trong lúc sinh để xác nhận có sử dụng GPU. Cách đếm này chưa xác định được từng phép toán chạy trên CPU.

## Kiểm tra trước thí nghiệm

Sau hai lượt làm nóng, hai prompt thử đã trả kết quả. Trong [lượt thử thứ hai](results/local-probe-1797862499445/raw/trial-2.json), 9 token nội dung đến từ 148,0 ms đến 415,3 ms. Tính lại bằng tay được 8 / 0,2673 ≈ 29,93 token/s. Đây là mẫu kiểm tra công thức. Chưa đủ dữ liệu để so sánh với Modal hoặc đưa ra khuyến nghị.

Phiên thử nạp model qua HTTP từ localhost trong 33,19 s, không tính bước tải trọng số từ Hugging Face. Tổng RSS của các tiến trình Chrome trong phiên riêng tăng từ 646,63 MB lên mức đỉnh quan sát 1.310,79 MB, chênh 664,16 MB. [Mẫu bộ nhớ](results/local-probe-1797862499445/raw/memory.json) lấy bằng CDP và ps với khoảng nghỉ 250 ms. RSS có thể đếm trùng bộ nhớ dùng chung và bỏ sót các đỉnh ngắn. Chưa đo được VRAM riêng. Phiên thử chạy trên cây mã đang phát triển, chưa phải kết quả chính thức.

## Nguồn kỹ thuật

Đối chiếu ngày 21/12/2026 với [file model theo revision](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/22942cb7d7ba4cc81bb4673549ca4d4614469b5e/onnx), [mã nguồn TextStreamer trong gói Transformers.js 4.3.2](https://unpkg.com/@huggingface/transformers@4.3.2/src/generation/streamers.js) và [hướng dẫn q4 trên WebGPU](https://huggingface.co/docs/transformers.js/en/guides/dtypes).
