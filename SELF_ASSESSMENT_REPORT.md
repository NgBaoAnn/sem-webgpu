# Self-assessment — SEMINAR B1

Submitted by: 23120205 — Ngô Gia An

Submitted by: 23120207 — Nguyễn Bảo An

Submitted by: 23120231 — Trương Nhật Đạt

Total I claim: 78 / 100

Bản tạm ngày 25/12/2026 theo [mẫu Classroom](https://classroom.google.com/c/ODg2MTU1OTQ4NDc0/m/ODg3NDcyODY0OTkw/details) và [rubric seminar, trang 6–8](SEMINAR%20%E2%80%94%20brief%20and%20rubric%20%28CQ2023-3%29.pdf). Chấm lại mục 4 và tổng điểm khi có bản ghi.

| Criterion | Max | I claim | Evidence |
|---|---:|---:|---|
| 1. Câu hỏi và đối chứng | 15 | 13 | [Câu hỏi, đơn vị và biến cố định](REPORT.md#câu-hỏi-và-đối-chứng). Cùng laptop, GPU, trọng số và prompt, 50/50 cặp trùng đầu ra trong [summary.json](results/bench-laptop-1798174435406-41811f21/summary.json). Hai bên vẫn khác bản ONNX Runtime. |
| 2. Khả năng tái lập | 30 | 27 | [Một lệnh đo và replay](README.md), [log từng lượt](results/bench-laptop-1798174435406-41811f21/raw), 5 vòng có [trung vị và min–max](results/bench-laptop-1798174435406-41811f21/summary.json). [Đo lại từ clone mới](results/bench-laptop-1798175058807-a199a7e3/summary.json) có 3/4 số trong khoảng, số còn lại lệch 0,11 ms. Đo mới cần GPU NVIDIA. |
| 3. Phát hiện và khuyến nghị | 20 | 19 | [Chênh lệch và chi phí](REPORT.md#kết-quả), [trường hợp không nên dùng](REPORT.md#khuyến-nghị), [giới hạn](REPORT.md#giới-hạn). [Kiểm tra từng cặp](test/evidence.test.mjs) cho thấy WebGPU có TTFT cao hơn và tốc độ thấp hơn ở 50/50 cặp trong mỗi phiên A/B. |
| 4. Thuyết trình | 15 | 0 | Có [slide](slides.pdf) và [lời thoại](docs/trinh-bay.md), chưa có bản ghi. |
| 5. Nguồn và độ chính xác | 10 | 9 | [Nguồn chính thức và ngày đọc](REPORT.md#nguồn), [phiên bản khi chạy](results/bench-laptop-1798174435406-41811f21/environment.json). |
| 6. Nhật ký AI | 10 | 10 | [AI-LOG.md](AI-LOG.md) có Changed, Rejected, lỗi đo khi nạp hai engine cùng lúc và cách phát hiện. |
| **Tổng** | **100** | **78** | **Chưa dùng để đặt tên ZIP nộp chính thức.** |

## What I did not manage

Chưa có video. Chưa đo cloud. Chỉ đo A/B trên một laptop. Chưa xác định phép toán WebGPU nào chạy trên CPU, và vì sao hai prompt đầu mỗi vòng chậm hơn trên WebGPU. Phiên GPU Intel chậm hẳn ở hai vòng cuối mà chưa rõ nguyên nhân.

## What I would do differently

Nhóm sẽ kiểm tra GPU thực tế và bộ nhớ trống ngay từ lần chạy thử. Để tách ảnh hưởng của vị trí và nội dung, nhóm sẽ đổi thứ tự prompt giữa các vòng, giữ cùng thứ tự cho A và B trong từng vòng. Nhóm cũng sẽ ghi nhiệt độ và xung nhịp GPU để tìm nguyên nhân các vòng chậm.
