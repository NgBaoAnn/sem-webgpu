"""Combine three local PDF or narrated video segments in presentation order."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path


def duration(path):
    raw = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries",
                                   "format=duration:stream=codec_type", "-of", "json", str(path)])
    data = json.loads(raw)
    if not {"audio", "video"} <= {s["codec_type"] for s in data["streams"]}:
        raise ValueError(f"Missing audio or video: {path}")
    return float(data["format"]["duration"])


def video(parts, target):
    if sum(map(duration, parts)) > 480:
        raise ValueError("Over eight minutes. Shorten the source recordings.")
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-n"]
    filters = []
    for i, part in enumerate(parts):
        cmd.extend(["-i", str(part)])
        filters.extend([
            f"[{i}:v:0]scale=1920:1080:force_original_aspect_ratio=decrease,"
            f"pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,setpts=PTS-STARTPTS[v{i}]",
            f"[{i}:a:0]aformat=sample_rates=48000:channel_layouts=stereo,asetpts=PTS-STARTPTS[a{i}]",
        ])
    filters.append("[v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[v][a]")
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        result = Path(tmp) / "talk.mp4"
        subprocess.run(cmd + ["-filter_complex", ";".join(filters), "-map", "[v]", "-map", "[a]",
                              "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-c:a",
                              "aac", "-movflags", "+faststart", str(result)], check=True)
        seconds = duration(result)
        if not 0 < seconds <= 480:
            raise ValueError(f"Invalid final duration: {seconds}")
        result.rename(target)
        print(f"{target} ({seconds:.2f} s)")


def slides(parts, target):
    from pypdf import PdfReader, PdfWriter

    writer = PdfWriter()
    for part in parts:
        source = PdfReader(part)
        if not source.pages:
            raise ValueError(f"Empty PDF: {part}")
        writer.append(source)
    with target.open("xb") as f:
        writer.write(f)
    print(f"{target} ({len(writer.pages)} pages)")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    parser.add_argument("parts", nargs=3, type=Path, help="Nhật Đạt, Bảo An, Gia An")
    args = parser.parse_args()
    if args.output.exists() or len({p.resolve() for p in args.parts}) != 3:
        parser.error("Choose a new output path and three different files")
    if args.output.suffix == ".pdf":
        slides(args.parts, args.output)
    elif args.output.suffix == ".mp4":
        video(args.parts, args.output)
    else:
        parser.error("Expected .pdf or .mp4")
