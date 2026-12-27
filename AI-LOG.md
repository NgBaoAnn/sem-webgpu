# Nhật ký AI · WebGPU và API CUDA

## Bảo An · Codex

- Công việc hỗ trợ gồm cấu hình Transformers.js, tải và kiểm tra trọng số Qwen q4, demo, probe Chrome và kiểm thử phép đo.
- Changed — Khi đề xuất model, Codex đưa ví dụ gọi pipeline chỉ trả văn bản cuối. Đối chiếu với yêu cầu TTFT cho thấy thiếu timestamp. Bản triển khai ghi ID tại token callback, tách callback hiển thị chữ.
- Lỗi đã kiểm chứng — Codex tắt tải từ xa nhưng quên bật `env.allowLocalModels` trên trình duyệt. Chrome báo lỗi đọc `tokenizer_class` dù máy chủ trả HTTP 200 cho tokenizer_config.json. Sau khi bật cờ này, chạy lại với prompt “test” đã trả đúng chat template Qwen gồm các vai system, user và assistant.

## Nhật Đạt, 21/12/2026

**Công cụ và phạm vi.** OpenAI Codex hỗ trợ đọc đề, viết API FastAPI và phần cấu hình Modal, kiểm tra CUDA, lưu SSE, replay, kiểm thử, viết báo cáo, slide và công cụ ghép. Các lượt inference thử dùng chính Qwen2.5-0.5B-Instruct q4 trên GPU laptop.

**Changed.** Bản đầu của Codex trong `summarize` tin vào trường `error` do client ghi. Khi thử một log có HTTP 500, không có trường `error` và vẫn có đủ meta, token, done, replay cho số đo hợp lệ. Lệnh `node --test --test-name-pattern="reject broken"` thất bại tại `assert.ok(result.error)`. Đã kiểm tra `raw.http` trước khi đọc sự kiện, loại mẫu lỗi và chạy lại [test hồi quy](test/cloud.test.mjs). Đây là log giả lập dành riêng cho kiểm thử.

**Changed.** Bản đầu chỉ lưu mã Git HEAD. Khi xem [environment.json](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/environment.json), HEAD vẫn là commit kế hoạch chưa chứa mã chạy. Đã bổ sung cờ `dirty` cho lần thử và tự động kiểm tra trạng thái mã trong [các lần chạy tiếp theo](src/cloud/measure.mjs). Cần commit mã đo trước đợt chính thức.

**Rejected.** Loại bỏ cách dùng nguyên mặc định của model. Khi đọc [generation_config.json](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/blob/main/generation_config.json) thấy lấy mẫu ngẫu nhiên và phạt lặp 1,1. [Cấu hình nhóm](src/cloud/model.json) đặt greedy và hệ số 1,0 để khớp argmax, giữ cả hai mã EOS. Đối chiếu [tokenizer JS](tools/check-tokenizer.mjs) với hai log Python cho thấy toàn bộ ID đầu vào khớp và giải mã đầu ra trùng văn bản gốc.

**Lỗi đầu ra thực tế.** Với câu hỏi 2 + 2 trong [check-en](results/loopback-2026-12-21T14-17-19.610Z-e9485a70/raw/check-en.json), Qwen trả lời 3. Kiểm tra bằng phép cộng và chạy riêng bước đầu bằng ONNX trên CPU cũng thấy mô hình chọn ID 18. Giữ nguyên dữ liệu, không dùng nội dung sinh làm nguồn và không tính tốc độ từ một token. Chưa chạy trên Modal hay xác nhận cache WebGPU.

**Changed khi tích hợp.** Công cụ đối chiếu đầu tiên của Codex dùng Transformers.js 3.8.1 và giả định kết quả áp dụng chat template là một mảng. Khi chạy với bản 4.3.2 trong package-lock của nhóm, kiểm thử báo nhận object chứa cả input_ids và attention_mask. Đã sửa để dùng đúng hai bước như [mã WebGPU](src/local/index.js), sau đó kiểm tra lại cả bốn prompt với 4.3.2. [Hai prompt chung](results/loopback-2026-12-21T14-27-59.116Z-ccc27de9/raw) có dãy ID đầu vào và đầu ra trùng log Chrome.

## Nhật Đạt, 25/12/2026

**Công cụ và phạm vi.** Claude Code hỗ trợ đọc lại đề, chạy kiểm thử trên Windows, rà mã Modal ngoại tuyến và sửa hướng dẫn.

