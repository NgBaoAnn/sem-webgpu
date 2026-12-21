# Seminar B1 · Kế hoạch nhóm 3 người

Lịch từ 21 đến 30/12/2026, giờ Việt Nam. Mục tiêu nộp trước 18:00 ngày 30/12, hạn chính thức 22:00 cùng ngày. TV1–TV3 là ký hiệu tạm để nhóm điền tên và MSSV.

## Câu hỏi và phạm vi đề xuất

Với cùng model và tập prompt, chuyển từ Cloud API sang WebGPU trên trình duyệt làm thay đổi thời gian nhận token đầu tiên (ms) và tốc độ sinh (token/s) bao nhiêu? Người dùng phải chờ bao lâu để tải model (s) và tốn thêm bao nhiêu bộ nhớ trên máy (MB)?

Chọn một thư viện chạy local sau khi thử nghiệm. Dùng một laptop, một trình duyệt, một model, 10 prompt và 5 vòng đo. Demo chỉ cần chọn phương án, chạy prompt và hiện kết quả hoặc log. Ưu tiên lệnh đo, dữ liệu gốc và phân tích trước khi làm thêm giao diện.

## Phân công và bàn giao

| Người | Chịu trách nhiệm | Đầu ra và người kiểm tra |
|---|---|---|
| TV1 · WebGPU và demo | Chọn laptop đo, kiểm tra hỗ trợ GPU, thử model với TV2, triển khai local và giao diện tối giản. Đo tải model, bộ nhớ và ghi phương pháp. Vận hành các vòng đo chính thức. | src/local/, src/demo/, cấu hình máy, log local, phần môi trường trong REPORT.md. TV2 kiểm tra cách đếm token và trạng thái cache. |
| TV2 · Cloud và đối chứng | Xác minh model, revision, tokenizer, cách lượng tử hóa và tham số. Triển khai streaming, ghi phản hồi gốc kèm mốc thời gian, giới hạn chi phí, replay và hướng dẫn cài đặt. | src/cloud/, dữ liệu cloud trong results/, README.md, phần đối chứng và giới hạn trong REPORT.md. TV3 kiểm tra replay khi không có key. |
| TV3 · Đo lường và phân tích | Chốt định dạng log, chuẩn bị prompt, viết lệnh đo chung, kiểm thử công thức, tổng hợp median, độ phân tán, chênh lệch và biểu đồ. Biên tập báo cáo. | data/, scripts/, tests/, results/summary.json, REPORT.md. TV1 chạy lại từ bản clone mới và tính tay một mẫu để đối chiếu. |

**Việc chung** — TV1 điều phối và nộp bài, TV2 ghép slide và video, TV3 tổng hợp tự đánh giá. Mỗi người tự viết phần báo cáo, slide, lời thoại, nguồn chính thức kèm ngày đọc và AI-LOG.md cho phần mình. Ghi lại các chỉnh sửa, đề xuất bị bác bỏ và lỗi AI thực sự phát hiện ngay trong quá trình làm.

## Lịch làm việc

| Ngày | TV1 | TV2 | TV3 | Mốc cần đạt |
|---|---|---|---|---|
| 21/12 tối | Đăng ký B1 bằng MSSV, tạo repo GitHub public và mời nhóm | Liệt kê model cloud khả dụng và chi phí | Soạn câu hỏi, 2 prompt thử và mẫu log | Chốt người, máy đo, cách trao đổi dữ liệu |
| 22/12 | Chạy thử local, ghi bộ nhớ và thời gian tải | Thử cùng model qua API, xác nhận thông tin model và ngân sách | Kiểm tra log hai bên, hoàn thiện 10 prompt | Trước 20:00 quyết định dùng cặp nào và ghi lý do |
| 23/12 | Hoàn thành local streaming và demo | Hoàn thành cloud streaming, lưu phản hồi | Viết runner, thống kê và test với log mẫu | Ghép hai bên vào cùng lệnh, chạy được 1 prompt |
| 24/12 | Tách lần tải đầu và lần chạy khi đã sẵn sàng | Hoàn thiện replay, README và giới hạn chi phí | Ghi log tự động, kiểm tra lỗi và dữ liệu thiếu | Chạy thử 2 prompt ở cả hai bên, replay ra cùng số |
| 25/12 | Clone mới, chạy theo README | Kiểm tra log local, tokenizer và cache | Đối chiếu timestamp, công thức và log cloud | Chốt cấu hình, commit và prompt. Tách dữ liệu thử khỏi dữ liệu chính |
| 26/12 | Chạy đủ 5 vòng trên máy đã chọn | Theo dõi chi phí, lỗi API và dữ liệu lưu | Kiểm tra số mẫu, sinh thống kê và biểu đồ | Dự kiến 100 lượt hợp lệ, mỗi bên 50. Giữ riêng log lỗi và lý do chạy lại |
| 27/12 | Viết môi trường, tải model và bộ nhớ | Viết đối chứng, chi phí, hạn chế | Phân tích theo prompt, ghép báo cáo và khuyến nghị | REPORT.md tối đa 3 trang, mọi số liệu có log |
| 28/12 | Quay demo, kiểm tra nguồn | Ghép slides.pdf và thử quay | Kiểm tra số trên slide, soạn bảng tự chấm | Tổng duyệt dưới 8 phút, cả 3 đều nói |
| 29/12 | Kiểm tra repo từ clone mới | Ghép video, đưa link vào TALK.md | Điền bằng chứng và mốc thời gian trong bảng tự chấm | Mở video ở cửa sổ riêng tư, kiểm tra ZIP thử và AI-LOG.md |
| 30/12 | Đóng gói và nộp Classroom trước 18:00 | Kiểm tra quyền xem, tên ZIP, lịch sử Git | Đối chiếu tổng điểm, checklist và xác nhận đã nộp | Dự phòng 4 giờ trước hạn 22:00 |

