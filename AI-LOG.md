# Nhật ký AI · WebGPU

## Bảo An · Codex

- Công việc hỗ trợ gồm cấu hình Transformers.js, tải và kiểm tra trọng số Qwen q4, demo, probe Chrome và kiểm thử phép đo.
- Changed — Khi đề xuất model, Codex đưa ví dụ gọi pipeline chỉ trả văn bản cuối. Đối chiếu với yêu cầu TTFT cho thấy thiếu timestamp. Bản triển khai ghi ID tại token callback, tách callback hiển thị chữ.
- Lỗi đã kiểm chứng — Codex tắt tải từ xa nhưng quên bật `env.allowLocalModels` trên trình duyệt. Chrome báo lỗi đọc `tokenizer_class` dù máy chủ trả HTTP 200 cho tokenizer_config.json. Sau khi bật cờ này, chạy lại với prompt “test” đã trả đúng chat template Qwen gồm các vai system, user và assistant.
