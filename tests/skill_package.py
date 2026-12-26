"""Test the actual skill asset in isolation. Requires Python 3.11+ and Node 20+."""
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "release"
PREFIX = "skills/askslice/"


class SkillPackage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        temp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        cls.folder = Path(temp.name) / "技能 import" / "askslice"
        with ZipFile(ASSETS / "AskSlice-Skill.zip") as skill:
            for name in skill.namelist():
                path = PurePosixPath(name)
                if path.is_absolute() or ".." in path.parts or "\\" in name or ":" in name:
                    raise ValueError(f"Unsafe path in skill: {name}")
            skill.extractall(cls.folder)
        cls.guide = (cls.folder / "SKILL.md").read_text(encoding="utf-8")

    def runner(self, *args, request=None):
        data = subprocess.check_output(
            ["node", str(self.folder / "scripts/ask.cjs"), *args],
            cwd=self.folder.parent,
            input=json.dumps(request).encode() if request is not None else b"",
            env={**os.environ, "NODE_PATH": ""},
        )
        return json.loads(data)

    def call(self, name, **params):
        return self.runner("-", request={"name": "askslice_" + name, "arguments": params})

    def test_one_entry_point_and_exact_plugin_resources(self):
        with ZipFile(ASSETS / "AskSlice.zip") as plugin, ZipFile(ASSETS / "AskSlice-Skill.zip") as skill:
            self.assertIsNone(skill.testzip())
            names = skill.namelist()
            guides = [n for n in names if PurePosixPath(n).name.lower() == "skill.md"]
            self.assertEqual(guides, ["SKILL.md"])
            self.assertEqual(len(names), len({n.casefold() for n in names}))
            expected = [n.removeprefix(PREFIX) for n in plugin.namelist() if n.startswith(PREFIX)]
            self.assertCountEqual(names, expected)
            for name in names:
                self.assertEqual(skill.read(name), plugin.read(PREFIX + name), name)
                self.assertEqual(skill.read(name), (ROOT / PREFIX / name).read_bytes(), name)
            self.assertEqual(skill.read("LICENSE"), plugin.read("LICENSE"))
            self.assertNotIn("setup.cjs", names)

    def test_metadata_and_links(self):
        start, front, _ = self.guide.split("---\n", 2)
        self.assertEqual(start, "")
        pkg = json.loads((ROOT / "package.json").read_bytes())
        self.assertIn("name: " + pkg["name"], front.splitlines())
        self.assertRegex(front, r"(?m)^description: \S")
        self.assertIn('  version: "' + pkg["version"] + '"', front.splitlines())
        for target in re.findall(r"\]\(([^)\s]+)\)", self.guide):
            self.assertTrue((self.folder / target).is_file(), target)

    def test_replay_from_extracted_skill(self):
        with tempfile.TemporaryDirectory() as root:
            old, new = Path(root) / "old", Path(root) / "new"
            for folder, op in [(old, "||"), (new, "??")]:
                folder.mkdir()
                (folder / "cart.js").write_text("module.exports = n => n " + op + " 1")
                (folder / "cart.test.js").write_text(
                    "require('node:test')('zero', () => require('node:assert/strict').equal(require('./cart')(0), 0))")
            cmd = ["node", str(self.folder / "audit/replay.cjs"), "--zh", "--run-trusted",
                   str(old.resolve()), str(new.resolve()), "--allow", "cart.js"]
            good = json.loads(subprocess.check_output(cmd))
            self.assertEqual(good["status"], "observed")
            self.assertEqual(good["evidence"][0]["name"], "zero")
            (new / "cart.js").write_bytes((old / "cart.js").read_bytes())
            proc = subprocess.run(cmd, capture_output=True)
            self.assertEqual(proc.returncode, 1)
            self.assertIn("no_reproduction", json.loads(proc.stdout)["issues"])
            self.assertEqual(subprocess.run(cmd[:2], capture_output=True).returncode, 2)

    def test_tools_work_outside_the_repository(self):
        tools = self.runner("--list")
        self.assertEqual(len(tools), 10)
        self.assertEqual(tools, json.loads((self.folder / "references/tools.json").read_bytes()))

    def test_chinese_handoff_without_project_access(self):
        packet = self.call("handoff", goal="完成简历", requirements=["不要编造数据"], next="写一句话")
        self.assertIn("不要编造数据", packet["note"])
        state = self.call("resume", note=packet["note"])
        self.assertEqual(state["next"], "写一句话")
        self.assertEqual(state["verification"], "unverified")

    def test_documented_self_check(self):
        check = self.guide.split("### Optional self-check\n", 1)[1].split("\n## ", 1)[0]
        before = json.loads(re.search(r"```json\n(.*?)\n```", check, re.S)[1])
        after = json.loads(re.search(r'`(\[\{"path":.*?\}\])`', check)[1])
        self.assertEqual(before["files"], [{"path": "sample.txt", "text": "A"}])
        self.assertEqual(after, [{"path": "sample.txt", "text": "B"}])
        checkpoint = self.call("handoff", **before)["checkpoint"]
        same = self.call("resume", checkpoint=checkpoint, files=before["files"])
        self.assertEqual(same["verification"], "reported_only")
        changed = self.call("resume", checkpoint=checkpoint, files=after)
        self.assertEqual(changed["verification"], "stale")
        self.assertEqual(changed["changed"], ["sample.txt"])

    def test_audit_survives_standalone_skill_handoff(self):
        def audit(**args):
            return json.loads(subprocess.check_output(
                ["node", str(self.folder / "audit/run.cjs")],
                cwd=self.folder.parent, input=json.dumps(args).encode(),
                env={**os.environ, "NODE_PATH": ""},
            ))

        section = self.guide.split("## Check delivery / 逐条验收", 1)[1].split("\n## ", 1)[0]
        payload = json.loads(re.search(r"```json\n(.*?)\n```", section, re.S)[1])
        before = audit(**payload)
        self.assertEqual([r["status"] for r in before["rows"]], ["baseline", "reported"])
        self.assertEqual(before["matched"], 0)
        after = audit(language="zh", record=before["record"], files=[{"path": "sample.txt", "text": "B"}])
        self.assertEqual([r["status"] for r in after["rows"]], ["changed", "stale"])
        self.assertIn("记录过期", after["summary"])

    def test_strict_cli_exit_codes_and_real_file_drift(self):
        def invoke(data, expected, *args):
            proc = subprocess.run(
                ["node", str(self.folder / "audit/run.cjs"), "--strict", *args],
                cwd=self.folder.parent, input=json.dumps(data).encode(),
                capture_output=True, timeout=15,
            )
            self.assertEqual(proc.returncode, expected, proc.stderr)
            if expected != 2:
                return json.loads(proc.stdout)

        sample = self.folder.parent / "example.txt"
        sample.write_text("before", encoding="utf8")
        spec = {"requirements": [{"id": "A", "title": "Keep original", "kind": "unchanged", "path": sample.name}]}
        result = invoke(spec, 1, "--files", sample.name)
        invoke(result, 0, "--resume", "--files", sample.name)
        sample.write_text("after", encoding="utf8")
        changed = invoke(result, 1, "--resume", "--files", sample.name)
        self.assertEqual(changed["rows"][0]["status"], "changed")
        invoke(spec, 2)
        invoke({**spec, "files": []}, 2, "--files", sample.name)

    def test_change_and_resume_in_three_separate_processes(self):
        def invoke(data, *args):
            return json.loads(subprocess.check_output(
                ["node", str(self.folder / "audit/run.cjs"), *args],
                input=json.dumps(data).encode(), timeout=15, cwd=self.folder.parent,
            ))

        example = json.loads((self.folder / "references/resume-example.json").read_bytes())
        before = invoke(example["start"])
        after = invoke({**example["update"], "record": before["record"]})
        self.assertEqual(after["next"], ["mobile"])
        self.assertEqual(after["matched"], 1)
        self.assertEqual(after["record"]["history"][0]["replacedBy"], "hide")
        note = invoke({"record": after["record"], "language": "zh", "files": example["update"]["files"]}, "--brief")
        self.assertNotIn("record", note)
        self.assertIn("首页不显示版本号", note["note"])
        self.assertNotIn("首页写上版本号", note["note"])
        restored = self.call("resume", note=note["note"])
        self.assertIn(example["update"]["progress"]["next"], restored["next"])

    def test_strict_resume_with_a_revised_protection_check(self):
        def check(data, *args):
            proc = subprocess.run(["node", str(self.folder / "audit/run.cjs"), *args],
                                  input=json.dumps(data).encode(), capture_output=True,
                                  timeout=15, cwd=self.folder.parent)
            return proc.returncode, json.loads(proc.stdout)

        sample = self.folder.parent / "protected.txt"
        sample.write_text("original", encoding="utf8")
        lock = {"id": "p", "title": "keep file", "kind": "unchanged", "path": sample.name}
        code, before = check({"requirements": [lock]}, "--files", sample.name)
        self.assertEqual(code, 0)
        sample.write_text("changed", encoding="utf8")
        code, after = check({"record": before["record"], "changes": [
            {"id": "p", "replaceWith": {**lock, "id": "p2"}, "reason": "rephrase"}
        ]}, "--strict", "--files", sample.name)
        self.assertEqual(code, 1)
        self.assertEqual(after["rows"][0]["status"], "changed")
        sample.write_text("original", encoding="utf8")
        code, restored = check(after, "--strict", "--resume", "--files", sample.name)
        self.assertEqual(code, 0)
        self.assertEqual(restored["matched"], 1)

    def test_review_apply_zip_round_trip_and_undo(self):
        example = json.loads((self.folder / "references/example.json").read_bytes())
        files = example["arguments"]["files"]
        version = self.call("inspect", **example["arguments"])["versions"][0]
        ranges = [{"path": version["path"], "from": 2, "to": 2}]
        line = self.call("read", files=files, ranges=ranges)["results"][0]["text"]
        self.assertIn("quantity || 1", line)
        hits = self.call("find", files=files, terms=["quantity || 1"])["results"][0]["hits"]
        self.assertEqual(len(hits), 1)
        hit = hits[0]
        self.assertEqual(hit["path"], version["path"])
        self.assertTrue(hit["from"] <= 2 <= hit["to"])
        self.assertEqual(hit["text"].splitlines()[2 - hit["from"]], line)
        edits = [{**version, "before": "quantity || 1", "after": "quantity ?? 1"}]
        self.assertTrue(self.call("review", files=files, edits=edits)["ok"])
        change = self.call("apply", files=files, edits=edits, approved=True)
        self.assertFalse(change["written"])
        self.assertIn("quantity ?? 1", change["files"][0]["text"])
        data = self.call("export", files=change["files"])["zipBase64"]
        reopened = self.call("import", zipBase64=data)["files"]
        self.assertEqual(reopened, change["files"])
        undo = self.call("undo", files=reopened, undo=change["undo"], approved=True)
        self.assertEqual(undo["files"], files)


if __name__ == "__main__":
    unittest.main(verbosity=2)
