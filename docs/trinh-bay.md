# Lời thoại và cách ghép video

Dùng chung [slides.pdf](../slides.pdf), 8 trang. Tổng khoảng 7 phút 30 giây, giới hạn 8 phút. Mỗi người nói một phần.

| Người nói | Trang | Thời lượng |
|---|---|---:|
| Nhật Đạt | 1–3 và phần chạy lệnh | 2 phút 30 giây |
| Bảo An | Demo WebGPU và trang 4 | 2 phút |
| Gia An | 5–8 | 3 phút |

## Nhật Đạt

**Trang 1.** “Nếu đưa một mô hình AI vào chạy ngay trong trình duyệt, người dùng phải chờ lâu hơn bao nhiêu? Nhóm mình so sánh cùng một mô hình trên cùng một laptop. Một bên chạy qua API dùng CUDA, một bên chạy trong Chrome bằng WebGPU. Hai số chính là thời gian chờ token đầu tiên, tính bằng mili giây, và tốc độ sinh sau đó, tính bằng token mỗi giây.”

**Trang 2.** “Hai bên dùng cùng card RTX 3050 Ti, cùng tệp trọng số, cùng 10 câu hỏi và cùng cách chọn token. Nhóm kiểm tra được cả 50 cặp câu trả lời giống nhau từng token. Vì vậy phần chênh lệch đến từ nơi chạy, không phải từ nội dung câu trả lời.”

**Trang 3.** “Lần đo đầu tiên, nhóm nạp cả hai bên cùng lúc. Thời gian chờ của API nhảy từ 54 đến 94 mili giây giữa các vòng. Bộ nhớ GPU gần như đầy. Nhóm đổi cách đo, mỗi lúc chỉ nạp một bên, thì khoảng này còn 48 đến 51. Phiên cũ vẫn được giữ trong repo.”

**Mở terminal, chạy lệnh sau.** Đây là phần cho thấy phép đo và log.

```sh
npm run measure -- --replay results/bench-laptop-1798284097237-de031690
```

“Lệnh này đọc lại log gốc, tính lại từng số và so với kết quả đã lưu. Ai cũng chạy được, không cần GPU. Để đo mới, thay replay bằng laptop.” Nên quay thêm vài giây lúc `--laptop` đang chạy, rồi tăng tốc đoạn đó.

## Bảo An

**Demo.** Mở `npm run dev`. Lượt đầu sau khi nạp luôn chậm vài giây, nên **chạy một lượt nháp trước rồi mới quay lượt thứ hai**. Chỉ vào tên GPU ở góc phải, thời gian nạp, TTFT và tốc độ. Giữ cửa sổ Chrome ở trước trong lúc chạy. Nói rõ đây là bản minh họa trên máy đang quay, số chính thức nằm trong log.

**Trang 4.** “Có một điều dễ bỏ sót. Laptop này có hai GPU. Trang web xin GPU hiệu năng cao, nhưng Chrome trên Windows bỏ qua yêu cầu đó và dùng GPU Intel. Khi đó người dùng chờ khoảng 216 mili giây và chỉ nhận khoảng 17 đến 18 token mỗi giây. Ép Chrome dùng card NVIDIA thì còn 91 mili giây và 37 token mỗi giây. Nếu không kiểm tra, nhóm đã so nhầm hai GPU khác nhau.”

## Gia An

**Trang 5.** “Sau khi mô hình sẵn sàng, người dùng phải chờ bao lâu để thấy câu trả lời bắt đầu? Với API CUDA là 48 mili giây, còn với WebGPU là 91 mili giây, lâu hơn khoảng 43 mili giây. Sau token đầu tiên, tốc độ giảm từ khoảng 63 xuống 37 token mỗi giây, tức giảm khoảng 41 phần trăm.

Mỗi vòng, nhóm lấy trung vị của 10 câu hỏi, rồi lấy trung vị của 5 vòng. Trong ngoặc là vòng thấp nhất và cao nhất. Nhóm đo lại ngay sau đó, cả bốn số đều nằm trong khoảng của phiên đầu. WebGPU chậm hơn ở cả 100 cặp câu trả lời.”

**Trang 6.** “Để có được kết quả ổn định đó, nhóm phải sửa một lỗi đo. Trong năm phiên trước, WebGPU lúc được 32, lúc chỉ 12 token mỗi giây. Hóa ra là do cửa sổ. Nhóm giữ nguyên mọi thứ, chỉ đổi Chrome ra trước rồi ra sau cửa sổ khác. Ở trước, WebGPU đạt gần 37 token mỗi giây. Nằm sau thì còn khoảng 12, và xung của card cũng tụt theo. Người dùng thường nhìn vào trang khi chờ, nên nhóm giữ Chrome ở trước trong phép đo chính.”

**Trang 7.** “Nếu vừa mở ứng dụng thì còn phải chờ nạp mô hình. API mất gần 5 giây, Chrome mất gần 18 giây. Câu hỏi đầu tiên sau đó trên WebGPU còn phải chờ khoảng 1,9 giây. API chỉ khoảng 0,1 giây, nhưng nó đã tự chạy thử lúc khởi động nên đừng so thẳng hai số này. Từ câu thứ hai, WebGPU mới nhanh trở lại. Nhóm chưa đo thời gian tải qua Internet. Về RAM, hai khoảng đo chồng nhau nên chưa thể nói bên nào tốn hơn.”

**Trang 8.** “Cả hai cách đều giữ câu hỏi trên máy. WebGPU phù hợp khi muốn mở trình duyệt là dùng được, không cần cài Python và CUDA. Nếu hỏi nhiều câu liên tiếp thì chỉ cần nạp mô hình một lần. Không nên dùng nếu chỉ hỏi một câu, nếu người dùng hay chuyển cửa sổ trong lúc chờ, hoặc khi đã có CUDA và cần phản hồi nhanh.

Nhóm mới thử một mô hình nhỏ trên một laptop với 10 câu hỏi ngắn. Trước khi triển khai, hãy kiểm tra GPU mà trình duyệt thực sự chọn và chuẩn bị phương án dự phòng cho máy ít RAM hoặc thiếu WebGPU.”

## Tạo lại slide và ghép video

Slide lấy số trực tiếp từ log sau khi replay khớp. Dùng môi trường Python trong [README](../README.md#2-đo-lại-a-và-b-windows-gpu-nvidia).

```powershell
& $env:B1_PYTHON tools/slides.py
& $env:B1_PYTHON tools/assemble.py ../talk.mp4 ../nhat-dat.mp4 ../bao-an.mp4 ../gia-an.mp4
```

Công cụ ghép cần FFmpeg có ffprobe, libx264 và AAC trên PATH. Nó chuẩn hóa video 1080p 30 fps, từ chối ghi đè và dừng nếu tổng quá 480 giây. Đặt video ngoài thư mục Git.

Trước khi nộp, xem toàn bộ bản ghép để kiểm tra tiếng, thứ tự và đủ ba người nói. Sau khi chia sẻ video bằng liên kết, mở thử trong cửa sổ riêng tư, rồi ghi URL vào `TALK.md`.
