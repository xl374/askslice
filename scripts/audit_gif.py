"""Run a cart regression in isolation and typeset the results for both READMEs."""
from functools import lru_cache
import json
from pathlib import Path
import re
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
RUNNER = ROOT / "skills/askslice/audit/run.cjs"
OUTPUT = ROOT / "docs/images"
TESTS = """const test = require('node:test')
const assert = require('node:assert/strict')
const count = require('./cart.cjs')
test('keep zero', () => assert.equal(count(0), 0))
test('keep two', () => assert.equal(count(2), 2))
test('default to one', () => assert.equal(count(), 1))
"""


def node(folder, *args, payload=None, check=True):
    return subprocess.run(
        ["node", *args], cwd=folder, encoding="utf-8", capture_output=True,
        input=json.dumps(payload) if payload else None, check=check, timeout=20,
    )


def experiment(folder, zh):
    """One real edit, a failing rerun and a repair. Only the host runs tests."""
    (folder / "cart.test.cjs").write_text(TESTS, encoding="utf-8")
    plan = {"requirements": [
        {"id": "A", "title": "购物车测试" if zh else "Cart tests", "watch": ["cart.cjs"]},
        {"id": "B", "title": "手机下单" if zh else "Mobile checkout"},
    ]}
    for step, op in enumerate(["??", "||", "||", "??"]):
        code = f"return quantity {op} 1"
        if step != 2:
            (folder / "cart.cjs").write_text(
                f"module.exports = function (quantity) {{\n  {code}\n}}\n", encoding="utf-8"
            )
        observed = node(folder, "-p", "require('./cart.cjs')(0)").stdout.strip()
        if observed != ("1" if op == "||" else "0"):
            raise ValueError("Unexpected quantity")
        if step != 1:
            run = node(folder, "--test", "--test-reporter=tap", "cart.test.cjs", check=False)
            counts = dict(re.findall(r"^# (pass|fail) (\d+)$", run.stdout, re.M))
            passed, failed = int(counts["pass"]), int(counts["fail"])
            if (passed + failed, failed, run.returncode) != (3, int(step == 2), int(step == 2)):
                raise ValueError(run.stdout + run.stderr)
            detail = (f"{passed} 项通过，{failed} 项失败" if zh
                      else f"{passed} passed, {failed} failed")
            plan["reports"] = [{"id": "A", "source": "terminal", "detail": detail,
                                "outcome": "fail" if failed else "pass"}]
        plan["language"] = "zh" if zh else "en"
        result = json.loads(node(folder, str(RUNNER), "--files", "cart.cjs", payload=plan).stdout)
        a, b = result["rows"]
        expected = ["reported", "stale", "reported_fail", "reported"][step]
        if (a["status"], b["status"], result["matched"]) != (expected, "pending", 0):
            raise ValueError(result["summary"])
        if step == 1 and a["changed"] != ["cart.cjs"]:
            raise ValueError("The earlier report should be stale")
        print(f"\n{step+1}/4   {code}   0 → {observed}\n{result['summary']}")
        labels = re.findall(r"^\[([^\]]+)\]", result["summary"], re.M)
        yield code, observed, result["rows"], labels
        plan = {"record": result["record"]}


W, H = 1120, 664
BG, PAPER, EDGE = "#0d1117", "#161e29", "#303c49"
WHITE, MUTED = "#f1f6fc", "#b1bfce"
MINT, ICE, AMBER, ROSE = "#65e6c0", "#8cc8ff", "#ffcb70", "#ff9898"


@lru_cache(None)
def font(style, size):
    if style == "zh":
        return ImageFont.truetype("/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc", size, index=2)
    name = {"mono": "DejaVuSansMono", "bold": "DejaVuSans-Bold", "normal": "DejaVuSans"}[style]
    return ImageFont.truetype(f"/usr/share/fonts/truetype/dejavu/{name}.ttf", size)


