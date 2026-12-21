"""Render Gia An's closing segment from a replayed WebGPU or paired A/B run."""
import argparse
import json
import sys
import subprocess
from pathlib import Path

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

parser = argparse.ArgumentParser()
parser.add_argument("--run", type=Path, default=Path("results/bench-local-1797877450073-e49e4ebd"))
parser.add_argument("--output", type=Path)
parser.add_argument("--fonts", type=Path, default=Path("C:/Windows/Fonts" if sys.platform == "win32"
                                                       else "/System/Library/Fonts/Supplemental"))
args = parser.parse_args()
subprocess.run(["node", "src/cloud/measure.mjs", "--replay", str(args.run)], check=True,
               stdout=sys.stderr)
summary = json.loads((args.run / "summary.json").read_text())
env = json.loads((args.run / "environment.json").read_text())
side = summary["results"]["B"]
paired = summary["mode"] == "ab"
if not summary["complete"] or any(s["counts"] != {"ttft_ms": 50, "tokens_s": 50}
                                  for s in summary["results"].values()):
    raise ValueError("Expected five complete rounds per arm")
if paired and not args.output:
    parser.error("Specify a new --output path for the A/B slides")
output = args.output or Path("docs/gia-an.pdf")
if paired and output.exists():
    raise FileExistsError(output)
if summary["runId"] != env["runId"] or not summary["rss"] or env["load"]["cache"] != "server":
    raise ValueError("Check provenance, RSS and localhost transfer")

for name, filenames in [("Arial", ["Arial.ttf", "arial.ttf"]), ("Bold", ["Arial Bold.ttf", "arialbd.ttf"])]:
    font = next(args.fonts / f for f in filenames if (args.fonts / f).is_file())
    pdfmetrics.registerFont(TTFont(name, str(font)))

pdf = canvas.Canvas(str(output), pagesize=(960, 540), invariant=True)
pdf.setTitle("WebGPU trên laptop – kết quả và khuyến nghị")
pdf.setAuthor("Gia An")
ink, accent, muted = "#112B44", "#006B60", "#40586C"


def line(y, text, size=21, x=54, color=ink, bold=False, right=None):
    face = "Bold" if bold else "Arial"
    width = pdfmetrics.stringWidth(text, face, size)
    if right:
        x = right - width
    assert 45 <= x and x + width <= 920, text
    pdf.setFillColor(color)
    pdf.setFont(face, size)
    pdf.drawString(x, 540 - y, text)


def fmt(value):
    return f"{value:,.2f}".translate(str.maketrans(",.", ".,"))


def footer():
    if paired:
        line(503, f'Nhóm B1, client {env["cpu"]}, phiên {summary["runId"]}.', 14, color=muted)
    else:
        line(503, f'Nhóm B1, phép đo WebGPU trên {env["cpu"]}. Chưa có kết quả Modal.', 14, color=muted)
    pdf.showPage()


def comparison():
    print(f'Phiên [{summary["runId"]}]({args.run.as_posix()}/summary.json), 50 lượt mỗi bên. '
          'Mỗi ô A và B ghi trung vị [min–max] của 5 trung vị theo vòng.\n')
    print("| Chỉ số | A (Modal) | B (WebGPU) | B − A | Thay đổi |")
    print("|---|---:|---:|---:|---:|")
    for key, title, label, unit in [
        ("ttft_ms", "Thời gian chờ token đầu tiên", "TTFT", "ms"),
        ("tokens_s", "Tốc độ nhận token sau token đầu tiên", "Tốc độ", "token/s"),
    ]:
        line(83, title, 38, bold=True)
        line(133, "Mỗi phía có 5 vòng với 10 prompt mỗi vòng. Các số đo dùng đồng hồ của client.", 20, color=muted)
        cells = []
        for x, arm, name in [(54, "A", "A. Modal"), (510, "B", "B. WebGPU")]:
            h = summary["results"][arm]["headline"][key]
            median = fmt(h["median"])
            low, high = fmt(h["min"]), fmt(h["max"])
            cells.append(f"{median} [{low}–{high}]")
            line(207, name, 23, x, bold=True)
            line(269, f"{median} {unit}", 34, x, accent, True)
            line(312, f"Từ {low} đến {high} {unit}", 19, x)
        delta = summary["delta"][key]
        diff, pct = delta["difference"], delta["percent"]
        percent = "Không xác định" if pct is None else fmt(pct) + "%"
        print(f"| {label} ({unit}) | {cells[0]} | {cells[1]} | {fmt(diff)} | {percent} |")
        change = "giảm" if diff < 0 else "tăng"
        result = f"{label} không đổi." if diff == 0 else f"{label} {change} {fmt(abs(diff))} {unit}"
        if diff:
            result += "." if pct is None else f" ({fmt(abs(pct))}%) khi chuyển sang WebGPU."
        line(392, result, 22, bold=True)
        if key == "ttft_ms":
            line(434, "Thời gian chờ Modal bao gồm cả mạng và hàng đợi.", 20)
        else:
            count = sum(row["grouped"] for row in summary["rows"]
                        if row["phase"] == "measure" and row["arm"] == "A" and row["status"] == "ok")
            line(434, f"Trong {count}/50 lượt Modal, client nhận nhiều ID cùng thời điểm.", 20)
        footer()


