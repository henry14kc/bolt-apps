# SPDX-License-Identifier: Apache-2.0
"""Run the pinned CLI example, save its stdout, and typeset a timed GIF.
Requires Python 3.10+ and Pillow. Run at the root of the bolt-apps checkout.
The output text is captured, never guessed. Reading pauses and labels are editorial.
"""
from pathlib import Path
import json
import subprocess
import textwrap
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
STEPS = [
    ("input", "Three lines, two orders", "Start with one spreadsheet selection. The notes stay off both lists.", 5300),
    ("pickrun", "Visit A-03 once", "Use =pickrun to put two picks at the same bin together.", 5100),
    ("packrun", "Check tote T-01", "Use =packrun on the original cells. Both products travel in T-01.", 5600),
    ("invalid", "A zero stops both lists", "Change the second quantity to 0. Neither command returns a partial list.", 6500),
    ("test", "Replay the same pack", "The second implementation reads fields independently of the YAML.", 5400),
]
W, H = 1180, 684
BG, INK, BODY, MUTED = "#0A1B29", "#F4FAF7", "#102B3B", "#B2CADA"
GREEN, ORANGE, RULE = "#75EFBA", "#FFB478", "#315160"

def font(size, mono=False, bold=False):
    name = ("consola" if mono else "segoeui") + ("b" if bold else "") + ".ttf"
    alt = ("DejaVuSansMono" if mono else "DejaVuSans") + ("-Bold" if bold else "") + ".ttf"
    for candidate in (name, alt):
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            pass
    raise RuntimeError("Install Segoe UI and Consolas, or DejaVu Sans and DejaVu Sans Mono.")

def capture():
    records = []
    for mode, *_ in STEPS:
        args = ["node", "tote-run.mjs", mode]
        result = subprocess.run([args[0], str(HERE / args[1]), mode],
                                capture_output=True, text=True, encoding="utf-8", check=True)
        if result.stderr or not result.stdout.strip():
            raise RuntimeError(result.stderr or "No output")
        records.append(dict(command=" ".join(args), stdout=result.stdout))
    (HERE / "tote-session.json").write_text(json.dumps(records, indent=2) + "\n", encoding="utf-8")
    return records

def frame(record, number, n):
    mode, title, caption, _ = STEPS[number]
    color = ORANGE if mode == "invalid" else GREEN
    image = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(image)
    def write(x, y, text, size, fill=INK, mono=False, bold=False, align="lt", maxw=None):
        f = font(size, mono, bold)
        if maxw:
            while d.textlength(text, font=f) > maxw:
                size -= 1
                f = font(size, mono, bold)
        if mono:
            y -= f.getbbox("X")[1]
            align = align[0] + "a"
        d.text((x, y), text, font=f, fill=fill, anchor=align)
        return f
    d.line([(52, 54), (71, 35), (90, 54)], fill=GREEN, width=4)
    for x,y in [(52,54),(71,35),(90,54)]:
        d.ellipse((x-5, y-5, x+5, y+5), fill=GREEN)
    write(111, 30, "TOTE ROUTE", 25, INK, bold=True)
    write(W-48, 34, "INDEPENDENT CLI REPLAY   /   " + str(number+1).zfill(2) + " OF 05",
          22, MUTED, True, True, "rt")
    write(48, 94, title, 54, INK, bold=True)
    write(50, 170, caption, 29, MUTED, maxw=W-102)
    d.rounded_rectangle((48, 237, W-48, 610), 17, fill=BODY)
    write(77, 267, "$ " + record["command"], 29, color, True, True)
    d.line((78, 311, W-78, 311), fill=RULE, width=2)
    lines = record["stdout"].splitlines()
    y = 336
    for i, line in enumerate(lines):
        is_table = mode in {"input", "invalid"}
        stop = line.startswith("STOP")
        if not line:
            y += 10
            continue
        ft = { "input": 36, "invalid": 31, "test": 29 }.get(mode, 44)
        if i < n:
            text_color = MUTED if is_table and i == 0 else color if stop else INK
            if stop:
                for part in textwrap.wrap(line, width=55):
                    write(80, y, part, 29, ORANGE, True, True, maxw=W-165)
                    y += 36
                continue
            if mode in {"pickrun", "packrun"} and i < 2:
                d.rounded_rectangle((72, y-9, 188, y+43), 7, fill="#155145")
                write(80, y, line[:4], ft, GREEN, True, True)
                write(80 + d.textlength(line[:4], font=font(ft, True)), y, line[4:], ft, INK, True)
            elif mode == "invalid" and i == 2:
                write(80, y, line, ft, ORANGE, True, True)
            else:
                write(80, y, line, ft, text_color, True, is_table and i == 0, maxw=W-168)
        y += {"input": 59, "invalid": 42, "test": 56}.get(mode, 77)
    for i in range(5):
        x = 48 + 219*i
        d.rounded_rectangle((x, 642, x+207, 649), 3, fill=(color if i == number else GREEN if i < number else RULE))
    return image

def main():
    frames, durations = [], []
    records = capture()
    for number, record in enumerate(records):
        lines = record["stdout"].splitlines()
        n = len(lines)
        if number == 0:
            frames.append(frame(record, number, n))
            durations.append(STEPS[number][3])
            continue
        for pos in range(n+1):
            frames.append(frame(record, number, pos))
            durations.append(300 if not pos else 130 if pos < n else STEPS[number][3] - 300 - (n-1)*130)
    gif = HERE / "tote-route.gif"
    frames[0].save(gif, format="GIF", save_all=True, append_images=frames[1:],
                   duration=durations, loop=0, optimize=True, disposal=1)
    print(f"{len(records)} CLI runs. Replay duration {sum(durations) / 1000:.1f}s. {gif.stat().st_size} bytes.")

if __name__ == "__main__":
    main()