## Quyết định kỹ thuật ngày 22/12

- Chỉ chốt so sánh cloud khi xác minh được model tương ứng và khả năng đo streaming. Thống nhất mức chi tối đa trước khi gọi API trả phí, tính cả chạy thử và chạy lại. Không đưa key vào trình duyệt, log, Git hoặc ZIP.
- Nếu không tìm được cặp model tương ứng, nhóm cân nhắc đổi câu hỏi sang so sánh WebGPU với WASM/CPU trong cùng trình duyệt. Trước khi đổi, thử cả hai backend với cùng tệp trọng số và tokenizer, xác nhận backend thực sự chạy và cập nhật câu hỏi đăng ký nếu cần. Đây là phương án dự phòng.
- Với cloud, kết quả phản ánh trải nghiệm đầu cuối gồm mạng và máy chủ. Ghi rõ các yếu tố không kiểm soát được. Với bộ nhớ, ghi công cụ, tiến trình, thời điểm lấy mẫu và mức nền. Nếu chỉ đo được RAM tiến trình thì ghi đúng phạm vi đó.

## Quy ước để ba người làm song song

1. TV3 cung cấp log mẫu ngay tối đầu. Hai bên cùng nhận prompt, cấu hình sinh và mã lượt chạy. Tối thiểu ghi run_id, prompt_id, phương án, model, thời điểm gửi, thời điểm nhận nội dung đầu/cuối, số token đầu ra, phương pháp đếm, trạng thái và lỗi. Lưu thêm chuỗi sự kiện gốc để replay.
2. Dùng cùng đồng hồ phía client cho từng phép đo. TTFT tính từ lúc gửi đến token nội dung đầu tiên. Tốc độ sau token đầu bằng (số token đầu ra − 1) chia cho số giây từ token đầu đến token cuối. Chỉ dùng công thức khi xác định được mốc token tương ứng. Nếu API chỉ trả theo cụm, thống nhất cách đo theo cụm cho cả hai bên, đặt tên đúng cho chỉ số và ghi giới hạn. Không coi mỗi chunk là một token.
3. Giữ cố định prompt, chat template, tham số sinh, giới hạn đầu ra và một yêu cầu tại một thời điểm. Đảo thứ tự hai phương án giữa các vòng. Tách tải model và warm-up khỏi phép đo inference. Không gộp lỗi hoặc mẫu không đủ token vào tốc độ hợp lệ.
4. Sau bước cài đặt trong README, chạy `npm run measure` để in kết quả và lưu dữ liệu từng lượt vào results/. Cung cấp `npm run measure -- --replay` để tính lại từ log đã lưu mà không gọi API trả phí. Không ghi đè dữ liệu gốc khi chạy lại.
5. Báo cáo median và min–max của 5 lần cho từng prompt, từng phương án. Để có số chính trên slide, tính median của 10 prompt trong mỗi vòng rồi báo cáo median và min–max của 5 vòng. Nêu mức chênh lệch, chi phí, trường hợp nên và không nên dùng, giới hạn ngoại suy.

## Video dự kiến 7 phút 30 giây

| Thời gian | Người nói | Nội dung |
|---|---|---|
| 0:00–2:00 | TV2 | Câu hỏi, cloud baseline, model và những biến giữ cố định |
| 2:00–4:30 | TV1 | Chạy demo WebGPU, cho xem log, thời gian tải và bộ nhớ |
| 4:30–7:30 | TV3 | Kết quả kèm đơn vị và độ phân tán, chi phí, giới hạn, khuyến nghị |

## Checklist nộp bài

- [ ] Repo public clone được. README.md đủ bước, có mã nguồn, lệnh đo và results/ chứa raw logs của mọi lượt báo cáo.
- [ ] REPORT.md có link repo ở dòng đầu, tối đa 3 trang. Đã kiểm tra các phát biểu về API, phiên bản, ngày và trạng thái bằng nguồn chính thức có ngày truy cập.
- [ ] slides.pdf và TALK.md có link video tối đa 8 phút, ai có link cũng xem được.
- [ ] AI-LOG.md ghi công cụ, phần việc, Changed / Rejected và cách phát hiện lỗi có thật.
- [ ] SELF_ASSESSMENT_REPORT.md theo mẫu Classroom, có 6 dòng điểm và bằng chứng cụ thể cho câu hỏi (15), tái lập (30), kết luận (20), video (15), nguồn (10), AI log (10). Ghi phần chưa làm được.
- [ ] ZIP gồm cả .git, tên theo MSSV tăng dần và tổng điểm tự chấm, dạng `MSSV1-MSSV2-MSSV3_tong.zip`. Một người nộp bằng tài khoản sinh viên HCMUS và lưu xác nhận.

## Sau khi nộp

Nếu nộp ngày 30/12, TV1 xem phân công trên Classroom ngày 31/12. TV2 clone và chạy bài nhóm được giao. TV3 lập bảng so sánh số của hai nhóm và ghi ít nhất một phát hiện có bằng chứng. TV1 mở một issue trên repo nhóm đó với tiêu đề `[red-team] <MSSV của nhóm mình>`, kèm lệnh, số liệu và phát hiện. Mục tiêu hoàn thành 06/01/2027, hạn 22:00 ngày 07/01/2027. Nếu được ghép sớm hơn, theo hạn 7 ngày kể từ lúc công bố. Bỏ lỡ hạn bị trừ 10 điểm.
