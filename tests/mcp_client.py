"""Verify the plugin through the official MCP client. No AI account is used."""
import asyncio
import base64
import io
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile

import httpx
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.client.streamable_http import streamable_http_client


ROOT = Path(__file__).resolve().parents[1]
FILES = [{"path": "代码/cart.ts", "text": "quantity || 1\n"}]
TOKEN = "only-for-local-integration-tests"


async def invoke(session, name, **arguments):
    item = await session.call_tool("askslice_" + name, arguments)
    assert not item.isError, item
    data = json.loads(item.content[0].text)
    assert item.structuredContent == data
    return data


async def exercise(channel, transport):
    async with ClientSession(channel[0], channel[1]) as session:
        init = await session.initialize()
        assert init.serverInfo.name == "askslice"
        await session.send_ping()
        prompts = await session.list_prompts()
        assert {p.name for p in prompts.prompts} == {"handoff", "resume"}
        assert (await session.get_prompt("handoff")).messages[0].role == "user"
        names = {t.name for t in (await session.list_tools()).tools}
        assert len(names) == (11 if transport == "audit-stdio" else 10)
        visited = set()

        async def use(name, **kwargs):
            visited.add("askslice_" + name)
            return await invoke(session, name, **kwargs)

        # The local process has a bundle. Pass [] to deliberately omit it.
        options = {"files": []} if transport in ("stdio", "audit-stdio") else {}
        plain = await use("handoff", goal="给面试官写回信", next="起草短信", **options)
        assert "起草短信" in plain["note"]
        continuation = await use("resume", note=plain["note"], **options)
        assert continuation["next"] == "起草短信"
        assert (await session.get_prompt("resume", arguments={"note": plain["note"]})).messages

        archive = io.BytesIO()
        with ZipFile(archive, "w", compression=ZIP_DEFLATED) as z:
            z.writestr("代码/cart.ts", FILES[0]["text"])
            z.writestr(".env", "skip-me")
        encoded = base64.b64encode(archive.getvalue()).decode()
        unpacked = await use("import", zipBase64=encoded)
        assert unpacked["files"] == FILES and unpacked["skipped"] == 1
        inventory = await use("inspect", files=FILES, question="排查 代码/cart.ts:1")
        if transport in ("stdio", "audit-stdio"):
            assert (await use("inspect"))["versions"] == inventory["versions"]

        ranges = [{"path": "代码/cart.ts", "from": 1, "to": 1}]
        read = await use("read", files=FILES, ranges=ranges)
        assert read["results"][0]["text"] == "quantity || 1"
        found = await use("find", files=FILES, terms=["quantity"])
        assert found["results"][0]["hits"][0]["from"] == 1

        edits = [{**inventory["versions"][0], "before": "||", "after": "??"}]
        reviewed = await use("review", files=FILES, edits=edits)
        assert reviewed["ok"] and not reviewed["written"]
        original = await use("handoff", files=FILES, goal="修复数量为零", checks=["旧版本测试通过"])
        state = await use("resume", files=FILES, checkpoint=original["checkpoint"])
        assert state["verification"] == "reported_only"
        changed = await use("apply", files=FILES, edits=edits, approved=True)
        assert changed["files"][0]["text"] == "quantity ?? 1\n"
        status = await use("resume", files=changed["files"], checkpoint=original["checkpoint"])
        assert status["changed"] == ["代码/cart.ts"] and status["verification"] == "stale"
        status = await use("resume", files=changed["files"], note=original["note"])
        assert status["verification"] == "stale"
        stale = await use("review", files=changed["files"], edits=edits)
        assert not stale["ok"] and stale["review"][0]["reason"] == "stale"

        output = await use("export", files=changed["files"])
        with ZipFile(io.BytesIO(base64.b64decode(output["zipBase64"]))) as z:
            assert z.read("代码/cart.ts") == b"quantity ?? 1\n"
        restored = await use("undo", files=changed["files"], undo=changed["undo"], approved=True)
        assert restored["files"] == FILES
        bad = await session.call_tool(
            "askslice_apply", {"files": FILES, "edits": edits, "approved": False}
        )
        assert bad.isError
        if transport == "audit-stdio":
            scope = await use("audit", view="compare", before=changed["files"], allow=[])
            assert scope["outside"] == [FILES[0]["path"]] and not scope["tests"]
            start = await use("audit", requirements=[
                {"id": "a", "title": "保护文件", "kind": "unchanged", "path": FILES[0]["path"]},
                {"id": "b", "title": "执行测试", "watch": [FILES[0]["path"]]},
            ], reports=[{"id": "b", "source": "ci", "outcome": "pass", "detail": "ok"}])
            assert start["origin"] == "bundle" and start["matched"] == 0
            again = await use("audit", record=start["record"])
            assert again["matched"] == 1 and again["next"] == ["b"]
            review = await use("audit", record=start["record"], files=changed["files"])
            assert [row["status"] for row in review["rows"]] == ["changed", "stale"]
            revised = await use("audit", record=start["record"], changes=[
                {"id": "b", "reason": "用户改为手机验收", "replaceWith": {"id": "phone", "title": "手机验收"}}
            ], progress={"id": "phone", "done": "准备好手机", "next": "打开首页"})
            assert revised["next"] == ["phone"]
            note = await use("audit", record=revised["record"], view="brief", language="zh")
            assert "record" not in note and "执行测试" not in note["note"]
            restored = await use("resume", note=note["note"])
            assert "打开首页" in restored["next"]
        assert visited == names
        print(transport, init.protocolVersion, "passed", len(names), "tools, 2 prompts, drift and undo")


