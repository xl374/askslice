"""Build AskSlice.zip from a local Git checkout without publishing it."""
from pathlib import Path, PurePosixPath
import subprocess
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]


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


def build(out: Path) -> Path:
    files = tracked_files()
    out.mkdir(exist_ok=True, parents=True)
    target = out / "AskSlice.zip"
    with tempfile.TemporaryDirectory(dir=out) as temp:
        staging = Path(temp) / target.name
        with ZipFile(staging, "w") as archive:
            for name in files:
                source = ROOT / name
                if source.resolve() != source or not source.is_file():
                    raise ValueError(f"Missing or linked source: {name}")
                entry = ZipInfo(name, date_time=(2026, 1, 1, 0, 0, 0))
                entry.create_system = 3
                entry.external_attr = 0o100644 << 16
                archive.writestr(entry, source.read_bytes(), compress_type=ZIP_DEFLATED)
        with ZipFile(staging) as archive:
            if archive.testzip() or archive.namelist() != files:
                raise ValueError("Archive validation failed")
        staging.replace(target)
    return target


if __name__ == "__main__":
    directory = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / "release"
    print(build(directory))
