"""Build Nhật Đạt's PDF contribution for the group's merged slides."""
import argparse
import json
from pathlib import Path

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

parser = argparse.ArgumentParser()
parser.add_argument("--fonts", type=Path, default=Path("C:/Windows/Fonts"))
parser.add_argument("--output", default="docs/nhat-dat.pdf")
args = parser.parse_args()
pdfmetrics.registerFont(TTFont("Arial", str(args.fonts / "arial.ttf")))
pdfmetrics.registerFont(TTFont("Bold", str(args.fonts / "arialbd.ttf")))
Path(args.output).parent.mkdir(exist_ok=True, parents=True)
pdf = canvas.Canvas(args.output, pagesize=(960, 540), invariant=True)
pdf.setTitle("Seminar B1 - WebGPU và Modal")
pdf.setAuthor("Nhật Đạt")
ink, accent, muted = "#112B44", "#006B60", "#40586C"


def line(y, text, size=21, x=54, color=ink, bold=False):
    face = "Bold" if bold else "Arial"
    assert x + pdfmetrics.stringWidth(text, face, size) < 920, text
    pdf.setFillColor(color)
    pdf.setFont(face, size)
    pdf.drawString(x, 540 - y, text)


line(69, "SEMINAR B1     /     NHẬT ĐẠT", 14, color=accent, bold=True)
line(163, "WebGPU và API trên Modal", 48, bold=True)
line(230, "Khi chuyển Qwen2.5-0.5B-Instruct q4 từ máy chủ về trình duyệt,", 25)
line(266, "người dùng phải chờ bao lâu và nhận văn bản nhanh đến mức nào?", 25)
line(367, "TTFT (ms)", 31, color=accent, bold=True)
line(367, "Tốc độ sinh (token/s)", 31, x=500, color=accent, bold=True)
line(411, "Từ lúc gửi đến token đầu tiên", 20)
line(411, "Từ token đầu đến token cuối", 20, x=500)
line(492, "Chi phí trên laptop gồm thời gian tải mô hình (s) và mức tăng bộ nhớ (MB).", 17, color=muted)
pdf.showPage()

line(84, "Cùng mô hình, hai nơi xử lý", 39, bold=True)
line(133, "Nhóm đo thời gian tại laptop, mỗi lần gửi một yêu cầu.", 22, color=muted)
for y, title, first, second in [
    (207, "A. Modal", "Máy chủ dùng ONNX Runtime với CUDA và gửi", "từng ID token về laptop qua luồng SSE."),
    (305, "B. WebGPU", "Trình duyệt dùng Transformers.js với WebGPU", "để sinh token ngay trên laptop."),
    (403, "Giữ cố định", "Cùng laptop, prompt, trọng số q4 và tokenizer.", "Mỗi bước chọn token có xác suất cao nhất."),
]:
    line(y, title, 24, color=accent, bold=True)
    line(y, first, x=310)
    line(y + 31, second, x=310)
line(498, "Cả hai bên dừng khi gặp mã kết thúc hoặc khi đã sinh đủ 128 token mới.", 17, color=muted)
pdf.showPage()

run = Path("results/loopback-2026-12-21T14-17-19.610Z-e9485a70")
vi, en = json.loads((run / "summary.json").read_text())["rows"]
assert vi["id"] == "check-vi" and vi["deployment"] == "loopback"
assert en["tokens"] == 1 and en["tokens_s"] is None
line(84, "Kiểm tra cách tính trên laptop", 39, bold=True)
line(132, "API chạy trên RTX 3050 Ti cùng máy với chương trình đo.", 22, color=muted)
line(207, "Prompt", 18, bold=True)
for x, title in [(331, "Số token"), (525, "TTFT (ms)"), (700, "Tốc độ (token/s)")]:
    line(207, title, 18, x=x, bold=True)
for y, label, sample in [(262, "Tiếng Việt", vi), (316, "Tiếng Anh", en)]:
    line(y, label, 22)
    for right, value in [(408, str(sample["tokens"])), (613, f'{sample["ttft_ms"]:.2f}'),
                         (841, f'{sample["tokens_s"]:.2f}' if sample["tokens_s"] else "Không đủ dữ liệu")]:
        line(y, value.replace(".", ","), 21, right - pdfmetrics.stringWidth(value, "Bold", 21), accent, True)
line(395, "Một token cho biết thời gian chờ đầu tiên. Để tính tốc độ sinh,", 21)
line(426, "cần ít nhất hai token với hai mốc nhận khác nhau.", 21)
line(503, "Nguồn dữ liệu của nhóm, 21/12/2026. Hai lượt thử trên laptop, chưa đo Modal hay WebGPU.", 14, color=muted)
pdf.save()
