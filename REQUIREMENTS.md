# Yêu cầu seminar B1 · In-browser models on WebGPU

**CSC13114 · CQ2023/3 · Bảo An, Nhật Đạt, Gia An · 100 điểm · 7% điểm môn học**

Nhóm cần trả lời một câu hỏi về hiệu năng bằng phép đo người khác có thể chạy lại. Sản phẩm gồm mã nguồn, dữ liệu thực nghiệm, báo cáo ngắn và bài thuyết trình ghi hình. Sau khi nộp, nhóm còn phải kiểm tra bài của một nhóm khác.

Tài liệu này tổng hợp [đề tài B1](topic.md) và *SEMINAR — brief and rubric (CQ2023-3)*, trang 1–9. Xem [kế hoạch nhóm](KE_HOACH.md) để biết người phụ trách. Các mục ghi **Phương án nhóm** là lựa chọn triển khai của nhóm. Các mục ghi **Rubric** là yêu cầu hoặc tiêu chí chấm của môn học.

## 1. Câu hỏi nghiên cứu và phạm vi

**Phương án nhóm** · Qwen2.5-0.5B-Instruct q4 qua API CUDA cục bộ và WebGPU. Từ 25/12/2026, phương án này thay cho API trên Modal để không cần thẻ thanh toán và để hai bên dùng cùng GPU.

> Trên cùng một laptop, cùng GPU và tập prompt cố định, khi chuyển Qwen2.5-0.5B-Instruct q4 từ API cục bộ dùng CUDA sang chạy trong trình duyệt bằng WebGPU, thời gian nhận token đầu tiên (ms) và tốc độ sinh (token/s) thay đổi bao nhiêu, với chi phí tải mô hình (s) và bộ nhớ phía người dùng (MB) là bao nhiêu?

| Thành phần | Quy định cho phép so sánh |
|---|---|
| A · Đối chứng | API cục bộ bằng Python, FastAPI và ONNX Runtime với CUDA, trả kết quả theo luồng SSE tại 127.0.0.1. |
| B · Thay đổi | Trình duyệt chạy Transformers.js với `device: "webgpu"` và `dtype: "q4"`. |
| Biến thay đổi | Nơi thực thi, từ tiến trình CUDA ngoài trình duyệt sang WebGPU trong trình duyệt. |
| Giữ cố định | Laptop, GPU, hệ điều hành, trình duyệt, model, revision, tokenizer, mức lượng tử hóa, chat template, prompt, tham số sinh, giới hạn đầu ra và số yêu cầu đồng thời. |
| Ghi nhận riêng | GPU thực tế, phiên bản runtime, thời gian nạp, RAM, bộ nhớ GPU, nguồn điện và cache. |
| Phạm vi kết luận | So sánh trải nghiệm đầu cuối trên cấu hình đã đo. Chênh lệch gồm cả trình duyệt và backend GPU, không tách riêng từng lớp. Không kết luận về cloud. |

**Rubric · trang 1–2, 4, 6.** Đăng ký B1 bằng MSSV của nhóm trên sheet trước khi nộp. Nếu dòng đã có người, dùng dòng Extra với mã và tên đề tài. Nộp một nghiên cứu với câu hỏi, phép đo và số liệu riêng. Dẫn nguồn nếu dùng tài liệu của nhóm khác. Câu hỏi phải nêu thay đổi, chỉ số và đơn vị. Chỉ thay đổi yếu tố đang nghiên cứu và ghi các biến giữ cố định trong báo cáo.

B1 gợi ý đo thời gian tải, tốc độ sinh và bộ nhớ trên laptop thật. So sánh với cloud và đo TTFT là ví dụ trong đề tài, không bắt buộc. Nhóm có thể chọn một thư viện chạy local. Rubric không yêu cầu triển khai cả hai thư viện hoặc xây dashboard.

### 1.1. Cấu hình đã chọn và điều kiện chạy chính thức