**Lỗi và cách phát hiện.** Sau khi kéo bản có benchmark WebGPU về Windows, `npm run measure -- --replay` báo `Replay differs` và 1/16 test thất bại, dù log không đổi. `git ls-files --eol` cho thấy Git đã đổi LF thành CRLF trong `chart.svg`, còn [replay](src/benchmark/run.mjs) so từng byte. Trong một bản clone tạm, chỉ đổi tệp này về LF thì replay khớp.

**Changed.** Thêm [.gitattributes](.gitattributes) để mọi bản clone dùng LF, giữ nguyên phép so chặt của replay. Clone mới trên Windows với `core.autocrlf=true` qua đủ 16 test. Sửa [hướng dẫn Modal](docs/modal.md) vì bản cũ dùng `Read-Host -MaskInput`, tham số không có trong Windows PowerShell 5.1. Bổ sung bước đánh thức container vì client chỉ chờ 120 giây trong khi máy chủ cho phép khởi động 180 giây.

**Đo sai thứ cần đo.** Bản đầu của Claude nạp API CUDA và WebGPU cùng lúc rồi gửi xen kẽ. Phép thử chạy trọn vẹn, không báo lỗi. Khi đọc [log](results/trials/bench-laptop-1798172558345-54cf9107/environment.json) thấy hai bên chiếm khoảng 2.521 và 1.599 MB, gần hết card 4 GB, và TTFT của A dao động 53,74–93,90 ms giữa các vòng. Đã đổi sang mỗi lúc một engine, tiến trình mới mỗi vòng. Phiên chính còn 47,46–48,45 ms.

**Kiểm tra giả định về GPU.** Mã demo có sẵn chỉ kiểm tra adapter không phải bản giả lập. Khi in `adapter.info` trên laptop hai GPU, Chrome trả về Intel dù trang xin `high-performance`. [Tài liệu Chrome](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) xác nhận tùy chọn này không có tác dụng trên Windows. Bộ đo nay dừng nếu không phải GPU NVIDIA, và nhóm đo thêm một phiên với GPU mặc định.

**Phiên chính thức đầu tiên bị dừng.** Ở vòng 5, Chrome hết giờ khi mở trang tại 127.0.0.1. Thử riêng cho thấy Node nhận trang trong 57 ms còn Chrome treo, và hết treo khi thêm `--no-proxy-server`. Đã thêm cờ này, giữ [log bị dừng](results/interrupted/bench-laptop-1798173510097-7dd36adb) và đo lại từ đầu, không ghép hai phiên.

**Rejected.** Không dùng 50 lượt trên Apple M2 làm bên B cho API trên RTX 3050 Ti vì khác máy. Không kết luận WebGPU tốn RAM hơn, dù trung vị cao hơn, vì khoảng min–max của hai bên chồng nhau.

## Gia An (bingsu), 21–22/12/2026

**Công cụ và phạm vi.** OpenAI Codex hỗ trợ đọc rubric, xây bộ prompt, điều phối các lượt đo, kiểm tra replay, tính trung vị, vẽ biểu đồ, tổng hợp báo cáo và chuẩn bị slide.

**Changed.** Bản đầu dùng `execFileSync("ps", ...)` để lấy RSS. Đọc lại [vòng lấy mẫu](src/benchmark/memory.mjs) cho thấy nó có thể chặn luồng Node đang ghi mốc nhận token. Đã chuyển sang `execFile` bất đồng bộ. Phiên đầu dừng thủ công sau 28 lượt đo, giữ trong [thư mục riêng](results/interrupted/bench-local-1797867259349-a5759f18). Phiên sau chạy lại từ đầu, không nối hai phiên hay chọn vòng nhanh hơn.

**Lỗi và cách phát hiện.** Khi chạy `node --test test/benchmark.test.mjs`, 4/5 test mới thất bại. Test sai ID trả về `invalid_callback` trước khi tới bước so ID. Mã giả lập của Codex dùng `Number(id.slice(1))` cho cả `trial-1`, tạo NaN ở timestamp. Chỉ chuyển hậu tố số cho p01–p10 trong vòng đo, giữ nguyên kiểm tra timestamp của bộ đo. Cả 5 test sau đó đều qua. Hai test bổ sung kiểm tra hết hạn mức và replay A/B. Test replay dùng thư mục tạm tự dọn sau khi chạy, không đưa dữ liệu giả lập vào results/.

**Rejected.** Không dùng tốc độ API 127.0.0.1 trên RTX 3050 Ti làm số A của Modal. Đối chiếu trường deployment, hệ điều hành và GPU trong log cho thấy đó là phép kiểm tra trên máy khác. Chỉ dùng hai prompt chung để kiểm tra ID và cách đếm.

## Gia An (bingsu), 25/12/2026