async def exercise_http(root):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    proc = subprocess.Popen(
        ["node", str(root / "http.cjs")],
        env={**os.environ, "PORT": str(port), "ASKSLICE_ORIGIN": base, "ASKSLICE_TOKEN": TOKEN},
        stderr=subprocess.PIPE,
    )
    try:
        assert b"listening" in proc.stderr.readline()
        async with httpx.AsyncClient(trust_env=False) as client:
            spec = (await client.get(base + "/openapi.json")).json()
            assert len(spec["paths"]) == 10
            assert (await client.post(base + "/mcp")).status_code == 401
            client.headers.update({"Authorization": "Bearer " + TOKEN})
            bad = await client.post(base + "/mcp", headers={"Origin": "https://unrelated.example"})
            assert bad.status_code == 403
            sent = await client.post(base + "/v1/askslice_handoff", json={"goal": "a case study"})
            received = await client.post(base + "/v1/askslice_resume", json={"note": sent.json()["note"]})
            assert received.json()["goal"] == "a case study"
            found = await client.post(base + "/v1/askslice_find", json={"terms": ["||"], "files": FILES})
            assert found.json()["results"][0]["hits"]
            async with streamable_http_client(base + "/mcp", http_client=client) as channel:
                await exercise(channel, "HTTP")
    finally:
        proc.terminate()
        proc.wait(timeout=5)


async def one_call(root, name, **arguments):
    params = StdioServerParameters(command="node", args=[str(root / "mcp.cjs")])
    async with stdio_client(params) as pair:
        async with ClientSession(*pair) as session:
            await session.initialize()
            return await invoke(session, name, **arguments)


async def cross_install(roots):
    """Use the files at four different installation paths with no shared memory."""
    first, second, third, last = roots
    packet = await one_call(first, "handoff", goal="修复购物车", next="检查零数量", files=FILES)
    incoming = await one_call(second, "resume", files=FILES, note=packet["note"])
    assert incoming["next"] == "检查零数量" and incoming["comparison"] == "same"
    edit = {**incoming["versions"][0], "before": "||", "after": "??"}
    changed = await one_call(third, "apply", files=FILES, edits=[edit], approved=True)
    received = await one_call(last, "resume", files=changed["files"], note=packet["note"])
    assert received["verification"] == "stale"
    print("Passed handoff across four independent plugin instances.")


async def main(paths):
    if len(paths) == 4:
        return await cross_install(paths)
    if len(paths) > 1:
        raise ValueError("Supply a single plugin root or four roots for a cross-install test.")
    root = paths[0] if paths else ROOT
    with tempfile.TemporaryDirectory() as temp:
        bundle = Path(temp) / "p.json"
        bundle.write_text(json.dumps({"files": FILES}), encoding="utf8")
        params = StdioServerParameters(
            command="node", args=[str(root / "mcp.cjs"), "--bundle", str(bundle)]
        )
        async with stdio_client(params) as pair:
            await exercise(pair, "stdio")
        extended = StdioServerParameters(command="node", args=[str(root / "server.cjs"), "--bundle", str(bundle)])
        async with stdio_client(extended) as pair:
            await exercise(pair, "audit-stdio")
        assert json.loads(bundle.read_text(encoding="utf8"))["files"] == FILES
    await exercise_http(root)


if __name__ == "__main__":
    asyncio.run(main([Path(arg).resolve() for arg in sys.argv[1:]]))
