# Phương án phụ: API trên Modal

Nhóm chưa chạy phương án này và không dùng nó trong [báo cáo](../REPORT.md). Đối chứng chính là API CUDA trên laptop, xem [README](../README.md).

**Chỉ thực hiện trên workspace nhóm sở hữu, sau khi được duyệt chi phí.** Phần này chưa chạy trên Modal. Replay và thử GPU laptop trong [README](../README.md) không dùng dịch vụ này.

## Trước khi khởi động

1. Vào Usage & Billing, kiểm tra đúng workspace, gói, ngày kết thúc chu kỳ, credit còn dùng được và phương thức thanh toán. Ghi số dư, thời điểm và mức sử dụng trước thử nghiệm. Không lưu ảnh chứa thông tin thanh toán. [Billing](https://modal.com/docs/guide/billing) mô tả việc tự động thu phần phí còn lại sau credit.
2. Nhờ chủ workspace xác nhận [spend limit](https://modal.com/docs/guide/budgets) sau credit bằng 0 USD, và tổng hạn mức sử dụng trước credit đủ cho phiên này. Nếu không thể đặt hoặc xác minh các điều kiện đó thì dừng. Không thay đổi hạn mức chung khi chưa được chủ workspace đồng ý. Kiểm tra lại trước mỗi lần chạy lại.
3. Theo [bảng giá Modal](https://modal.com/pricing) đọc ngày 21/12/2026, dự toán cho 1.800 giây liên tục là `1800 × (0,000150 + 2 × 0,0000131 + 8 × 0,00000222) = 0,349128 USD` với một T4, hai lõi CPU và 8 GiB RAM. Đây là phép tính cho tài nguyên nêu trên. Xây image, lưu trữ, lưu lượng, thời gian khởi động và các phiên chạy thêm có thể phát sinh chi phí khác. Kiểm tra lại giá khi chạy. Nhóm dự phòng ít nhất 1 USD credit khả dụng mỗi phiên. Biến môi trường chỉ ghi nhận xác nhận của người chạy, không truy vấn số dư.
4. Một mã ngân sách dùng chung tối đa 64 lượt inference đã nhận, gồm 2 thử, 2 làm nóng, 50 chính thức và 10 dự phòng cho lỗi, khởi động lại hoặc chạy lại. Giữ nguyên mã khi khởi động lại. Bộ đếm dùng [Modal Dict](https://modal.com/docs/reference/modal.Dict) qua các container. Một lượt đã cấp số vẫn được tính khi inference lỗi. Nếu nhận 429, dừng và kiểm tra hạn mức. Khởi tạo container, yêu cầu lỗi và thời gian chờ vẫn có thể tốn tài nguyên dù không sinh token.
5. Cấu hình một container, tự thu hẹp khi nhàn rỗi, tối đa 90 giây xử lý một yêu cầu, 180 giây khởi động, không tự thử lại ở client. Chỉ dùng phiên [serve](https://modal.com/docs/reference/cli/serve) 30 phút. Giới hạn lượt gọi và timeout không bảo đảm số tiền thực trả. Theo dõi Usage & Billing cả khi chạy và khi đã dừng.

## Khởi động và gửi hai prompt

Dùng Windows PowerShell 5.1 hoặc PowerShell 7 và môi trường Python theo README. Máy dùng Modal chỉ cần cài `modal==1.7.1` trong môi trường này. Đăng nhập bằng CLI chính thức với tài khoản riêng và tạo [Proxy Token](https://modal.com/docs/guide/webhook-proxy-auth) cho dịch vụ. Giữ thông tin xác thực ngoài thư mục repo, cả khi nén ZIP kèm `.git`.

Trong terminal máy chủ, sau khi đã kiểm tra ngân sách, chạy từ gốc repo.

```powershell
$modal = "$env:TEMP/b1-qwen/env/Scripts/modal.exe"
& $modal setup
$env:B1_BUDGET_ID = Read-Host "Mã phiên chung, chỉ chữ, số, dấu - hoặc _"
$env:B1_CREDIT_USD = Read-Host "Số USD credit khả dụng, dùng dấu chấm thập phân"
$env:B1_ZERO_SPEND_CONFIRMED = Read-Host "Nhập yes khi đã xác minh spend limit 0 USD"
& $modal serve --timeout 1800 -m src.cloud.modal_app
```

Đợi CLI in URL. Mở terminal thứ hai trên laptop đo. Chỉ nhập URL HTTPS của chính dịch vụ vừa tạo, kết thúc bằng `.modal.run/generate`. Token dùng ở đây là cặp Proxy Token, khác thông tin đăng nhập CLI. Không đưa hai biến proxy vào mã giao diện hoặc biến môi trường có tiền tố công khai.

```powershell
$env:B1_CREDIT_USD = Read-Host "Credit khả dụng hiện tại (USD)"
$env:B1_ZERO_SPEND_CONFIRMED = Read-Host "Nhập yes sau khi kiểm tra lại spend limit 0 USD"
$env:B1_ENDPOINT = Read-Host "URL đầy đủ gồm /generate"
$env:B1_PROXY_KEY = [Net.NetworkCredential]::new("", (Read-Host "Proxy Token ID" -AsSecureString)).Password
$env:B1_PROXY_SECRET = [Net.NetworkCredential]::new("", (Read-Host "Proxy Token Secret" -AsSecureString)).Password
try {
  npm run measure -- --cloud
} finally {
  Remove-Item Env:B1_PROXY_KEY, Env:B1_PROXY_SECRET -ErrorAction SilentlyContinue
}
```

Lượt gọi đầu có thể phải chờ container khởi động. Máy chủ cho phép tối đa 180 giây, còn client dừng sau 120 giây. Nếu lệnh thử báo `timeout`, xem log ở terminal máy chủ, đợi container sẵn sàng rồi chạy lại. Chỉ mở phiên `--ab` ngay sau khi `--cloud` thành công, vì container có thể tắt sau 60 giây nhàn rỗi. Hai lượt thử này cộng với 54 lượt A là 56, vẫn dưới hạn mức 64.

Nhấn Ctrl+C ở terminal máy chủ ngay khi xong. Kiểm tra ứng dụng đã dừng, đối chiếu usage theo ứng dụng, credit đã trừ, phí ngoài credit, thời gian và mã lỗi. Nếu hóa đơn chưa cập nhật, ghi trạng thái chờ. Không suy ra chi phí thực từ TTFT.

## Giao diện cho bộ chạy A/B

- `capture({id, prompt})` chạy ở Node, một yêu cầu tại một thời điểm. Lưu object trả về **trước** khi xử lý tiếp, kể cả khi có `error`. Đặt tên tệp theo mã lượt, vòng, phương án và lần thử. Lỗi HTTP chỉ lưu mã trạng thái để tránh ghi nội dung lỗi từ proxy. Với SSE, `chunks[].base64` là byte thân phản hồi từng lần đọc, `at_ms` là thời điểm nhận theo cùng đồng hồ với `sent_ms`. Dùng `events(raw)` để đọc từng sự kiện đã ghép đủ byte.
- `meta` có GPU, driver, phiên bản, ID container, số lượt, SHA-256, tham số, ID đầu vào và `probe_ops` từ prefill và một bước decode. `init_s` là thời gian khởi tạo engine, không bao quát toàn bộ quá trình cấp máy. `cold_start` chỉ đánh dấu yêu cầu đầu trong tiến trình. Tách lượt này, mọi thay đổi container và hai lượt làm nóng khỏi tổng hợp chính.
- `token` có một ID và phần chữ `delta` có thể rỗng khi thiếu byte UTF-8. `done` có toàn văn, tổng ID và lý do dừng. `summarize(raw)` tính TTFT và tốc độ từ các ID nhận được. Kiểm tra `error`, `speed_unavailable` và trạng thái container trước khi chọn mẫu. Không cộng số chunk hoặc đếm từ.
- Dùng [cấu hình chung](../src/cloud/model.json) ở cả hai phía. Một tin nhắn role user, `add_generation_prompt=true`, không thêm special token lần nữa. Kiểm tra SHA-256 thực tế và dãy ID cho cả hai prompt. Trên trình duyệt ghi riêng tải mới, đọc từ cache và dùng lại model đang nằm trong bộ nhớ. Đối chiếu Network và Cache Storage của trình duyệt, ghi lần tải và backend thực tế. Không suy ra cache hit từ thời gian nhanh.
- Khi ghép vào bộ đo, giữ cùng ranh giới thời gian ở hai bên. Client Node hiện đo từ lúc gọi fetch đến khi nhận được sự kiện. Nếu demo thêm proxy hoặc chuyển tiếp đến giao diện, ghi cả chi phí đó và xác định lại mốc đo chung trước khi so sánh.

Tài liệu Modal đọc ngày 21/12/2026 gồm các liên kết trên cùng [ASGI](https://modal.com/docs/guide/webhooks), [streaming](https://modal.com/docs/guide/streaming-endpoints) và [giới hạn container](https://modal.com/docs/guide/scale).