**Công cụ và phạm vi.** OpenAI Codex hỗ trợ replay trên macOS, tính lại từ log SSE và WebGPU bằng Python, đối chiếu báo cáo, slide và lời thoại với hai phiên A/B, phiên Intel và phiên thử nạp đồng thời hai engine.

**Lỗi và cách phát hiện.** Bản báo cáo cũ gán toàn bộ 1,81 ms chênh lệch TTFT cho chiều Chrome gửi về Node. Đối chiếu mốc gửi lệnh ở Node với thời gian đo bên trong Chrome cho thấy hai khoảng bắt đầu ở các điểm khác nhau. Đã ghi rõ chênh lệch bao gồm cả hai chiều.

**Changed.** Bổ sung [kiểm thử](test/evidence.test.mjs) ghép đúng vòng và prompt của hai phiên A/B, kiểm tra mẫu nhận nhiều token cùng lúc và tính lại khoảng TTFT của phiên thử trên slide 3. Ghi rõ 786 MB được truyền từ localhost trong lúc nạp model.

**Rejected.** Không loại [p08 vòng 2](results/bench-laptop-1798174435406-41811f21/raw/046-measure-2-A-p08.json) chỉ vì có hai ID nhận cùng lúc. Giải mã log SSE cho thấy cả hai nằm giữa luồng, tách biệt với token đầu và cuối dùng để tính tốc độ.

## Gia An (bingsu), 25/12/2026 · Kiểm tra kết luận

**Công cụ và phạm vi.** OpenAI Codex hỗ trợ đối chiếu hai phiên A/B và phiên Intel từ log gốc, kiểm tra tài liệu chính thức và bổ sung lệnh `npm run evidence`. Đã đối chiếu `dist.integrity` của ONNX Runtime Web trên npm với [tệp khóa](package-lock.json).

**Changed.** Tính thời gian từ khi gửi đến ID nội dung cuối bằng hai mốc của từng lượt. Đoạn [phân tích](scripts/evidence.mjs) tính lại trung vị theo vòng cho p03–p10 ở cả hai bên để kiểm tra ảnh hưởng của hai prompt đầu. Vẫn giữ đủ 10 prompt cho kết quả chính.

**Rejected.** Không quy tốc độ thấp trên Intel cho việc chuyển token về Node. Trong [kết quả đối chiếu](results/laptop-comparison.json), hai dãy trung vị từng vòng của Chrome và Node khớp khi làm tròn đến hai chữ số thập phân. Chưa có số liệu để kết luận nguyên nhân. Cũng không suy ra bản DLL CUDA thực nạp từ phiên bản gói cài đặt.

## Nhật Đạt, 25/12/2026 · Rà soát trước khi nộp

**Công cụ và phạm vi.** Claude Code hỗ trợ tính lại toàn bộ số trong báo cáo bằng một đoạn Python riêng không dùng mã của nhóm, mở từng nguồn, chạy lại từ clone mới và thử trang demo.

**Bỏ sót và cách phát hiện.** Báo cáo do AI hỗ trợ viết loại các lượt làm nóng khỏi thống kê nhưng không nói lượt đầu chậm đến đâu. Khi thử demo, lượt đầu hiện TTFT hơn 6 giây lúc máy đang bận cài gói. Đối chiếu các dòng `warmup` trong [summary.json](results/bench-laptop-1798174435406-41811f21/summary.json) cho thấy WebGPU cần 2.766,44 ms ở lượt đầu, API CUDA cần 87,07 ms. Đã thêm vào bảng kết quả, slide 6, khuyến nghị và [phép tính từ log](scripts/evidence.mjs).

**So sánh sai của chính bản sửa đó.** Claude ghi B chậm hơn A 2.679,37 ms ở lượt đầu. Đọc lại [engine.py](src/cloud/engine.py) thấy API đã sinh 2 token lúc khởi động để kiểm tra CUDA, nên lượt đầu của A không còn lạnh. Đã bỏ phép trừ, ghi rõ khác biệt và thêm thời gian khâu kiểm tra (1,25 s gồm cả SHA-256).

**Sửa một phát biểu sai về phiên bản.** Bản nháp trước của Claude ghi ONNX Runtime 1.23 cần CUDA 12.8, chỉ dựa vào bảng trong tài liệu. Chạy `ort.print_debug_info()` thì [gói 1.23.2 báo](results/cuda-runtime.txt) được dựng với CUDA 12.2 và nạp đúng các DLL 12.4 đã ghim. Báo cáo nay ghi cả hai nguồn.

**Rejected.** Không đưa lượt đầu vào trung vị chính, vì mỗi vòng chỉ có một lượt như vậy và nó đo việc khởi động. Để thành một hàng riêng.

