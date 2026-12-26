"""Build the group's slides.pdf. Every measured number is read from a replayed run."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

parser = argparse.ArgumentParser()
parser.add_argument("--run", type=Path, default=Path("results/bench-laptop-1798284097237-de031690"))
parser.add_argument("--default-gpu", type=Path, default=Path("results/bench-local-1798284919112-eccb2347"))
parser.add_argument("--shared", type=Path, default=Path("results/trials/bench-laptop-1798172558345-54cf9107"),
                    help="first trial, with both engines resident; its older protocol cannot be replayed")
parser.add_argument("--output", type=Path, default=Path("slides.pdf"))
parser.add_argument("--fonts", type=Path, default=Path("C:/Windows/Fonts" if sys.platform == "win32"
                                                       else "/System/Library/Fonts/Supplemental"))
args = parser.parse_args()


def load(path, replay=True):
    if replay:
        subprocess.run(["node", "src/cloud/measure.mjs", "--replay", str(path)], check=True, stdout=subprocess.DEVNULL)
    return json.loads((path / "summary.json").read_text("utf8"))


main, intel, shared = load(args.run), load(args.default_gpu), load(args.shared, replay=False)
evidence = json.loads(subprocess.check_output(["node", "scripts/evidence.mjs"]))
if evidence != json.loads(Path("results/laptop-comparison.json").read_text("utf8")):
    raise ValueError("Published evidence differs from replay")
repeat = evidence["sessions"][1]
across = evidence["across"]
window = evidence["window_order"]
if main["mode"] != "laptop" or not main["complete"] or not intel["complete"] or intel["load"]["vendor"] != "intel":
    raise ValueError("Expected a complete laptop run and a complete run on the integrated GPU")
pairs = main["same_output"]
A, B = (main["results"][arm]["headline"] for arm in "AB")
I = intel["results"]["B"]["headline"]

for name, files in [("Arial", ["Arial.ttf", "arial.ttf"]), ("Bold", ["Arial Bold.ttf", "arialbd.ttf"])]:
    pdfmetrics.registerFont(TTFont(name, str(next(args.fonts / f for f in files if (args.fonts / f).is_file()))))
pdf = canvas.Canvas(str(args.output), pagesize=(960, 540), invariant=True)
pdf.setTitle("Seminar B1 - WebGPU so với API CUDA trên cùng laptop")
ink, accent, muted, orange = "#112B44", "#006B60", "#40586C", "#9A440E"
page = 0


def line(y, text, size=21, x=54, color=ink, bold=False, right=None):
    face = "Bold" if bold else "Arial"
    width = pdfmetrics.stringWidth(text, face, size)
    if right:
        x = right - width
    assert 45 <= x and x + width <= 920, text
    pdf.setFillColor(color)
    pdf.setFont(face, size)
    pdf.drawString(x, 540 - y, text)


def fmt(value, digits=2):
    return f"{value:,.{digits}f}".translate(str.maketrans(",.", ".,"))


def spread(v, digits=2):
    return f'{fmt(v["min"], digits)}–{fmt(v["max"], digits)}'


def footer(text):
    global page
    page += 1
    line(505, text, 14, color=muted)
    line(505, str(page), 14, color=muted, right=906)
    pdf.showPage()


source = f"Phiên {main['runId']}, 26/12/2026"

line(69, "SEMINAR B1     /     WEBGPU", 14, color=accent, bold=True)
line(150, "Chạy AI trong trình duyệt", 46, bold=True)
line(204, "chậm hơn bao nhiêu?", 46, bold=True)
line(272, "Cùng laptop, cùng GPU, chuyển Qwen2.5-0.5B q4 từ API CUDA", 25)
line(306, "vào Chrome bằng WebGPU.", 25)
line(385, "TTFT (ms)", 30, color=accent, bold=True)
line(385, "Tốc độ sinh (token/s)", 30, x=500, color=accent, bold=True)
line(421, "Từ lúc gửi đến token đầu tiên", 20)
line(421, "Từ token đầu đến token cuối", 20, x=500)
footer("Gia An, Bảo An, Nhật Đạt. Chi phí đo thêm gồm thời gian nạp (s) và bộ nhớ (MB).")

line(84, "Cùng mô hình, cùng GPU, hai nơi chạy", 38, bold=True)
for y, title, first, second, color in [
    (165, "A. API CUDA", "Python và ONNX Runtime chạy ngoài trình duyệt,", "gửi từng token qua 127.0.0.1.", orange),
    (260, "B. WebGPU", "Transformers.js chạy ngay trong Chrome,", "cần WebGPU, không cần cài Python và CUDA.", accent),
    (355, "Giữ cố định", "RTX 3050 Ti, trọng số q4, tokenizer, 10 prompt,", "chọn token xác suất cao nhất, tối đa 128 token.", ink),
]:
    line(y, title, 24, color=color, bold=True)
    line(y, first, 22, x=300)
    line(y + 31, second, 22, x=300)
line(452, f'{pairs["same"]}/{pairs["pairs"]} cặp câu trả lời giống nhau từng token.', 24, bold=True)
footer(source)

line(84, "Mỗi lúc chỉ nạp một engine", 38, bold=True)
line(130, "5 vòng, mỗi vòng 10 prompt cho mỗi bên, đổi thứ tự A và B giữa các vòng.", 21, color=muted)
line(205, "TTFT của A giữa các vòng (ms)", 22, bold=True)
line(265, "Nạp cả hai cùng lúc", 22)
line(265, spread(shared["results"]["A"]["headline"]["ttft_ms"]), 32, color=orange, bold=True, right=906)
line(325, "Nạp từng engine một", 22)
line(325, spread(A["ttft_ms"]), 32, color=accent, bold=True, right=906)
line(400, "Hai engine cùng nạp gần như lấp đầy 4 GB bộ nhớ GPU và số đo dao động mạnh.", 21)
line(432, "Nhóm bỏ phiên đó, sửa cách đo rồi đo lại từ đầu.", 21)
footer(f"Phiên thử {shared['runId']} và phiên chính {main['runId'].split('-')[-1]}")

line(84, "Chrome có thể chọn nhầm GPU yếu", 38, bold=True)
line(130, "Laptop Windows có hai GPU. Trang web xin GPU mạnh nhưng Chrome bỏ qua.", 21, color=muted)
line(205, "WebGPU trong Chrome", 18, bold=True)
line(205, "TTFT (ms)", 18, bold=True, right=660)
line(205, "Tốc độ (token/s)", 18, bold=True, right=906)
for y, label, v, color in [(262, "Mặc định, GPU Intel", I, orange), (342, "Ép dùng RTX 3050 Ti", B, accent)]:
    line(y, label, 23)
    for key, right in [("ttft_ms", 660), ("tokens_s", 906)]:
        line(y, fmt(v[key]["median"]), 32, color=color, bold=True, right=right)
        line(y + 26, spread(v[key]), 17, color=muted, right=right)
line(432, "Kiểm tra GPU thực dùng qua device.adapterInfo.", 23, bold=True)
footer(f"Phiên {intel['runId']} và {main['runId'].split('-')[-1]}. Hai phiên đo riêng.")

line(84, "WebGPU chậm hơn, đo lại vẫn vậy", 38, bold=True)
line(130, "Sau khi làm nóng. Trung vị [min–max] của 5 vòng, 50 lượt mỗi bên, Chrome ở trước.", 21, color=muted)
for right, title, color in [(470, "A. API CUDA", orange), (690, "B. WebGPU", accent), (906, "B so với A", ink)]:
    line(200, title, 20, color=color, bold=True, right=right)
for y, label, unit, key in [(262, "TTFT", "ms", "ttft_ms"), (372, "Tốc độ", "token/s", "tokens_s")]:
    line(y, label, 25, bold=True)
    line(y + 26, unit, 18, color=muted)
    line(y + 52, "Đo lại", 18)
    for right, arm, v, color in [(470, "A", A[key], orange), (690, "B", B[key], accent)]:
        line(y, fmt(v["median"]), 38, color=color, bold=True, right=right)
        line(y + 26, spread(v), 18, color=muted, right=right)
        line(y + 52, fmt(repeat[arm][key]), 18, right=right)
    delta = main["delta"][key]
    sign = "+" if delta["difference"] > 0 else "−"
    line(y, sign + fmt(abs(delta["percent"]), 1) + "%", 30, bold=True, right=906)
    line(y + 26, f'{sign}{fmt(abs(delta["difference"]))} {unit}', 18, color=muted, right=906)
check, total = across["second_against_first"], across["totals"]
if total["webgpu_later_first_token"] != total["pairs"] or total["webgpu_slower_tokens"] != total["pairs"]:
    raise ValueError("Slide 5 claims the same direction for every pair")
line(466, f'{check["in_range"]}/{check["total"]} trung vị đo lại nằm trong khoảng phiên đầu. Cùng chiều ở {total["pairs"]}/{total["pairs"]} cặp.', 21, bold=True)
footer(source)

line(84, "Chrome nằm sau, WebGPU chậm ba lần", 38, bold=True)
line(130, "Cùng trang, model và câu hỏi. Chỉ đổi thứ tự cửa sổ, 9 lượt mỗi trạng thái.", 21, color=muted)
for right, title in [(470, "TTFT (ms)"), (690, "Tốc độ (token/s)"), (906, "Xung GPU (MHz)")]:
    line(200, title, 19, bold=True, right=right)
for y, label, key, color in [(260, "Ở trước", "front", accent), (340, "Nằm sau", "behind", orange)]:
    line(y, label, 25, bold=True)
    for right, metric in [(470, "ttft_ms"), (690, "tokens_s"), (906, "sm_mhz")]:
        v = window[key][metric]
        line(y, fmt(v["median"], 0 if metric == "sm_mhz" else 2), 34, color=color, bold=True, right=right)
        if metric != "sm_mhz":
            line(y + 26, spread(v), 17, color=muted, right=right)
speeds = [s["B"]["tokens_s"] for s in evidence["uncontrolled"]]
line(424, f"Năm phiên trước không giữ Chrome ở trước: WebGPU nhảy từ {fmt(min(speeds))} đến {fmt(max(speeds))} token/s.", 20)
line(456, "Nhóm sửa bộ đo để giữ và ghi lại thứ tự cửa sổ, rồi đo lại từ đầu.", 20)
footer("Nguồn: results/window-focus-1798283543169.json và results/laptop-comparison.json")

line(84, "Chi phí trước câu trả lời đầu tiên", 38, bold=True)
line(126, "Trung vị của 5 lần nạp mới, bên dưới là min–max.", 21, color=muted)
for right, title, color in [(640, "A. API CUDA", orange), (906, "B. WebGPU", accent)]:
    line(166, title, 20, color=color, bold=True, right=right)
for arm in "AB":  # first warmup of each round, excluded from the headline
    first = sorted(r["ttft_ms"] for r in main["rows"] if r["arm"] == arm and r["phase"] == "warmup" and r["id"] == "trial-1")
    assert len(first) == 5
    main["loads"][arm]["first"] = {"median": first[2], "min": first[0], "max": first[-1]}
for y, label, key in [(210, "Thời gian nạp từ máy (s)", "seconds"), (278, "TTFT của lượt hỏi đầu tiên (ms)", "first"),
                      (346, "RAM tăng tối đa (MB)", "rss_delta_mb"), (414, "Bộ nhớ GPU tăng (MB)", "vram_delta_mb")]:
    line(y, label, 23, bold=True)
    for right, arm, color in [(640, "A", orange), (906, "B", accent)]:
        v = main["loads"][arm][key]
        line(y, fmt(v["median"]), 30, color=color, bold=True, right=right)
        line(y + 23, spread(v), 16, color=muted, right=right)
line(472, "A đã tự chạy thử 2 token lúc khởi động nên lượt đầu không lạnh như B. Chưa đo tải qua Internet.", 18)
footer(source + ". RAM là tổng RSS của các tiến trình.")

line(84, "Khi nào nên dùng WebGPU?", 38, bold=True)
for y, title, rows, color in [
    (150, "Nên dùng", ["Muốn mở trình duyệt là dùng được, không cài Python và CUDA.",
                       f'Chia thời gian nạp cho 10 câu: {fmt(evidence["main"]["B"]["load_seconds_per_question"]["10"])} s/câu, chưa tính sinh token.' ], accent),
    (250, "Không nên", [f'Chỉ hỏi một câu, vì phải nạp {fmt(main["loads"]["B"]["seconds"]["median"])} s và lượt đầu chờ {fmt(main["loads"]["B"]["first"]["median"] / 1000)} s.',
                        "Máy ít RAM, cần token đầu nhanh nhất hoặc mọi trình duyệt."], orange),
    (350, "Giới hạn", ["Một laptop, một model nhỏ, 10 prompt ngắn. Không đo cloud.",
                       "Số đo khi Chrome ở trước. Nằm sau thì chậm khoảng ba lần."], ink),
]:
    line(y, title, 24, color=color, bold=True)
    for i, text in enumerate(rows):
        line(y + 32 * i, text, 22, x=235)
line(455, "Đo trên GPU mà người dùng thật sự có, và luôn có phương án dự phòng.", 23, bold=True)
footer("github.com/NgBaoAnn/sem-webgpu")
pdf.save()
