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

## Phần kết của Gia An

[Ba trang cuối](gia-an.pdf) dùng [phiên WebGPU trên M2](../results/bench-local-1797877450073-e49e4ebd/summary.json). Dành khoảng 2 phút cho lời nói và 30 giây mở biểu đồ. Đây là bản trước khi có Modal. Khi có đủ A/B, phải dùng cả hai cột từ cùng phiên và tính lại khuyến nghị. Ghép bằng cách thay đối số cuối của lệnh ghép PDF phía trên bằng `docs/gia-an.pdf`.

### Trang 1. Đọc kết quả sau khi máy đã sẵn sàng

“Với 10 prompt cố định, nhóm chạy năm vòng, mỗi lần chỉ gửi một yêu cầu. Mình lấy trung vị trong từng vòng, sau đó lấy trung vị của năm kết quả. Người dùng chờ khoảng 134 mili giây để nhận token đầu tiên. Trung vị từng vòng dao động từ 132 đến 147 mili giây. Sau đó, tốc độ khoảng 35 token mỗi giây, với trung vị từng vòng từ gần 32 đến 35. Các số này chỉ áp dụng cho WebGPU trên máy M2 đã nạp model.”

### Trang 2. Mở [biểu đồ](../results/bench-local-1797877450073-e49e4ebd/chart.svg) và chỉ vào p09

“Khoảng dao động giữa các vòng dễ làm mình nghĩ lượt nào cũng nhanh như nhau. Hãy xem yêu cầu tóm tắt p09. Cả năm câu trả lời đều dài 22 token. Ở vòng đầu, người dùng chờ gần nửa giây mới nhận được token đầu tiên, lâu nhất trong năm vòng. Nhưng sau đó lại nhận các token tiếp theo nhanh nhất. Vì vậy, khi thiết kế giao diện trả lời theo luồng, mình cần theo dõi riêng cả hai số đo. Nhóm giữ cả lượt chậm trong dữ liệu.”

### Trang 3. Quyết định có nên nạp model

“Trước lần hỏi đầu tiên, Chrome mất hơn 11 giây để nạp model đã tải sẵn về máy. Tổng RSS của các tiến trình Chrome tăng khoảng 1.242 MB ở đỉnh. Nếu dùng lại model cho 50 lượt, trung bình mỗi lượt chia sẻ 0,23 giây chi phí nạp, nhưng người đầu tiên vẫn phải chờ. Nhóm chưa có dữ liệu Modal để kết luận bên nào nhanh hơn. Với máy đủ bộ nhớ và nhiều lượt hỏi, nên thử giữ model trong trình duyệt. Với phiên ngắn hoặc máy ít RAM, nên có lựa chọn API.”

Để tạo lại PDF sau khi kiểm tra replay, dùng Python có ReportLab và Arial, chạy `python3 tools/gia_an.py` từ gốc repo. Có thể chỉ định `--fonts` trên hệ khác. Dữ liệu trang 1 lấy từ `results.B.headline`, trang 2 từ các dòng p09 trong `rows`, trang 3 từ `load.seconds` và `rss.delta_mb`.

### Khi có phiên A/B của nhóm

Từ gốc repo, thay tên thư mục sau `--run` bằng thư mục đo thật. Dùng đường dẫn tương đối để liên kết Markdown trong báo cáo hoạt động từ gốc repo.

```sh
python3 tools/gia_an.py --run "results/bench-ab-<timestamp>-<id>" --output docs/gia-an-ab.pdf
```

Công cụ chạy replay ngoại tuyến trước khi xuất. Chỉ dùng bản A/B khi đủ 50 mẫu mỗi phía, có RSS và lần nạp từ localhost. Công cụ in bảng Markdown gồm trung vị, min–max, chênh lệch tuyệt đối và phần trăm ra stdout. Nếu A bằng 0, tỷ lệ phần trăm không xác định. PDF phải có tên mới để giữ bản WebGPU ban đầu.

Hai trang đầu lần lượt đối chiếu TTFT và tốc độ. Khi nói, đọc cả khoảng dao động, giải thích chiều thay đổi và nêu số lượt Modal nhận nhiều ID cùng thời điểm. Dùng trang cuối để giải thích chi phí nạp và RSS. Trước khi ghép, đối chiếu Usage của Modal với Nhật Đạt, thay số và kết luận cũ trong báo cáo, kiểm tra lại thời lượng video.