**Kết luận quá chắc từ hai phiên gần nhau.** Báo cáo cũ nói WebGPU sinh chậm hơn 46,6% và phiên đo lại khớp, nhưng hai phiên chỉ cách nhau 11 phút. Khi chạy lại từ clone mới lúc 21:43, API CUDA còn 26,69 token/s và WebGPU đạt 30,79. Claude đoán do môi trường Python mới, nhưng chạy lại bằng môi trường cũ cũng chậm như vậy, nên loại giả thuyết này. `nvidia-smi` cho thấy card đổi mức hoạt động trong lúc chạy. Đã thêm [ghi xung GPU](src/benchmark/memory.mjs) vào bộ đo, chạy thêm [một phiên](results/bench-laptop-1798210728410-70326e45/summary.json), giữ cả phiên bất lợi và sửa kết luận: chỉ TTFT là nhất quán ở 200/200 cặp.

## Rà soát độ tái lập · Codex

**Changed.** Codex bổ sung [phép so giữa các phiên](src/benchmark/comparison.mjs), cập nhật báo cáo và slide. Khi rà diff, phát hiện bản sửa đầu trả về `summary` trước khi đặt mã lỗi cho replay chưa hoàn tất. Đã đưa `return` xuống sau bước kiểm tra. [Kiểm thử](test/evidence.test.mjs) còn kiểm tra giá trị vượt biên rất nhỏ trước khi làm tròn và không cho thêm phiên mới vào bốn phiên tham chiếu.

**Rejected.** Không dùng việc replay khớp làm bằng chứng rằng đo mới sẽ khớp. Chỉ 3/12 trung vị đo lại nằm trong khoảng phiên đầu. Đã giữ cả phiên đảo chiều và dùng phiên thử cũ có mã chưa commit để kiểm tra lệnh so sánh, không đưa phiên thử vào bảng kết quả. Không chạy CUDA mới trong lần rà soát này.

## Nhật Đạt, 26/12/2026

**Công cụ và phạm vi.** Claude Code hỗ trợ đo phiên CUDA mới trên laptop, tìm nguyên nhân WebGPU dao động, sửa bộ đo và cập nhật báo cáo, slide, lời thoại.

**Benchmark đo sai điều kiện.** Phiên mới cho CUDA 61,31 token/s, khớp các phiên trưa 25/12, nhưng WebGPU chỉ 12,39 token/s. Log xung GPU của [phiên này](results/bench-laptop-1798282694779-b43d7c90/environment.json) cho thấy card chạy 1.957 MHz khi phục vụ CUDA và 660 MHz khi phục vụ Chrome. Trước đó Claude nghiêng về giả thuyết driver tự hạ xung. Khi chỉ đổi thứ tự cửa sổ, tốc độ đổi theo ở cả ba lần: 36,79 token/s khi Chrome ở trước, 12,33 khi nằm sau. Bộ đo do AI viết đã không kiểm tra điều kiện này trong năm phiên A/B.

**Changed.** Bộ đo [đưa Chrome lên trước](src/benchmark/window.mjs) và ghi lại thứ tự cửa sổ ở từng lượt. [Phép thử cửa sổ](scripts/window-focus.mjs) lưu [log riêng](results/window-focus-1798283543169.json). Đo lại hai phiên A/B ([18:21](results/bench-laptop-1798284097237-de031690/summary.json), [18:27](results/bench-laptop-1798284477803-1cc46d1d/summary.json)) và [phiên Intel](results/bench-local-1798284919112-eccb2347/summary.json) từ đầu. Khoảng tham chiếu cho phiên mới đổi từ bốn phiên cũ sang 10 vòng của hai phiên này.

**Rejected.** Không sửa hay làm đẹp số của các phiên cũ, và không xóa chúng. Không dùng cửa sổ để giải thích phiên 21:43, vì CUDA chậm ở đó mà không chạy trong Chrome. Giữ cả 4 lượt ở phiên 18:21 mà Chrome không còn ở trước khi kết thúc.

## Nhật Đạt, 27/12/2026

**Công cụ và phạm vi.** Claude Code hỗ trợ đối chiếu bộ slide mới với báo cáo và log, kiểm tra bản ghi và hoàn tất hồ sơ nộp.

**Changed.** Slide 2 ghi API CUDA gửi kết quả “về trình duyệt”. Đối chiếu với [cách đo](REPORT.md#cách-đo) và [mã client](src/cloud/stream.mjs) cho thấy API gửi từng token về chương trình đo chạy bằng Node. Đã sửa [nguồn slide](deck/slides.md) và xuất lại trước khi quay.
