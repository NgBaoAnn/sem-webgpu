# Seminar B1 · Phân công nhóm 3 người

## Việc chung

- [ ] Đăng ký đề tài B1 bằng MSSV của cả ba thành viên và mời các thành viên vào repo.
- [x] Chọn Qwen2.5-0.5B-Instruct q4 để so sánh API tự triển khai trên Modal với Transformers.js trên WebGPU theo [yêu cầu benchmark](REQUIREMENTS.md).
- [ ] Cố định cùng revision của `onnx-community/Qwen2.5-0.5B-Instruct`, tệp `onnx/model_q4.onnx`, tokenizer và chat template. Dùng greedy decoding, tối đa 128 token mới và cùng điều kiện dừng EOS.
- [ ] Thử 2 prompt trên cả hai môi trường. Đối chiếu checksum, ID token đầu vào, backend thực tế và log streaming. Xử lý sai lệch trước khi chạy chính thức.
- [ ] Mỗi người viết phần báo cáo và slide của mình, dẫn tài liệu chính thức kèm ngày truy cập, ghi vào `AI-LOG.md` công cụ đã dùng, nội dung đã sửa hoặc từ chối và cách phát hiện lỗi thực tế.

## Bảo An · WebGPU và demo

- [x] Chọn laptop và trình duyệt, kiểm tra WebGPU, ghi cấu hình máy và phiên bản phần mềm.
- [x] Dùng Transformers.js với `device: "webgpu"` và `dtype: "q4"`. Xác minh backend và ghi ID token đầu vào. Triển khai tải model và sinh văn bản dạng streaming trong `src/local/`.
- [x] Làm demo local trong `src/demo/` để chạy prompt, xem phản hồi, số đo và xuất JSON.
- [ ] Kết nối lựa chọn Modal khi có API của Nhật Đạt.
- [x] Chạy [probe local](results/local-probe-1797862499445/environment.json), lưu log hai lượt làm nóng và hai lượt thử. Đối chiếu cách tính tốc độ trong [báo cáo nháp](REPORT.md).
- [x] Đo thử thời gian nạp model từ localhost và mức tăng RSS của Chrome. Ghi công cụ, mức nền, phạm vi bộ nhớ và trạng thái cache.
- [ ] Đo lặp riêng từng trạng thái cache và xác định các phép toán chạy trên CPU.
- [ ] Clone repo vào thư mục mới, làm theo README và tính tay một mẫu để kiểm tra kết quả.
- [ ] Làm nóng 2 lượt mỗi bên, tách khỏi thống kê. Chạy 5 vòng trên cùng laptop, mỗi vòng gồm 10 prompt cho mỗi phương án. Lưu cấu hình, mã commit và log riêng cho các lượt thử, lượt chính thức và lượt lỗi.
- [x] Viết phần môi trường đo local trong `REPORT.md`.
- [ ] Quay và trình bày demo WebGPU, log, thời gian tải và bộ nhớ.

## Nhật Đạt · Modal và API đối chứng

- [ ] Kiểm tra credit và điều kiện thanh toán Modal. Giới hạn số lượt, thời gian và số container để tránh chi ngoài credit. Tính cả lượt thử và chạy lại.
- [ ] Triển khai API bằng Python, FastAPI và ONNX Runtime trên Modal, dự kiến dùng NVIDIA T4. Kiểm tra CUDA thực sự chạy model q4, ghi các phép toán chạy trên CPU và đánh dấu lần khởi động container.
- [x] Triển khai [streaming SSE](src/cloud/stream.mjs) trong `src/cloud/`. Lưu phản hồi gốc và thời điểm nhận từng phần. Giữ API key ngoài trình duyệt, log, Git và ZIP.
- [x] Viết `npm run measure -- --replay` để tính lại số liệu từ [log thử trên laptop](results/loopback-2026-12-21T14-17-19.610Z-e9485a70) mà không cần API key hoặc phát sinh phí.
- [x] Kiểm tra cách đếm token và trạng thái cache phía local.
- [ ] Theo dõi chi phí và lỗi API khi chạy benchmark.
- [x] Viết [README.md](README.md) hướng dẫn clone, cấu hình endpoint Modal, chạy phép đo thử và replay ngoại tuyến.
- [ ] Viết phần đối chứng, chi phí và giới hạn do mạng, máy chủ hoặc khác biệt model. Trình bày câu hỏi nghiên cứu và các biến giữ cố định.
- [ ] Ghép `slides.pdf` và video có đủ 3 người trình bày, tối đa 8 phút. Ghi link vào `TALK.md` và kiểm tra quyền xem bằng cửa sổ riêng tư.

