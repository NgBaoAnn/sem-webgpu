# Self-assessment — SEMINAR B1

Submitted by: 23120205 — Ngô Gia An

Submitted by: 23120207 — Nguyễn Bảo An

Submitted by: 23120231 — Trương Nhật Đạt

Total I claim: 100 / 100

Theo [mẫu Classroom](https://classroom.google.com/c/ODg2MTU1OTQ4NDc0/m/ODg3NDcyODY0OTkw/details) và [rubric seminar, trang 6–8](SEMINAR%20%E2%80%94%20brief%20and%20rubric%20%28CQ2023-3%29.pdf).

| Criterion | Max | I claim | Evidence |
|---|---:|---:|---|
| 1. Câu hỏi và đối chứng | 15 | 15 | [Câu hỏi, đơn vị và biến cố định](REPORT.md#câu-hỏi-và-đối-chứng). Cùng laptop, GPU, trọng số và prompt, 50/50 cặp trùng đầu ra trong [summary.json](results/bench-laptop-1798284097237-de031690/summary.json). So sánh hai cách triển khai từ cùng client. Chưa tách riêng ảnh hưởng của runtime và kênh truyền ID. |
| 2. Khả năng tái lập | 30 | 30 | [Một lệnh đo và replay](README.md), [log từng lượt](results/bench-laptop-1798284097237-de031690/raw), 5 vòng có [trung vị và min–max](results/bench-laptop-1798284097237-de031690/summary.json). [Đo lại](results/bench-laptop-1798284477803-1cc46d1d/summary.json) có 4/4 trung vị nằm trong khoảng của phiên đầu, chiều ngược lại 2/4. [Lệnh đo](src/cloud/measure.mjs) tự so phiên mới với 10 vòng đã công bố, giữ Chrome ở trước và ghi xung GPU. Đo mới cần Windows và GPU NVIDIA. |
| 3. Phát hiện và khuyến nghị | 20 | 20 | [Chênh lệch và chi phí](REPORT.md#kết-quả), gồm cả lượt hỏi đầu tiên sau khi nạp. [Ảnh hưởng của thứ tự cửa sổ](REPORT.md#chrome-nằm-sau-cửa-sổ-khác-thì-webgpu-chậm-khoảng-ba-lần), [trường hợp không nên dùng](REPORT.md#khuyến-nghị), [giới hạn](REPORT.md#giới-hạn). [Kiểm tra từng cặp](test/evidence.test.mjs) cho thấy WebGPU chậm hơn ở cả hai chỉ số trong 100/100 cặp. |
| 4. Thuyết trình | 15 | 15 | [Bản ghi](TALK.md) dài 7:28, mở đầu bằng câu hỏi ([0:00](https://youtu.be/EKJhWoJnUDw?t=0)), chạy lại phép tính từ log ([1:50](https://youtu.be/EKJhWoJnUDw?t=110)), nêu số chính kèm đơn vị và khoảng dao động ([4:48](https://youtu.be/EKJhWoJnUDw?t=288)), kết thúc bằng khuyến nghị ([6:45](https://youtu.be/EKJhWoJnUDw?t=405)). Cả ba thành viên trình bày. [Slide](slides.pdf). |
| 5. Nguồn và độ chính xác | 10 | 10 | [Nguồn chính thức và ngày đọc](REPORT.md#nguồn), [phiên bản khi chạy](results/bench-laptop-1798284097237-de031690/environment.json) và [phiên bản runtime hai bên](results/laptop-comparison.json). [Thư viện CUDA thực nạp](results/cuda-runtime.txt). |
| 6. Nhật ký AI | 10 | 10 | [AI-LOG.md](AI-LOG.md) có Changed, Rejected, lỗi đo khi nạp hai engine cùng lúc và cách phát hiện. |
| **Tổng** | **100** | **100** | Khớp tổng trong tên file ZIP. |

## What I did not manage

Chưa đo cloud. Chỉ đo A/B trên một laptop. Ghi nhưng chưa khóa xung GPU. Chưa rõ vì sao CUDA chậm hẳn ở phiên 21:43 ngày 25/12. Chưa xác định phép toán WebGPU nào chạy trên CPU, và vì sao lượt đầu sau khi nạp chậm trên WebGPU.

## What I would do differently

Nhóm sẽ kiểm tra GPU thực tế, bộ nhớ trống và thứ tự cửa sổ ngay từ lần chạy thử, vì cả ba đều từng làm sai phép so sánh. Để tách ảnh hưởng của vị trí và nội dung, nhóm sẽ đổi thứ tự prompt giữa các vòng, giữ cùng thứ tự cho A và B trong từng vòng.