if paired:
    comparison()
else:
    line(83, "WebGPU sau khi nạp mô hình", 39, bold=True)
    line(133, "Mỗi vòng gồm 10 prompt. Nhóm lấy trung vị của từng vòng rồi so sánh 5 vòng.", 21, color=muted)
    for x, label, key in [(54, "Thời gian chờ token đầu tiên", "ttft_ms"), (516, "Tốc độ sau token đầu tiên", "tokens_s")]:
        v = side["headline"][key]
        unit = "ms" if key == "ttft_ms" else "token/s"
        line(217, label, 22, x, bold=True)
        line(287, f'{fmt(v["median"])} {unit}', 42, x, accent, True)
        line(332, f'Từ {fmt(v["min"])} đến {fmt(v["max"])} {unit}', 21, x)
    line(424, "Cả 50 lượt đều đủ dữ liệu. Nhóm loại các lượt thử và làm nóng khi tính trung vị.", 21)
    footer()

    line(83, "Cùng một prompt, thời gian chờ khác nhau", 38, bold=True)
    line(133, "Với yêu cầu tóm tắt p09, cả 5 lần mô hình đều trả về 22 token nội dung.", 21, color=muted)
    rows = [r for r in summary["rows"] if r["phase"] == "measure" and r["id"] == "p09"]
    assert [r["tokens"] for r in rows] == [22] * 5
    line(201, "Vòng đo", 20, bold=True)
    line(252, "TTFT (ms)", 20, bold=True)
    line(303, "Tốc độ (token/s)", 20, bold=True)
    for i, row in enumerate(rows):
        pos = 338 + 137 * i
        line(201, str(row["round"]), 20, bold=True, right=pos)
        for y, key in [(252, "ttft_ms"), (303, "tokens_s")]:
            line(y, fmt(row[key]), 23, color=accent, bold=True, right=pos)
    slow = max(rows, key=lambda r: r["ttft_ms"])
    assert slow["tokens_s"] == max(r["tokens_s"] for r in rows)
    line(390, f'Ở vòng {slow["round"]}, người dùng chờ lâu nhất để nhận token đầu tiên.', 22)
    line(424, "Cũng ở vòng này, tốc độ nhận các token tiếp theo cao nhất trong 5 vòng.", 22)
    footer()

line(83, "Khi nào nên dùng WebGPU?", 39, bold=True)
line(133, "Chi phí nạp mô hình ảnh hưởng nhiều nhất đến người chỉ hỏi một lần.", 21, color=muted)
seconds = summary["load"]["seconds"]
line(217, f"{fmt(seconds)} s", 36, color=accent, bold=True)
line(256, "Nạp mô hình từ localhost", 20)
line(217, f'+{fmt(summary["rss"]["delta_mb"])} MB', 36, x=510, color=accent, bold=True)
line(256, "Mức tăng RSS tối đa của Chrome", 20, x=510)
line(333, "Phiên nhiều lượt", 22, color=accent, bold=True)
line(333, "Có thể giữ mô hình trong bộ nhớ nếu máy đủ RAM.", 20, x=300)
line(364, f'Chia đều cho 50 lượt, chi phí nạp còn {fmt(seconds / 50)} s mỗi lượt.', 20, x=300)
line(421, "Phiên ngắn", 22, color=accent, bold=True)
line(421, "Nên có lựa chọn API nếu người dùng cần phản hồi", 20, x=300)
line(451, "ngay hoặc máy thiếu bộ nhớ.", 20, x=300)
footer()
pdf.save()
