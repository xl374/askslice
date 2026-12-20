"""Package the full plugin and its standalone Agent Skill from the same checkout."""
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
SKILL = "skills/askslice/"


def tracked_files() -> list[str]:
    output = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
    files = []
    for raw in output.split(b"\0"):
        if not raw:
            continue
        name = raw.decode("utf-8")
        parts = PurePosixPath(name).parts
        # .git* includes repository-only files such as .github and .gitignore.
        if name.endswith(".zip") or any(p.startswith(".git") for p in parts):
            continue
        if "release" in parts[:-1] or "node_modules" in parts[:-1]:
            continue
        files.append(name)
    if not files or len(set(files)) != len(files):
        raise ValueError("Expected unique tracked files in an AskSlice checkout")
    return sorted(files)


def write_archive(target: Path, files: list[str], prefix: str = "") -> None:
    """Keep paths relative to the selected root, including all skill resources."""
    names = [path.removeprefix(prefix) for path in files]
    if len({name.casefold() for name in names}) != len(names):
        raise ValueError("Ambiguous archive paths")
    with ZipFile(target, "w") as archive:
        for path, name in zip(files, names):
            source = ROOT / path
            if source.resolve() != source or not source.is_file():
                raise ValueError(f"Missing or linked source: {path}")
            entry = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, source.read_bytes(), compress_type=ZIP_DEFLATED)
    with ZipFile(target) as archive:
        if archive.testzip() or archive.namelist() != names:
            raise ValueError(f"Archive validation failed: {target.name}")


def build(out: Path) -> tuple[Path, Path]:
    files = tracked_files()
    skill_files = [path for path in files if path.startswith(SKILL)]
    guides = [p for p in skill_files if PurePosixPath(p).name.casefold() == "skill.md"]
    if guides != [SKILL + "SKILL.md"]:
        raise ValueError("The standalone skill needs exactly one root SKILL.md")
    out.mkdir(exist_ok=True, parents=True)
    plugin = out / "AskSlice.zip"
    skill = out / "AskSlice-Skill.zip"
    with tempfile.TemporaryDirectory(dir=out) as temp:
        staging = Path(temp)
        write_archive(staging / plugin.name, files)
        write_archive(staging / skill.name, skill_files, SKILL)
        for target in (plugin, skill):
            (staging / target.name).replace(target)
    return plugin, skill


if __name__ == "__main__":
    directory = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "release"
    for archive in build(directory):
        print(archive)