Đã chuẩn bị [API](src/cloud/modal_app.py), [cách kiểm soát chi phí](docs/modal.md), [phần báo cáo](REPORT.md), [slide](docs/nhat-dat.pdf), [lời thoại và cách ghép](docs/trinh-bay.md). Đã [đối chiếu hai prompt](test/cloud.test.mjs) với log WebGPU của Bảo An và kiểm tra trạng thái cache trong [báo cáo](REPORT.md). Ngày 25/12 đã sửa [replay trên Windows](.gitattributes) và nạp thử mã Modal ngoại tuyến với SDK 1.7.1. Chưa triển khai Modal hay đo A/B chính thức.

## Gia An · Benchmark và phân tích

- [ ] Lưu revision và SHA-256 của trọng số, tokenizer và cấu hình chat ở hai phía. Kiểm tra ID token đầu vào và tham số sinh của 2 prompt thử.
- [x] Chuẩn bị 10 prompt cố định trong `data/` và chia sẻ log mẫu gồm mã lượt chạy, mã prompt, phương án, model, thời điểm gửi và nhận nội dung đầu/cuối, số token, cách đếm, trạng thái và lỗi.
- [x] Viết `npm run measure` để chạy lần lượt từng yêu cầu, đảo thứ tự hai phương án giữa các vòng, tách tải model, warm-up và khởi động lại container Modal khỏi số liệu khi model đã sẵn sàng.
- [x] In kết quả và lưu dữ liệu từng lượt vào `results/` mà không ghi đè log cũ.
- [x] Kiểm thử TTFT và tốc độ sinh bằng cùng đồng hồ phía client. Chỉ tính (số token − 1) / số giây từ token đầu đến token cuối khi xác định được các mốc tương ứng. Nếu chỉ đo được theo cụm, ghi rõ cách đo và giới hạn.
- [x] Kiểm tra replay không cần key, đối chiếu với kết quả gốc của các phiên hiện có.
- [ ] Kiểm tra đủ 50 lượt hợp lệ mỗi bên trong cùng phiên A/B và ghi lý do chạy lại các mẫu lỗi.
- [ ] Tính trung vị và min–max của 5 vòng cho từng prompt. Tạo biểu đồ và `results/<run_id>/summary.json`. Chọn số liệu chính từ trung vị của 10 prompt mỗi vòng rồi tổng hợp trung vị và min–max qua 5 vòng.
- [ ] Trình bày chênh lệch, chi phí, giới hạn và trường hợp nên hoặc không nên dùng WebGPU. Ghép `REPORT.md` tối đa 3 trang, đặt link repo ở dòng đầu.
- [x] Lập [bảng tự chấm](SELF_ASSESSMENT_REPORT.md) theo mẫu Classroom với điểm và bằng chứng cho cả 6 tiêu chí, tổng điểm và phần chưa làm được.
- [ ] Cập nhật điểm sau khi có đối chứng Modal và bản ghi của cả nhóm.

Đã có [10 prompt](data/prompts.json), [bộ đo và replay](src/benchmark/run.mjs), [kiểm thử](test/benchmark.test.mjs), [50 mẫu WebGPU riêng](results/bench-local-1797877450073-e49e4ebd/summary.json) và [biểu đồ](results/bench-local-1797877450073-e49e4ebd/chart.svg). Phiên đo trước bị ngắt thủ công, giữ riêng trong `results/interrupted/`. Đã đối chiếu SHA-256, tham số và ID hai prompt với API laptop. Cần xác nhận lại khi Nhật Đạt có Modal và Bảo An chạy `npm run measure -- --ab` theo [README](README.md).

Đã đối chiếu số liệu hiện có trong [báo cáo](REPORT.md) và hai phần slide [Nhật Đạt](docs/nhat-dat.pdf), [Gia An](docs/gia-an.pdf). Còn chờ dữ liệu A/B để chốt chênh lệch, bản ghép và video để kiểm tra lần cuối và chốt [tự chấm](SELF_ASSESSMENT_REPORT.md).

## Kiểm tra và nộp bài

- [ ] Gia An đối chiếu từng số liệu trên slide và báo cáo với log trong `results/`.
- [ ] Nhật Đạt kiểm tra repo công khai, hướng dẫn chạy, link video và các file cần nộp.
- [ ] Bảo An đóng gói repo gồm cả `.git`, đặt tên `MSSV1-MSSV2-MSSV3_tong.zip` theo MSSV tăng dần và tổng điểm tự chấm. Nộp trên Classroom bằng tài khoản sinh viên HCMUS và lưu xác nhận.

## Đánh giá bài nhóm khác

- [ ] Bảo An xem phân công trên Classroom và chia sẻ repo được giao.
- [ ] Nhật Đạt clone repo, chạy theo README, ghi lại lệnh và kết quả.
- [ ] Gia An so sánh kết quả chạy lại với số liệu nhóm kia công bố, ghi ít nhất một phát hiện có bằng chứng.
- [ ] Bảo An mở issue `[red-team] <MSSV của nhóm mình>` trên repo được giao, kèm lệnh, bảng so sánh và phát hiện.
