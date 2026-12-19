"""Render the two README figures offline. Developer requirements are in CONTRIBUTING.md."""
import json
from pathlib import Path
import re
import subprocess

from PIL import Image, ImageDraw, ImageFont, PngImagePlugin

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills/askslice"
OUTPUT = ROOT / "docs/images"
WIDTH = 1180
BG, CARD, BORDER = "#0d1117", "#161b22", "#30363d"
TEXT, SOFT, BLUE, AMBER = "#f0f6fc", "#c0cbd8", "#79c0ff", "#ffc169"


def tool(name, **arguments):
    request = {"name": "askslice_" + name, "arguments": arguments}
    result = subprocess.run(
        ["node", str(SKILL / "scripts/ask.cjs")],
        input=json.dumps(request), capture_output=True, encoding="utf-8", check=True,
    )
    return json.loads(result.stdout)


def handoff_example():
    readme = (ROOT / "README.zh-CN.md").read_text(encoding="utf-8")
    example = re.findall(r"```text\n(.*?)\n```", readme, re.S)[1]
    data = tool("resume", note=example)
    note = tool(
        "handoff", language="zh", goal=data["goal"], next=data["next"],
        requirements=data["requirements"], changes=data["previousChanges"], avoid=data["avoid"],
    )["note"]
    if note != example:
        raise ValueError("The README example differs from the handoff tool output")
    return note


def stale_example():
    example = json.loads((SKILL / "references/example.json").read_text(encoding="utf-8"))
    source = example["arguments"]["files"][0]
    original = {"path": "lib/" + source["path"], "text": source["text"]}
    changed = {**original, "text": original["text"].replace("quantity || 1", "quantity ?? 1")}
    # This is the previous assistant's example claim, never a fresh test result.
    checkpoint = tool(
        "handoff", goal="Keep zero quantity", files=[original], checks=["npm test 3 passed"]
    )["checkpoint"]
    then = tool("resume", checkpoint=checkpoint, files=[original])
    now = tool("resume", checkpoint=checkpoint, files=[changed])
    if then["verification"] != "reported_only" or now["verification"] != "stale":
        raise ValueError("Expected a reported check followed by a stale check")
    if now["changed"] != ["lib/cart.ts"]:
        raise ValueError("Unexpected changed file list")
    return then, now


def cjk(size, weight="Regular"):
    # Face 2 of the Noto Sans CJK collection is Simplified Chinese.
    return ImageFont.truetype(f"NotoSansCJK-{weight}.ttc", size, index=2)


def save(image, name, description):
    metadata = PngImagePlugin.PngInfo()
    metadata.add_itxt("Description", description)
    image.save(OUTPUT / name, pnginfo=metadata, optimize=True)


def draw_note(note):
    lines = note.splitlines()
    height = 125 + 36 * len(lines)
    image = Image.new("RGB", (WIDTH, height), BG)
    draw = ImageDraw.Draw(image)
    draw.rounded_rectangle((20, 16, 1160, height - 16), 22, CARD, BORDER, 2)
    draw.text((56, 60), "handoff · 一条能直接粘贴的消息", BLUE, cjk(30, "Bold"), anchor="ls")
    draw.line((56, 81, 1124, 81), BORDER, 2)
    body = cjk(27)
    for i, line in enumerate(lines):
        if draw.textlength(line, body) > WIDTH - 112:
            raise ValueError("The note is too wide for the card")
        y = 121 + i * 36
        label, sep, value = line.partition("：")
        if sep:
            draw.text((56, y), label + sep, BLUE, body, anchor="ls")
            x = 56 + draw.textlength(label + sep, body)
            draw.text((x, y), value, TEXT, body, anchor="ls")
        else:
            draw.text((56, y), line, TEXT, body, anchor="ls")
    save(image, "handoff-note.png", note)


def draw_stale(then, now):
    image = Image.new("RGB", (WIDTH, 244), BG)
    draw = ImageDraw.Draw(image)
    heading, body = cjk(29, "Bold"), cjk(26)
    mono = ImageFont.truetype("DejaVuSansMono.ttf", 26)
    for x, title in ((20, "上次交接时"), (600, "现在的文件")):
        draw.rounded_rectangle((x, 16, x + 560, 178), 22, CARD, BORDER, 2)
        draw.text((x + 34, 60), title, TEXT, heading, anchor="ls")
    claim = "✓ " + then["reportedChecks"][0]
    caution = "记为「声称」，不是通过"
    file = "! " + now["changed"][0] + " 已改动"
    status = "verification: " + now["verification"]
    summary = "changed: " + json.dumps(now["changed"], ensure_ascii=False)
    draw.text((54, 107), claim, SOFT, mono, anchor="ls")
    draw.text((54, 148), caution, SOFT, body, anchor="ls")
    draw.text((634, 107), file, AMBER, body, anchor="ls")
    draw.text((634, 148), status, AMBER, mono, anchor="ls")
    draw.text((WIDTH // 2, 222), summary, BLUE, mono, anchor="ms")
    save(image, "stale-check.png", "\n".join([claim, caution, file, status, summary]))


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    draw_note(handoff_example())
    draw_stale(*stale_example())
