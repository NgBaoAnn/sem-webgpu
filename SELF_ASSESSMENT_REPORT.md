# Tự đánh giá seminar B1

Bản tạm ngày 22/12/2026, theo mô tả trang 6–8 của [đề và rubric](SEMINAR%20%E2%80%94%20brief%20and%20rubric%20%28CQ2023-3%29.pdf). Chưa đối chiếu tệp mẫu trên Classroom. Cần chấm lại sau khi có phiên A/B và bản ghi của nhóm.

| Tiêu chí | Tối đa | Tự chấm | Bằng chứng và giới hạn |
|---|---:|---:|---|
| 1. Câu hỏi và đối chứng | 15 | 12 | [Câu hỏi, biến cố định và đơn vị](REPORT.md#câu-hỏi-và-đối-chứng), [cấu hình chung](src/cloud/model.json) và [2 prompt đối chiếu](test/cloud.test.mjs). Chưa xác nhận trên Modal. |
| 2. Khả năng tái lập | 30 | 21 | [Hướng dẫn](README.md), [50 lượt B](results/bench-local-1797877450073-e49e4ebd/raw), [trung vị và min–max](results/bench-local-1797877450073-e49e4ebd/summary.json), [replay](src/benchmark/run.mjs). Đã chạy 5 vòng B, còn thiếu 5 vòng A trong phiên ghép. |
| 3. Phát hiện và khuyến nghị | 20 | 12 | [Độ dao động theo prompt](results/bench-local-1797877450073-e49e4ebd/chart.svg), [RSS](results/bench-local-1797877450073-e49e4ebd/memory.json), [chi phí nạp và điều kiện dùng](REPORT.md#chi-phí-và-khuyến-nghị). Chưa định lượng B − A. |
| 4. Thuyết trình | 15 | 0 | Có [mở bài](docs/nhat-dat.pdf) và [phần kết](docs/gia-an.pdf). Chưa có bản ghi để kiểm tra thời lượng, quyền xem và phần nói của cả ba người. |
| 5. Nguồn và độ chính xác | 10 | 8 | [Nguồn chính thức và ngày đọc](REPORT.md#nguồn-kỹ-thuật), [phiên bản khi chạy](results/bench-local-1797877450073-e49e4ebd/environment.json). Chưa xác minh môi trường Modal thực tế. |
| 6. Nhật ký AI | 10 | 10 | [AI-LOG.md](AI-LOG.md) ghi công cụ và các mục Changed / Rejected. Có lỗi HTTP 500, timestamp NaN và [kiểm thử hồi quy](test/benchmark.test.mjs). |
| **Tổng** | **100** | **63** | **Chưa dùng để đặt tên ZIP nộp chính thức.** |

## Phần chưa hoàn thành

Chưa có số đo Modal và chi phí thực, chưa đo lặp các trạng thái cache, chưa có bản ghép slide và video của cả nhóm. Sau khi có phân công red-team, cần đối chiếu số nhóm bạn công bố với kết quả chạy lại và dẫn ít nhất một phát hiện từ log.