def frame(step, data, zh):
    code, observed, rows, labels = data
    img = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(img)
    accent = [MINT, AMBER, ROSE, MINT][step]
    face = "zh" if zh else "bold"

    def text(x, y, s, size, color=WHITE, style="bold", right=False, limit=None):
        f = font(style, size)
        width = draw.textlength(s, font=f)
        if limit and width > limit:
            raise ValueError(f"Text exceeds {limit}px: {s}")
        draw.text((x, y), s, font=f, fill=color, anchor="rm" if right else "lm")
        return width

    # Typeset the observed values, not a simulated client screenshot.
    for i in range(3):
        x = 50 + 16*i
        draw.polygon([(x, 70), (x+11, 70), (x+23, 38), (x+12, 38)], [ICE, MINT, WHITE][i])
    text(122, 54, "AskSlice", 35)
    text(1070, 54, f"0{step+1} / 04", 30, MUTED, "mono", right=True)
    heads = (["3 项测试通过，可以交付了吗？", "代码改了，旧报告已过期", "重新测试，发现 0 变成了 1", "修好了，手机下单还没测"]
             if zh else ["3 tests passed. Ready to ship?", "Code changed. Retest needed.", "The rerun caught it. 0 became 1.", "Fixed. Mobile still needs a test."])
    text(48, 151, heads[step], 61 if zh else 53, WHITE, face, limit=1024)
    draw.rounded_rectangle((48, 218, 1072, 404), 20, fill=PAPER, outline=EDGE, width=2)
    text(79, 264, "cart.cjs", 32, MUTED, "mono")
    start = 320
    left, operator, last = code.rsplit(" ", 2)
    start += text(start, 264, left+" ", 39, WHITE, "mono")
    draw.rounded_rectangle((start-9, 233, start+56, 295), 9, fill=accent)
    start += text(start, 264, operator, 39, BG, "mono")
    text(start, 264, " "+last, 39, WHITE, "mono")
    text(1037, 264, "0 → "+observed, 42, accent, "mono", right=True)
    draw.line((80, 310, 1040, 310), EDGE, 2)
    text(79, 356, "node --test", 34, MUTED, "mono")
    detail = rows[0]["detail"]
    if step == 1:
        detail = ("上次 · " if zh else "Previous · ") + detail
    text(1038, 356, detail, 36, accent, face, right=True, limit=678)
    text(50, 455, "验收结果" if zh else "REQUIREMENT REVIEW", 29, MUTED, face)
    for i, row in enumerate(rows):
        y = 519 + i*82
        color = [ICE, AMBER, ROSE, ICE][step] if not i else MUTED
        text(50, y, row["id"], 34, MUTED, "mono")
        text(112, y, row["title"], 42 if zh else 38, WHITE, face, limit=480)
        label = labels[i]
        label_size = 38 if zh else 34
        width = draw.textlength(label, font=font(face, label_size))
        draw.ellipse((1043-width, y-7, 1057-width, y+7), fill=color)
        text(1070, y, label, label_size, color, face, right=True, limit=438)
    draw.line((50, 560, 1070, 560), EDGE, 2)
    return img


def render(zh):
    with tempfile.TemporaryDirectory() as tmp:
        slides = [frame(i, data, zh) for i, data in enumerate(experiment(Path(tmp), zh))]
    # Share a palette across frames to avoid color flicker and keep deltas small.
    swatches = Image.new("RGB", (W, H*4))
    for i, slide in enumerate(slides):
        swatches.paste(slide, (0, H*i))
    palette = swatches.quantize(colors=160, dither=Image.Dither.NONE)
    frames = []
    for i, slide in enumerate(slides):
        slide = slide.quantize(palette=palette, dither=Image.Dither.NONE)
        for tick in range(1, 17):
            current = slide.copy()
            bar = ImageDraw.Draw(current)
            for j in range(4):
                x = 48 + j*260
                bar.rounded_rectangle((x, 97, x+244, 103), 3, fill=EDGE)
                if j <= i:
                    bar.rounded_rectangle((x, 97, x+244*(1 if j<i else tick/16), 103), 3, fill=MINT)
            frames.append(current)
    target = OUTPUT / ("audit-zh.gif" if zh else "audit.gif")
    frames[0].save(target, save_all=True, append_images=frames[1:], optimize=False,
                   duration=240, disposal=1, loop=0)
    print(target.name, target.stat().st_size, "bytes")


if __name__ == "__main__":
    for chinese in (False, True):
        render(chinese)
