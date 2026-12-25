# Seminar B1 · Phân công nhóm 3 người

## Việc chung

- [ ] Đăng ký đề tài B1 bằng MSSV của cả ba thành viên và mời các thành viên vào repo.
- [x] Chọn Qwen2.5-0.5B-Instruct q4 để so sánh API CUDA cục bộ với Transformers.js trên WebGPU theo [yêu cầu benchmark](REQUIREMENTS.md).
- [ ] Bảo An và Gia An xác nhận đổi đối chứng từ Modal sang API CUDA trên laptop của Nhật Đạt (đề xuất ngày 25/12/2026).
- [x] Cố định cùng revision của `onnx-community/Qwen2.5-0.5B-Instruct`, tệp `onnx/model_q4.onnx`, tokenizer và chat template. Dùng greedy decoding, tối đa 128 token mới và cùng điều kiện dừng EOS.
- [x] Thử 2 prompt trên cả hai môi trường. Đối chiếu checksum, ID token đầu vào, backend thực tế và log streaming. Xử lý sai lệch trước khi chạy chính thức.
- [ ] Mỗi người viết phần báo cáo và slide của mình, dẫn tài liệu chính thức kèm ngày truy cập, ghi vào `AI-LOG.md` công cụ đã dùng, nội dung đã sửa hoặc từ chối và cách phát hiện lỗi thực tế.

## Bảo An · WebGPU và demo

- [x] Chọn laptop và trình duyệt, kiểm tra WebGPU, ghi cấu hình máy và phiên bản phần mềm.
- [x] Dùng Transformers.js với `device: "webgpu"` và `dtype: "q4"`. Xác minh backend và ghi ID token đầu vào. Triển khai tải model và sinh văn bản dạng streaming trong `src/local/`.
- [x] Làm demo local trong `src/demo/` để chạy prompt, xem phản hồi, số đo và xuất JSON.
- [x] Chạy [probe local](results/local-probe-1797862499445/environment.json), lưu log hai lượt làm nóng và hai lượt thử. Đối chiếu cách tính tốc độ trong [báo cáo nháp](REPORT.md).
- [x] Đo thử thời gian nạp model từ localhost và mức tăng RSS của Chrome. Ghi công cụ, mức nền, phạm vi bộ nhớ và trạng thái cache.
- [x] Đo lặp thời gian nạp mới 5 lần mỗi bên trong [phiên chính](results/bench-laptop-1798174435406-41811f21/summary.json).
- [ ] Xác định các phép toán WebGPU chuyển sang CPU.
- [x] Clone repo vào thư mục mới, [đo lại theo README](results/bench-laptop-1798175058807-a199a7e3/summary.json) và tính tay một mẫu mỗi bên. Nhật Đạt đã làm trên laptop đo, Bảo An nên kiểm tra replay trên máy khác.
- [x] Làm nóng 2 lượt mỗi bên, tách khỏi thống kê. Chạy 5 vòng × 10 prompt cho mỗi phương án trên laptop của Nhật Đạt, xem [log](results/bench-laptop-1798174435406-41811f21/raw).
- [x] Viết phần môi trường đo local trong `REPORT.md`.
- [ ] Quay và trình bày demo WebGPU, log, thời gian tải và bộ nhớ.

## Nhật Đạt · API đối chứng

- [x] Triển khai [API](src/cloud/api.py) bằng FastAPI và ONNX Runtime, [streaming SSE](src/cloud/stream.mjs). Xác nhận CUDA chạy MatMulNBits và ghi các phép toán chạy trên CPU trong từng log.
- [x] Viết `npm run measure -- --replay` để tính lại số liệu không cần GPU, khóa hay phí. Sửa lỗi replay trên Windows bằng [.gitattributes](.gitattributes).
- [x] Viết `npm run measure -- --laptop` để đo A/B bằng một lệnh, mỗi lúc chỉ một engine trong bộ nhớ, kèm RSS và bộ nhớ GPU trên Windows.
- [x] Chạy [phiên chính 5 vòng](results/bench-laptop-1798174435406-41811f21/summary.json) và [phiên Chrome dùng GPU mặc định](results/bench-local-1798173918476-d5567473/summary.json).
- [x] Viết [README](README.md), [báo cáo](REPORT.md), [slide](slides.pdf) và [lời thoại](docs/trinh-bay.md) theo phương án mới.
- [ ] Quay phần trình bày, ghép video đủ 3 người, tối đa 8 phút. Ghi link vào `TALK.md` và kiểm tra bằng cửa sổ riêng tư.

[API trên Modal](docs/modal.md) đã được viết nhưng chưa chạy. Nhóm không dùng phương án này vì cần phương thức thanh toán.

