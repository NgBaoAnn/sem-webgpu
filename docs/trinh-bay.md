# Phần trình bày của Nhật Đạt

[Ba trang PDF](nhat-dat.pdf) mở đầu bài nói. Dành khoảng 90 giây cho phần này, 3 phút cho demo của Bảo An và 3 phút cho kết quả, khuyến nghị của Gia An. Tổng dự kiến 7 phút 30 giây, còn 30 giây chuyển cảnh.

### Trang 1 · Câu hỏi

“Nếu đưa cùng một mô hình từ máy chủ về trình duyệt, người dùng sẽ thấy câu trả lời sớm hơn bao nhiêu? Và khi đã thấy token đầu tiên, phần còn lại xuất hiện nhanh đến đâu? Nhóm mình tách hai câu hỏi này thành thời gian chờ tính bằng mili giây và tốc độ sinh tính bằng token mỗi giây. Chạy trên laptop còn cần thời gian tải và bộ nhớ, nên nhóm đo riêng hai khoản đó.”

### Trang 2 · Đối chứng

“Phía đối chứng dùng API trên Modal. Mỗi khi mô hình sinh một token, máy chủ gửi mã của token đó về laptop. Phía còn lại chạy ngay trong trình duyệt bằng WebGPU. Nhóm giữ nguyên trọng số q4, cách tạo đầu vào và giới hạn 128 token. Mỗi lần chỉ gửi một yêu cầu. Vì thời gian chờ API còn phụ thuộc vào mạng và hàng đợi, kết quả phản ánh những gì người dùng trải nghiệm.”

### Trang 3 · Mở terminal và chạy `npm run measure -- --replay`

“Đây là hai lượt kiểm tra trên laptop trước khi dùng cloud. Mình lưu thời điểm nhận từng phần để người khác tính lại mà không cần khóa. Ví dụ tiếng Việt có 97 token, tức 96 khoảng giữa các token. Chia 96 cho gần 1,79 giây được 53,56 token mỗi giây. Câu trả lời tiếng Anh chỉ có một token, nên tốc độ để trống. Tiếp theo, Bảo An sẽ trình bày cách kiểm tra WebGPU và trạng thái cache.”

Đối chiếu [số liệu và nguồn](../REPORT.md) trước khi quay. Khi quay phần kết quả chính, dùng số liệu A/B có đơn vị, trung vị và khoảng biến thiên khớp log, ghi rõ phiên đo.

## Ghép khi đủ ba bản

Dùng Python 3.12, pypdf và FFmpeg có ffprobe, libx264, AAC trên PATH. Mỗi người chuẩn bị một PDF 16:9 và một video có âm thanh. Đặt video nguồn và video xuất ngoài thư mục Git. Chạy ở gốc repo, thay đường dẫn bằng tệp thực.

```powershell
python -m pip install pypdf==6.21.4
python tools/assemble.py slides.pdf docs/nhat-dat.pdf ../bao-an.pdf ../gia-an.pdf
python tools/assemble.py ../talk.mp4 ../nhat-dat.mp4 ../bao-an.mp4 ../gia-an.mp4
```

Công cụ ghép theo thứ tự đối số, chuẩn hóa video 1080p 30 fps, kiểm tra thời lượng trước và sau, từ chối ghi đè và không cắt lời khi quá 480 giây. Muốn sửa ba trang đầu trên Windows, cài `reportlab==4.4.9`, sửa [nguồn PDF](../tools/intro.py), chạy `python tools/intro.py` rồi xem lại từng trang.

Trước khi nộp, xem toàn bộ bản ghép để kiểm tra tiếng, thứ tự, độ rõ số liệu và đủ ba người nói. Sau khi chủ video chia sẻ bằng liên kết, mở trong cửa sổ riêng tư không đăng nhập, thử phát đầu, giữa và cuối rồi ghi URL vào `TALK.md`. Đối chiếu các tệp với [mục 5](../REQUIREMENTS.md#5-sản-phẩm-phải-nộp).
