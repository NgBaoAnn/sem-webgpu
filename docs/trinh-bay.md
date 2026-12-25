# Lời thoại và cách ghép video

Dùng chung [slides.pdf](../slides.pdf), 7 trang. Tổng khoảng 7 phút, giới hạn 8 phút. Mỗi người nói một phần.

| Người nói | Trang | Thời lượng |
|---|---|---:|
| Nhật Đạt | 1–3 và phần chạy lệnh | 2 phút 30 giây |
| Bảo An | Demo WebGPU và trang 4 | 2 phút |
| Gia An | 5–7 | 2 phút 30 giây |

## Nhật Đạt

**Trang 1.** “Nếu đưa một mô hình AI vào chạy ngay trong trình duyệt, người dùng phải chờ lâu hơn bao nhiêu? Nhóm mình so sánh cùng một mô hình trên cùng một laptop. Một bên chạy qua API dùng CUDA, một bên chạy trong Chrome bằng WebGPU. Hai số chính là thời gian chờ token đầu tiên, tính bằng mili giây, và tốc độ sinh sau đó, tính bằng token mỗi giây.”

**Trang 2.** “Hai bên dùng cùng card RTX 3050 Ti, cùng tệp trọng số, cùng 10 câu hỏi và cùng cách chọn token. Nhóm kiểm tra được cả 50 cặp câu trả lời giống nhau từng token. Vì vậy phần chênh lệch đến từ nơi chạy, không phải từ nội dung câu trả lời.”

**Trang 3.** “Lần đo đầu tiên, nhóm nạp cả hai bên cùng lúc. Thời gian chờ của API nhảy từ 54 đến 94 mili giây giữa các vòng. Bộ nhớ GPU gần như đầy. Nhóm đổi cách đo, mỗi lúc chỉ nạp một bên, thì khoảng này còn 47 đến 48. Phiên cũ vẫn được giữ trong repo.”

**Mở terminal, chạy lệnh sau.** Đây là phần cho thấy phép đo và log.

```sh
npm run measure -- --replay results/bench-laptop-1798174435406-41811f21
```

“Lệnh này đọc lại log gốc, tính lại từng số và so với kết quả đã lưu. Ai cũng chạy được, không cần GPU. Để đo mới, thay replay bằng laptop.” Nên quay thêm vài giây lúc `--laptop` đang chạy, rồi tăng tốc đoạn đó.

## Bảo An

**Demo.** Mở `npm run dev`, chạy một prompt, chỉ vào thời gian nạp, TTFT và tốc độ. Nói rõ đây là bản minh họa, số chính thức nằm trong log.

**Trang 4.** “Có một điều dễ bỏ sót. Laptop này có hai GPU. Trang web xin GPU hiệu năng cao, nhưng Chrome trên Windows bỏ qua yêu cầu đó và dùng GPU Intel. Khi đó người dùng chờ khoảng 227 mili giây và chỉ nhận khoảng 16 token mỗi giây. Ép Chrome dùng card NVIDIA thì còn 89 mili giây và 32 token mỗi giây. Nếu không kiểm tra, nhóm đã so nhầm hai GPU khác nhau.”

## Gia An

**Trang 5.** “Trên cùng card NVIDIA, WebGPU chờ lâu hơn khoảng 41 mili giây, tức tăng 86 phần trăm. Tốc độ giảm từ 60 xuống 32 token mỗi giây, tức giảm 47 phần trăm. Khoảng dao động qua 5 vòng của hai bên không chồng nhau.”

**Trang 6.** “Trước câu hỏi đầu tiên, Chrome cần gần 16 giây để nạp model đã có sẵn trên máy, còn API cần gần 5 giây. RAM của hai bên chồng khoảng nhau nên nhóm chưa kết luận. WebGPU dùng ít bộ nhớ GPU hơn.”

**Trang 7.** “Nên dùng WebGPU khi không muốn người dùng cài đặt gì, khi dữ liệu cần ở lại trên máy và khi họ hỏi nhiều lượt. Không nên dùng cho một câu hỏi duy nhất, máy ít RAM, hoặc khi cần tốc độ cao nhất. Đây là kết quả của một laptop và một model nhỏ. Hãy đo trên GPU mà người dùng thật sự có, và luôn có phương án dự phòng.”

## Tạo lại slide và ghép video

Slide lấy số trực tiếp từ log sau khi replay khớp. Dùng môi trường Python trong [README](../README.md#2-đo-lại-a-và-b-windows-gpu-nvidia).

```powershell
& $env:B1_PYTHON tools/slides.py
& $env:B1_PYTHON tools/assemble.py ../talk.mp4 ../nhat-dat.mp4 ../bao-an.mp4 ../gia-an.mp4
```

Công cụ ghép cần FFmpeg có ffprobe, libx264 và AAC trên PATH. Nó chuẩn hóa video 1080p 30 fps, từ chối ghi đè và dừng nếu tổng quá 480 giây. Đặt video ngoài thư mục Git.

Trước khi nộp, xem toàn bộ bản ghép để kiểm tra tiếng, thứ tự và đủ ba người nói. Sau khi chia sẻ video bằng liên kết, mở thử trong cửa sổ riêng tư, rồi ghi URL vào `TALK.md`.

[Ba trang trước đây của Gia An](gia-an.pdf) dùng riêng số liệu Apple M2, được giữ làm tư liệu và không nằm trong `slides.pdf`.