## Gia An · Benchmark và phân tích

- [x] Lưu revision và SHA-256 của trọng số, tokenizer và cấu hình chat ở hai phía. Kiểm tra ID token đầu vào và tham số sinh của 2 prompt thử.
- [x] Chuẩn bị 10 prompt cố định trong `data/` và chia sẻ log mẫu gồm mã lượt chạy, mã prompt, phương án, model, thời điểm gửi và nhận nội dung đầu/cuối, số token, cách đếm, trạng thái và lỗi.
- [x] Viết `npm run measure` để chạy lần lượt từng yêu cầu, đảo thứ tự hai phương án giữa các vòng, tách tải model, warm-up và khởi động lại container Modal khỏi số liệu khi model đã sẵn sàng.
- [x] In kết quả và lưu dữ liệu từng lượt vào `results/` mà không ghi đè log cũ.
- [x] Kiểm thử TTFT và tốc độ sinh bằng cùng đồng hồ phía client. Chỉ tính (số token − 1) / số giây từ token đầu đến token cuối khi xác định được các mốc tương ứng. Nếu chỉ đo được theo cụm, ghi rõ cách đo và giới hạn.
- [x] Kiểm tra replay không cần key, đối chiếu với kết quả gốc của các phiên hiện có.
- [x] Kiểm tra đủ 50 lượt hợp lệ mỗi bên trong cùng phiên A/B và ghi lý do chạy lại các mẫu lỗi.
- [x] Tính trung vị và min–max của 5 vòng cho từng prompt. Tạo biểu đồ và `results/<run_id>/summary.json`. Chọn số liệu chính từ trung vị của 10 prompt mỗi vòng rồi tổng hợp trung vị và min–max qua 5 vòng.
- [x] Đọc lại và duyệt phần chênh lệch, chi phí, giới hạn và trường hợp nên hoặc không nên dùng WebGPU. Ghép `REPORT.md` tối đa 3 trang, đặt link repo ở dòng đầu.
- [x] Lập [bảng tự chấm](SELF_ASSESSMENT_REPORT.md) theo mẫu Classroom với điểm và bằng chứng cho cả 6 tiêu chí, tổng điểm và phần chưa làm được.
- [ ] Quay [phần trình bày trang 5–7](docs/trinh-bay.md#gia-an), khoảng 2 phút 30 giây.
- [ ] Cập nhật điểm sau khi có bản ghi của cả nhóm.

Ngày 25/12, Gia An kiểm tra lại log trên macOS bằng `npm run measure -- --replay` và [kiểm thử đối chiếu](test/evidence.test.mjs). Cả phiên chính và [phiên đo lại](results/bench-laptop-1798175058807-a199a7e3/summary.json) đều cho cùng chiều chênh lệch ở 50/50 cặp. Hai phiên CUDA do Nhật Đạt chạy trên Windows.

Đã có [10 prompt](data/prompts.json), [bộ đo và replay](src/benchmark/run.mjs), [kiểm thử](test/benchmark.test.mjs), [50 mẫu WebGPU riêng](results/bench-local-1797877450073-e49e4ebd/summary.json) và [biểu đồ](results/bench-local-1797877450073-e49e4ebd/chart.svg). Phiên đo trước bị ngắt thủ công, giữ riêng trong `results/interrupted/`. Phiên trên M2 là dữ liệu tham khảo. Số chính nằm trong [phiên A/B](results/bench-laptop-1798174435406-41811f21/summary.json).

## Kiểm tra và nộp bài

- [x] Gia An đối chiếu số liệu trên [slide](slides.pdf) và [báo cáo](REPORT.md) với log trong `results/`.
- [ ] Nhật Đạt kiểm tra repo công khai, hướng dẫn chạy, link video và các file cần nộp.
- [ ] Bảo An đóng gói repo gồm cả `.git`, đặt tên `MSSV1-MSSV2-MSSV3_tong.zip` theo MSSV tăng dần và tổng điểm tự chấm. Nộp trên Classroom bằng tài khoản sinh viên HCMUS và lưu xác nhận.

## Đánh giá bài nhóm khác

- [ ] Bảo An xem phân công trên Classroom và chia sẻ repo được giao.
- [ ] Nhật Đạt clone repo, chạy theo README, ghi lại lệnh và kết quả.
- [ ] Gia An so sánh kết quả chạy lại với số liệu nhóm kia công bố, ghi ít nhất một phát hiện có bằng chứng.
- [ ] Bảo An mở issue `[red-team] <MSSV của nhóm mình>` trên repo được giao, kèm lệnh, bảng so sánh và phát hiện.