- **Trọng số.** Cả hai phía dùng [onnx-community/Qwen2.5-0.5B-Instruct](https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/tree/main/onnx), tệp `onnx/model_q4.onnx`. Cố định cùng commit của model và lưu SHA-256 của tệp thực tế, tokenizer và cấu hình chat. Không trộn q4 với q4f16.
- **Sinh văn bản.** Dùng greedy decoding (`do_sample=false`), tối đa 128 token mới, cùng điều kiện dừng EOS và cùng cách thêm token đặc biệt. Ghi ID token đầu vào để đối chiếu sau khi áp dụng chat template.
- **Kiểm chứng bằng hai prompt.** So sánh checksum, ID đầu vào và cấu hình hai bên. Xác minh WebGPU và CUDA thực sự xử lý model, ghi nhận các phép toán chuyển sang CPU. Kiểm tra luồng token và cách đo phía client. Nếu có sai lệch, xử lý và chạy lại thử nghiệm trước khi thu số liệu chính thức.
- **Ngân sách.** Phương án cục bộ không gọi dịch vụ trả phí. Giới hạn chi phí chỉ áp dụng nếu nhóm dùng lại [API Modal](docs/modal.md).

Tài liệu triển khai gồm [Transformers.js q4 trên WebGPU](https://huggingface.co/docs/transformers.js/en/guides/dtypes) và [CUDA trong ONNX Runtime](https://onnxruntime.ai/docs/execution-providers/CUDA-ExecutionProvider.html).

## 2. Chức năng cần triển khai

**Phương án nhóm** áp dụng yêu cầu tái lập tại trang 4–7 của rubric.

| Mã | Chức năng | Điều kiện nghiệm thu |
|---|---|---|
| F01 | Kiểm tra môi trường | Ghi cấu hình máy, GPU, RAM, hệ điều hành, trình duyệt, thư viện, model và backend thực tế. Nếu WebGPU không khả dụng, báo lỗi rõ ràng và không ghi kết quả CPU dưới nhãn WebGPU. |
| F02 | Chạy local | Tải và khởi tạo model, hiển thị phản hồi theo luồng, ghi các mốc tải và sinh nội dung. Phân biệt lần tải mới, lần dùng cache và lần model đã sẵn sàng. |
| F03 | Chạy API đối chứng | Dùng cùng đầu vào và cấu hình sinh. Lưu phản hồi gốc, thời điểm nhận từng phần và lỗi. Xác nhận CUDA thực sự xử lý model. Không cần API key. |
| F04 | Demo | Chọn phương án, chạy một prompt và xem phản hồi cùng số đo hoặc log. Demo dùng cùng cách tính với lệnh đo. |
| F05 | Đo tự động | Sau các bước cài đặt trong README, một lệnh `npm run measure` chạy thí nghiệm, in số liệu và ghi dữ liệu từng lượt vào `results/`. Mỗi lần chạy có mã riêng để giữ nguyên log cũ. |
| F06 | Replay | `npm run measure -- --replay` đọc phản hồi và mốc thời gian đã lưu, tính lại số liệu mà không cần key, không gọi dịch vụ trả phí. Ghi rõ chế độ replay trong kết quả. |
| F07 | Tổng hợp | Xuất bảng theo prompt và phương án, số mẫu hợp lệ, lỗi, trung vị, độ phân tán, chênh lệch và biểu đồ. Truy được từng số tổng hợp về các lượt gốc. |

**Rubric · trang 4.** Tên lệnh do nhóm chọn. Nếu dùng API trả phí, bắt buộc giới hạn chi phí, lưu raw responses và hỗ trợ replay miễn phí. Chỉ thực hiện kiểm thử tải, thu thập tự động hoặc tạo lưu lượng thử nghiệm trên hệ thống nhóm sở hữu. Các lượt gọi API phục vụ nghiên cứu phải nằm trong phạm vi sử dụng được phép.

## 3. Phương pháp đo và dữ liệu

### 3.1. Định nghĩa chỉ số của nhóm

Dùng cùng một đồng hồ đơn điệu phía client cho từng lượt. Ghi mốc gửi yêu cầu sau khi model sẵn sàng. Bỏ qua sự kiện chỉ có metadata khi xác định nội dung đầu tiên.

| Chỉ số | Cách tính và đơn vị | Điều kiện diễn giải |
|---|---|---|
| Time to first token (TTFT) | Thời điểm nhận token nội dung đầu tiên trừ thời điểm gửi, tính bằng ms. | Bao gồm đường truyền khi gọi cloud. Nếu chỉ quan sát được cụm nội dung, ghi rõ thời gian đến cụm đầu tiên và dùng cùng định nghĩa ở hai bên. |
| Tốc độ sinh | Với N token đầu ra, tính (N − 1) / số giây từ token đầu đến token cuối, đơn vị token/s. | Cần N ≥ 2, khoảng thời gian dương và mốc token phù hợp. Không dùng số chunk làm số token. |
| Thời gian tải | Từ lúc bắt đầu tải hoặc khởi tạo đến khi model sẵn sàng, tính bằng s. | Ghi riêng trạng thái chưa có cache và đã có cache. Không gán 0 cho thời gian tải máy chủ không quan sát được. |
| Bộ nhớ phía client | Mức đỉnh quan sát được trong khoảng đo trừ mức nền trước khi tải, tính bằng MB. | Ghi công cụ, tiến trình, khoảng lấy mẫu và loại bộ nhớ. Tách RAM khỏi bộ nhớ GPU. Nếu chỉ đo RAM trình duyệt, chỉ kết luận về RAM đó. |

Nếu chỉ có timestamp theo chunk, chọn một định nghĩa chung khả thi cho cả hai bên trước khi thu số liệu. Ví dụ có thể đo tốc độ đầu cuối bằng tổng token đầu ra chia số giây từ lúc gửi đến khi nhận nội dung cuối. Khi đó phải đổi tên chỉ số trong câu hỏi, log, báo cáo và slide vì phép đo này bao gồm cả thời gian chờ đầu tiên.

### 3.2. Quy trình thực nghiệm

1. **Chốt cấu hình.** Lưu mã commit, phiên bản, cấu hình phần cứng, nguồn model, tập 10 prompt, tham số sinh và ngân sách. Dùng một yêu cầu tại một thời điểm, xóa lịch sử hội thoại giữa các mẫu độc lập.
2. **Tách chi phí khởi động.** Đo tải và bộ nhớ theo trạng thái đã định. Chạy 2 lượt làm nóng mỗi bên và loại khỏi thống kê. Mỗi vòng dùng tiến trình mới cho từng bên và chỉ giữ một engine trong bộ nhớ. Ghi số lần đo riêng cho từng trạng thái.
3. **Chạy đối chứng.** Dùng cùng prompt cho A và B, luân phiên thứ tự A/B giữa các vòng. Mục tiêu 5 vòng × 10 prompt × 2 phương án = 100 lượt inference hợp lệ. Lượt thử và lượt đo khởi động được lưu riêng.
4. **Xử lý lỗi.** Ghi timeout, lỗi API, thiếu mốc, đầu ra quá ngắn và lý do chạy lại. Giữ log gốc và báo cáo số mẫu hợp lệ theo từng chỉ số. Một lượt đủ dữ liệu TTFT vẫn có thể thiếu dữ liệu tốc độ. Không loại mẫu chỉ vì chạy chậm.
5. **Tổng hợp.** Với từng prompt và phương án, báo cáo trung vị và min–max qua 5 vòng. Để có số chính cho mỗi phương án, lấy trung vị 10 prompt trong từng vòng, sau đó lấy trung vị và min–max của 5 giá trị theo vòng. Ghi rõ nếu thiếu mẫu. Tính chênh lệch B − A cùng đơn vị, và 100 × (B − A) / A nếu A khác 0. TTFT thấp hơn và tốc độ cao hơn là tốt hơn.
6. **Diễn giải.** Nêu mức thay đổi, chi phí, điều kiện nên và không nên dùng, yếu tố có thể làm kết quả thay đổi. Kết quả không cải thiện vẫn có giá trị. Tránh suy rộng cho laptop, model hoặc mạng chưa đo.

**Rubric · trang 4, 6–7.** Chạy ít nhất 5 lần và báo cáo trung vị cùng độ phân tán. Nếu không thể đạt 5 lần, giải thích lý do và số lần thực tế. Mức điểm cao nhất cho khả năng tái lập yêu cầu đủ 5 lần. Số lượng 10 prompt, cách đảo thứ tự và min–max là lựa chọn của nhóm.

### 3.3. Dữ liệu tối thiểu để kiểm tra lại

| Đầu ra đề xuất | Nội dung cần lưu |
|---|---|
| `data/prompts.json` và cấu hình | ID và nội dung prompt, chat template, tham số sinh, giới hạn token, số vòng, thứ tự chạy. |
| `results/<run_id>/environment.json` | Máy, phần mềm, revision model, checksum, backend, commit dự án, chế độ đo, cache, cấu hình đo bộ nhớ và thông tin mạng có thể quan sát. |
| `results/<run_id>/raw/` | ID vòng, prompt, A/B, thời điểm gửi, các sự kiện gốc kèm timestamp, nội dung đầu ra, số token và cách đếm, thời gian tải, mẫu bộ nhớ, trạng thái và lỗi. |
| `results/<run_id>/summary.json` | Giá trị từng chỉ số, đơn vị, số mẫu, trung vị, min–max, chênh lệch và tham chiếu đến log nguồn. |

Chọn prompt có thể công khai. Tách thông tin xác thực khỏi dữ liệu phản hồi. Khi replay, dùng thời gian đã ghi trong log. Replay kiểm tra cách tính trên dữ liệu cũ, không chứng minh hiệu năng hiện tại của máy hoặc dịch vụ.

## 4. Kiểm tra nghiệm thu

- [ ] Clone repo công khai vào thư mục mới, làm đúng README và chạy một lệnh để nhận số liệu ở terminal cùng log mới trong `results/`.
- [ ] Đối chiếu SHA-256 của model q4, ID token đầu vào và tham số sinh giữa API CUDA và WebGPU. Kiểm tra backend, trạng thái cache và số lượt theo từng phương án.
- [ ] Tính tay một lượt mỗi bên từ log, đối chiếu TTFT, số token, tốc độ và đơn vị. Thử thêm trường hợp metadata đầu luồng, một chunk nhiều token, một token duy nhất và thời gian bằng 0.
- [ ] Chạy replay khi không có API key. Đối chiếu kết quả với bản tổng hợp gốc theo cùng quy tắc làm tròn và xác nhận không phát sinh yêu cầu trả phí.
- [ ] Đối chiếu lần đo mới với khoảng phân tán công bố. Điều tra và ghi lại khác biệt về máy, mạng, cache hoặc cấu hình nếu lệch. Rubric cho phép giảng viên dùng kết quả chạy lại để chấm nếu nằm ngoài khoảng đã báo cáo.
- [ ] Lần theo từng số liệu thực nghiệm trong báo cáo và slide đến log. Mở video bằng cửa sổ riêng tư, kiểm tra thời lượng và khả năng đọc số trên slide.
- [ ] Giải nén ZIP thử, kiểm tra có `.git`, đủ file, không có secret và tổng điểm trong tên file khớp bảng tự chấm.

## 5. Sản phẩm phải nộp

**Rubric · trang 4–8.** Dùng tiếng Việt hoặc tiếng Anh. Duy trì [repo GitHub công khai](https://github.com/NgBaoAnn/sem-webgpu) để nhóm khác clone và nộp một ZIP của repo gồm cả `.git`.

| Thành phần | Yêu cầu |
|---|---|
| `README.md` | Hướng dẫn từ clone mới tới lệnh đo, gồm môi trường, cài đặt, cấu hình, cách chạy, replay và nơi đọc kết quả. |
| Mã nguồn, cấu hình, dữ liệu và `results/` | Có lệnh đo hoạt động và raw output của tất cả các lượt được báo cáo. |
| `REPORT.md` | Tối đa 3 trang, dòng đầu là link repo. Nêu câu hỏi, máy, phiên bản, dữ liệu, tải, đối chứng, thay đổi, biến cố định, kết quả kèm đơn vị và độ phân tán, chi phí, khuyến nghị, trường hợp không nên dùng, giới hạn và nguồn. |
| `slides.pdf` | Slide dùng khi trình bày. Số liệu đọc được và khớp log. |
| `TALK.md` | Link video tối đa 8 phút, ai có link cũng xem được. Có thể dùng YouTube không công khai hoặc Drive chia sẻ bằng link. |
| `AI-LOG.md` | Ghi công cụ, công việc, nội dung thực sự đã sửa hoặc bác bỏ (Changed / Rejected), lỗi AI và cách phát hiện. Không tạo ví dụ giả làm bằng chứng. |
| `SELF_ASSESSMENT_REPORT.md` | Theo mẫu Classroom, mỗi tiêu chí một dòng gồm điểm tự chấm và bằng chứng cụ thể bằng đường dẫn file, mục báo cáo, log hoặc mốc video. Cộng tổng và ghi ngắn gọn phần chưa làm được. Chấm mục thuyết trình theo bản ghi. |

**Video.** Mở đầu bằng câu hỏi, cho thấy phép đo đang chạy hoặc log, nêu kết quả chính kèm đơn vị và độ phân tán, kết thúc bằng khuyến nghị. Cả ba thành viên đều trình bày để đạt mức điểm cao nhất.

**Nguồn.** Kiểm tra từng phát biểu về phiên bản, ngày phát hành, trạng thái hỗ trợ và API bằng tài liệu chính thức hoặc release notes. Dẫn đường link kèm ngày đọc trong báo cáo. Kiểm chứng cả thông tin do AI đề xuất.

**Đóng gói.** Sắp MSSV tăng dần, nối bằng dấu gạch ngang và thêm tổng điểm tự chấm theo mẫu `<MSSV1>-<MSSV2>-<MSSV3>_<total>.zip`. Một thành viên nộp trên Classroom từ tài khoản Google `<MSSV>@student.hcmus.edu.vn`. Tên sai có thể làm chậm việc trả điểm.

## 6. Đối chiếu thang điểm

| Tiêu chí | Điểm tối đa | Bằng chứng cần có để đạt mức cao nhất |
|---|---:|---|
| Câu hỏi và đối chứng | 15 | Một thay đổi rõ ràng, chỉ số có đơn vị, liệt kê các biến giữ cố định. |
| Khả năng tái lập | 30 | Clone mới chạy được bằng một lệnh, đủ 5 lần, có trung vị và độ phân tán, mọi số liệu truy được về log. |
| Phát hiện và khuyến nghị | 20 | Định lượng thay đổi và chi phí, nêu khi nào tránh dùng và giới hạn áp dụng. |
| Thuyết trình | 15 | Đúng thời lượng, đủ thành viên, có phép đo hoặc log, số chính dễ đọc và kết luận rõ. |
| Nguồn và độ chính xác | 10 | Mỗi thông tin kỹ thuật có nguồn chính thức, ngày đọc và được xác minh. |
| Nhật ký AI | 10 | Có nội dung sửa hoặc bác bỏ cụ thể, ít nhất một lỗi thực tế của AI và cách phát hiện khi dùng AI. |
| **Tổng** | **100** | **Tương ứng 7% điểm môn học.** |

**Điều chỉnh tự chấm · trang 8–9.** Chênh lệch bằng tổng tự chấm trừ điểm giảng viên trước điều chỉnh red-team. Tiêu chí tự nhận điểm mà thiếu bằng chứng được tính là đã nhận nhưng chưa làm.

| Chênh lệch hoặc trường hợp | Điều chỉnh |
|---|---:|
| Từ −10 đến +10 | 0 |
| +11 đến +20 | −3 |
| +21 đến +30 | −6 |
| Trên +30 | −10 |
| −21 trở xuống | −3 |
| Thiếu `SELF_ASSESSMENT_REPORT.md` | −10, bỏ qua tổng trong tên ZIP |

Rubric không ghi mức điều chỉnh cho khoảng −20 đến −11. Điểm sau điều chỉnh không thấp hơn 0.

## 7. Nghĩa vụ sau khi nộp và phần tùy chọn

**Red-team bắt buộc · trang 5–6.** Theo dõi phân công trên Classroom, clone và chạy bài của một nhóm được giao. Trong 7 ngày kể từ khi công bố cặp, trước 22:00 theo lịch lớp, mở một issue trên repo của nhóm đó với tiêu đề `[red-team] <MSSV của nhóm mình>`. Đưa vào issue lệnh đã chạy, số đo của hai bên đặt cạnh nhau và ít nhất một phát hiện có bằng chứng. Có thể kiểm tra trạng thái cache, biến đối chứng hoặc số trên slide thiếu log. Không nộp issue đúng hạn bị trừ 10 điểm. Giảng viên tự xác minh phát hiện trước khi đánh giá nhóm được kiểm tra.

**Bình chọn và trình bày trực tiếp · trang 5–6.** Không đăng bài bình chọn không bị trừ điểm. Để tham gia, nhóm phải nộp Classroom và đăng trong đợt bình chọn của lớp. Một thành viên đăng ở AWAD FIT HCMUS, bắt đầu bằng `#AWADSeminar23_3`, kèm tên đề tài, câu hỏi, một số liệu chính và link video. Nhóm được chọn có 20 phút gồm hỏi đáp, dùng slide đã nộp và ghi rõ chỗ sửa sau phản biện. Điểm trình bày trực tiếp chỉ thay điểm video nếu cao hơn.
