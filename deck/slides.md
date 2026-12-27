---
theme: default
title: WebGPU và API CUDA trên cùng một laptop
colorSchema: light
fonts:
  provider: none
defaults:
  layout: default
  class: results
class: method opener
transition: fade
---

# Chạy AI trong Chrome<br>chậm hơn bao nhiêu?

Nhóm so sánh WebGPU với API CUDA trên cùng một laptop.

<footer>Seminar B1　 /　 Nhật Đạt, Bảo An và Gia An</footer>

<!-- Từ lúc gửi câu hỏi, bao lâu thì câu trả lời xuất hiện? Sau đó chữ hiện nhanh thế nào? -->

---
class: method
---

# Hai cách chạy cùng một mô hình

Qwen2.5-0.5B Instruct q4 trên NVIDIA RTX 3050 Ti

<div class="pairs">
  <div><b>API CUDA</b>Python chạy mô hình trên máy và gửi từng token về chương trình đo.</div>
  <div><b>WebGPU</b>Chrome chạy mô hình trực tiếp trên GPU của máy.</div>
</div>

<footer>Với 10 câu hỏi qua 5 vòng đo, cả 50 cặp câu trả lời đều khớp từng token.</footer>

<!-- Cùng trọng số, cách chọn token và giới hạn 128 token. Đổi thứ tự hai bên giữa các vòng. -->

---
class: method
---

# Nạp từng bên giúp số đo ổn định hơn

Thời gian API CUDA trả về token đầu tiên qua 5 vòng đo

<Study />

<footer>Khi nhóm nạp cả hai cùng lúc, bộ nhớ GPU 4 GB gần đầy.</footer>

<!-- Mở terminal để chạy replay. So sánh phiên thử 54cf9107 và phiên chính de031690. -->

---
class: demo opener
---

# Chrome đang dùng<br>GPU nào?

Token Lab chạy Qwen trực tiếp trong trình duyệt.

<footer>Chú ý thời gian chờ token đầu tiên và số token sinh ra mỗi giây.</footer>

<!-- Chuyển sang Token Lab, chỉ tên GPU rồi bấm Chạy thử. Số trên máy demo chỉ để minh họa. -->

---
class: demo
---

# Chrome chọn Intel theo mặc định

Trên laptop của nhóm, WebGPU chạy nhanh hơn với card NVIDIA.

<Study gpu />

<footer>Nhóm chọn RTX 3050 Ti để WebGPU và CUDA dùng cùng một GPU.</footer>

<!-- Trung vị hai phiên riêng eccb2347 và de031690. Phiên Intel chỉ nạp một lần. -->

---
class: results opener
---

# Với WebGPU, người dùng<br>chờ thêm 43 ms

Thời gian từ lúc gửi câu hỏi đến token đầu tiên (TTFT)

<Comparison metric="wait" unit="ms" />

<footer>Trung vị và khoảng thấp nhất đến cao nhất của 5 vòng sau khi làm nóng.</footer>

<!-- Phiên de031690. Chênh lệch 42,82 ms. Mỗi vòng lấy trung vị 10 câu hỏi. -->

---

# Tốc độ sinh của WebGPU thấp hơn 41%

Tốc độ sinh sau khi có token đầu tiên

<Comparison metric="speed" unit="token/s" />

<footer>Trung vị và khoảng dao động qua 5 vòng. Lần đo lại cũng cho kết quả tương tự.</footer>

<!-- Tốc độ giảm 40,6%. Cả 100 cặp qua hai phiên de031690 và 1cc46d1d đều cùng chiều. -->

---

# Khi Chrome nằm sau cửa sổ khác

WebGPU chỉ còn khoảng một phần ba tốc độ ban đầu.

<Comparison metric="windows" unit="token/s" :labels="['Ở trước','Nằm sau']" />

<footer>Mỗi vị trí có 9 lượt thử cùng một câu hỏi. Khi đo chính thức, nhóm giữ Chrome ở trước.</footer>

<!-- Trung vị và khoảng dao động của 9 lượt mỗi trạng thái. Xem window_order trong laptop-comparison.json. -->

---

# WebGPU mất gần 18 giây để nạp mô hình

Thời gian nạp từ máy, chưa tính thời gian tải qua Internet

<Comparison metric="load" unit="giây" />

<footer>Sau khi nạp, WebGPU cần thêm 1,88 giây để trả về token đầu tiên của lượt đầu.</footer>

<!-- Trung vị và khoảng dao động của 5 lần nạp. API đã chạy thử khi khởi động. -->

---

# Khi nào nên dùng WebGPU?

Cả hai cách đều giữ câu hỏi trên máy người dùng.

<div class="pairs">
  <div><b>Chọn WebGPU</b>Khi muốn hỏi nhiều câu ngay trong Chrome mà không cần cài Python hay CUDA.</div>
  <div><b>Chọn API CUDA</b>Khi máy có GPU NVIDIA và bạn cần câu trả lời nhanh, nhất là khi chỉ hỏi một lần.</div>
</div>

<footer>Nhóm mới thử một mô hình nhỏ trên một laptop với 10 câu hỏi ngắn.</footer>

<!-- Kiểm tra GPU thực tế trước khi triển khai. Chuẩn bị phương án dự phòng nếu máy thiếu RAM hoặc WebGPU. -->
