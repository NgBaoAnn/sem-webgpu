# Seminar B1 · Phân công nhóm 3 người

## Việc chung

- [ ] Đăng ký đề tài B1 bằng MSSV của cả ba thành viên và mời các thành viên vào repo.
- [ ] Chốt câu hỏi so sánh WebGPU với Cloud API về thời gian nhận token đầu tiên (ms) và tốc độ sinh (token/s) trên cùng model và tập prompt.
- [ ] Thử 2 prompt trên cả hai môi trường. Đối chiếu phiên bản model, trọng số, mức lượng tử hóa, tokenizer và chat template.
- [ ] Nếu không tìm được model tương ứng, cùng quyết định có chuyển sang so sánh WebGPU với WASM/CPU trên cùng trình duyệt hay không. Kiểm tra cả hai backend và cập nhật câu hỏi nếu đổi.
- [ ] Thống nhất cấu hình sinh, giới hạn đầu ra, định dạng log và ngân sách API cho cả chạy thử lẫn chạy lại.
- [ ] Mỗi người viết phần báo cáo và slide của mình, dẫn tài liệu chính thức kèm ngày truy cập, ghi vào `AI-LOG.md` công cụ đã dùng, nội dung đã sửa hoặc từ chối và cách phát hiện lỗi thực tế.

## Bảo An · WebGPU và demo

- [ ] Chọn laptop và trình duyệt, kiểm tra WebGPU, ghi cấu hình máy và phiên bản phần mềm.
- [ ] Chọn WebLLM hoặc Transformers.js sau khi thử model. Triển khai tải model và sinh văn bản dạng streaming trong `src/local/`.
- [ ] Làm giao diện trong `src/demo/` để chọn phương án, chạy prompt và xem phản hồi cùng số đo.
- [ ] Đo thời gian tải model (s) và mức tăng bộ nhớ (MB). Ghi công cụ, mức nền, phạm vi bộ nhớ và trạng thái cache.
- [ ] Clone repo vào thư mục mới, làm theo README và tính tay một mẫu để kiểm tra kết quả.
- [ ] Chạy 5 vòng trên cùng laptop, mỗi vòng gồm 10 prompt cho mỗi phương án. Lưu cấu hình, mã commit và log riêng cho các lượt thử, lượt chính thức và lượt lỗi.
- [ ] Viết phần môi trường đo trong `REPORT.md`. Quay và trình bày demo WebGPU, log, thời gian tải và bộ nhớ.

## Nhật Đạt · Cloud API và đối chứng

- [ ] Xác minh thông tin model với Bảo An, kiểm tra chi phí và đặt giới hạn chi tiêu nếu dùng API trả phí.
- [ ] Triển khai streaming trong `src/cloud/`. Lưu phản hồi gốc và thời điểm nhận từng phần. Giữ API key ngoài trình duyệt, log, Git và ZIP.
- [ ] Viết `npm run measure -- --replay` để tính lại số liệu từ log mà không cần API key hoặc phát sinh phí.
- [ ] Kiểm tra cách đếm token và trạng thái cache phía local. Theo dõi chi phí và lỗi API khi chạy benchmark.
- [ ] Viết `README.md` hướng dẫn từ lúc clone đến khi chạy phép đo và replay.
- [ ] Viết phần đối chứng, chi phí và giới hạn do mạng, máy chủ hoặc khác biệt model. Trình bày câu hỏi nghiên cứu và các biến giữ cố định.
- [ ] Ghép `slides.pdf` và video có đủ 3 người trình bày, tối đa 8 phút. Ghi link vào `TALK.md` và kiểm tra quyền xem bằng cửa sổ riêng tư.

## Gia An · Benchmark và phân tích

- [ ] Chuẩn bị 10 prompt cố định trong `data/` và chia sẻ log mẫu gồm mã lượt chạy, mã prompt, phương án, model, thời điểm gửi và nhận nội dung đầu/cuối, số token, cách đếm, trạng thái và lỗi.
- [ ] Viết `npm run measure` để chạy lần lượt từng yêu cầu, đảo thứ tự hai phương án giữa các vòng, tách tải model và warm-up khỏi phép đo inference.
- [ ] In kết quả và lưu dữ liệu từng lượt vào `results/` mà không ghi đè log cũ.
- [ ] Kiểm thử TTFT và tốc độ sinh bằng cùng đồng hồ phía client. Chỉ tính (số token − 1) / số giây từ token đầu đến token cuối khi xác định được các mốc tương ứng. Nếu chỉ đo được theo cụm, ghi rõ cách đo và giới hạn.
- [ ] Kiểm tra replay không cần key, đối chiếu với kết quả gốc. Kiểm tra đủ 50 lượt hợp lệ mỗi bên và ghi lý do chạy lại các mẫu lỗi.
- [ ] Tính trung vị và min–max của 5 vòng cho từng prompt. Tạo biểu đồ và `results/summary.json`. Chọn số liệu chính từ trung vị của 10 prompt mỗi vòng rồi tổng hợp trung vị và min–max qua 5 vòng.
- [ ] Trình bày chênh lệch, chi phí, giới hạn và trường hợp nên hoặc không nên dùng WebGPU. Ghép `REPORT.md` tối đa 3 trang, đặt link repo ở dòng đầu.
- [ ] Hoàn thành `SELF_ASSESSMENT_REPORT.md` theo mẫu Classroom với điểm và bằng chứng cho cả 6 tiêu chí, tổng điểm và phần chưa làm được.

## Kiểm tra và nộp bài

- [ ] Gia An đối chiếu từng số liệu trên slide và báo cáo với log trong `results/`.
- [ ] Nhật Đạt kiểm tra repo công khai, hướng dẫn chạy, link video và các file cần nộp.
- [ ] Bảo An đóng gói repo gồm cả `.git`, đặt tên `MSSV1-MSSV2-MSSV3_tong.zip` theo MSSV tăng dần và tổng điểm tự chấm. Nộp trên Classroom bằng tài khoản sinh viên HCMUS và lưu xác nhận.

## Đánh giá bài nhóm khác

- [ ] Bảo An xem phân công trên Classroom và chia sẻ repo được giao.
- [ ] Nhật Đạt clone repo, chạy theo README, ghi lại lệnh và kết quả.
- [ ] Gia An so sánh kết quả chạy lại với số liệu nhóm kia công bố, ghi ít nhất một phát hiện có bằng chứng.
- [ ] Bảo An mở issue `[red-team] <MSSV của nhóm mình>` trên repo được giao, kèm lệnh, bảng so sánh và phát hiện.
