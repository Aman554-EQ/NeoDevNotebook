"""`pnpm notebooks` / `pnpm verify:ml`: run the notebook cells of ML/LLM lessons and record outputs.

Each lesson's ```python cell blocks run in order in one interpreter (.venv-ml, see
`pnpm setup:py:ml`), on this machine's GPU for cells flagged `gpu`. What they print, the value of
their last expression, their figures (SVG) and timings are saved to
content/<module>/outputs/<lesson>.json and content/<module>/outputs/<lesson>/cell-NN-k.svg, which
the lesson page renders and the .ipynb export includes.

usage: python scripts/run_notebooks.py [--check] [--only <lesson-slug>]
  --check  run again and fail if any output differs from the recording (timings are ignored)

Steps: collect cells (scripts/verify-content.ts --notebooks-only → .cache/notebooks.json), run them,
then (without --check) export the .ipynb files (scripts/gen-notebooks.ts).
Interpreter: $ML_PYTHON, else .venv-ml.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOTEBOOKS = ROOT / ".cache" / "notebooks.json"
KERNEL = ROOT / "scripts" / "notebook_kernel.py"
TIMEOUT_S = 60 * 60
DATA_CACHE = ROOT / ".cache" / "ml-data"


def link_dir(link: Path, target: Path) -> None:
    """A directory link that needs no admin rights (a junction on Windows, a symlink elsewhere)."""
    if os.name == "nt":
        subprocess.run(["cmd", "/c", "mklink", "/J", str(link), str(target)], check=True,
                       capture_output=True)
    else:
        link.symlink_to(target, target_is_directory=True)


def unlink_dir(link: Path) -> None:
    """Remove only the link, never the cached files behind it."""
    if os.name == "nt":
        if link.exists() or os.path.lexists(link):
            os.rmdir(link)
    elif link.is_symlink():
        link.unlink()


def interpreter() -> str:
    if os.environ.get("ML_PYTHON"):
        return os.environ["ML_PYTHON"]
    for candidate in (ROOT / ".venv-ml" / "Scripts" / "python.exe", ROOT / ".venv-ml" / "bin" / "python"):
        if candidate.exists():
            return str(candidate)
    raise SystemExit("✗ .venv-ml not found. Run `pnpm setup:py:ml` first.")


def execute(job: dict, python: str) -> dict:
    # A fresh folder per lesson, like a new Kaggle session: files a cell writes don't leak.
    # Downloaded datasets (MNIST, CIFAR-10) and pretrained weights are the exception: `data/` in the
    # lesson's folder links to .cache/ml-data, and the torch / Hugging Face weight caches are .cache/torch and .cache/huggingface, so they are
    # downloaded once per machine, not once per run (Kaggle keeps them in its working dir the same way).
    with tempfile.TemporaryDirectory(prefix=f"nb-{job['lesson']}-") as tmp:
        link = Path(tmp) / "data"
        DATA_CACHE.mkdir(parents=True, exist_ok=True)
        link_dir(link, DATA_CACHE)
        try:
            result = subprocess.run(
                [python, "-E", "-s", "-X", "utf8", str(KERNEL)],
                input=json.dumps(job).encode("utf-8"),
                capture_output=True,
                timeout=TIMEOUT_S,
                cwd=tmp,
                env={
                    **os.environ,
                    "PYTHONIOENCODING": "utf-8",
                    "PYTHONHASHSEED": "0",
                    "TORCH_HOME": str(ROOT / ".cache" / "torch"),
                    "HF_HOME": str(ROOT / ".cache" / "huggingface"),
                    "HF_HUB_DISABLE_PROGRESS_BARS": "1",
                    "TRANSFORMERS_VERBOSITY": "error",
                    "CUBLAS_WORKSPACE_CONFIG": ":4096:8",
                },
            )
        finally:
            unlink_dir(link)
    stderr = result.stderr.decode("utf-8", "replace")
    if result.returncode != 0:
        raise SystemExit(stderr.strip() or f"✗ {job['lesson']}: kernel exited with {result.returncode}")
    return json.loads(result.stdout.decode("utf-8"))


def comparable(record: dict) -> dict:
    cells = [{k: v for k, v in c.items() if k != "seconds"} for c in record["cells"]]
    return {"cells": cells}


def save(record: dict) -> None:
    out_dir = ROOT / "content" / record["module"] / "outputs"
    fig_dir = out_dir / record["lesson"]
    if fig_dir.exists():
        shutil.rmtree(fig_dir)
    for cell in record["cells"]:
        for image in cell["images"]:
            fig_dir.mkdir(parents=True, exist_ok=True)
            (fig_dir / image["name"]).write_text(image["svg"], encoding="utf-8", newline="\n")
        cell["images"] = [image["name"] for image in cell["images"]]
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / f"{record['lesson']}.json").write_text(
        json.dumps(record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n"
    )


def stored(module: str, lesson: str) -> dict | None:
    file = ROOT / "content" / module / "outputs" / f"{lesson}.json"
    if not file.exists():
        return None
    record = json.loads(file.read_text(encoding="utf-8"))
    for cell in record["cells"]:
        cell["images"] = [
            {"name": n, "svg": (file.parent / lesson / n).read_text(encoding="utf-8")} for n in cell["images"]
        ]
    return record


def tsx(script: str, *args: str) -> None:
    cli = ROOT / "node_modules" / "tsx" / "dist" / "cli.mjs"
    subprocess.run(["node", str(cli), str(ROOT / "scripts" / script), *args], cwd=ROOT, check=True)


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    tsx("verify-content.ts", "--notebooks-only")
    jobs = json.loads(NOTEBOOKS.read_text(encoding="utf-8"))
    if "--only" in sys.argv:
        only = sys.argv[sys.argv.index("--only") + 1]
        jobs = [j for j in jobs if j["lesson"] == only]
    check = "--check" in sys.argv
    python = interpreter()
    differing = []
    for job in jobs:
        fresh = execute(job, python)
        where = f"{job['module']}/{job['lesson']}"
        total = sum(c["seconds"] for c in fresh["cells"])
        device = fresh["gpu"] if any(c["device"] != "cpu" for c in fresh["cells"]) else "CPU"
        if check:
            old = stored(job["module"], job["lesson"])
            if old is None or comparable(old) != comparable(fresh):
                differing.append(where)
                print(f"✗ {where}: output differs from the recording")
            else:
                print(f"✓ {where}: {len(fresh['cells'])} cells match ({total:.1f}s, {device})")
        else:
            save(fresh)
            print(f"✓ {where}: {len(fresh['cells'])} cells recorded ({total:.1f}s, {device})")
    if differing:
        print(f"✗ {len(differing)} notebook(s) differ — run `pnpm notebooks` and review the diff")
        return 1
    if not check:
        tsx("gen-notebooks.ts")
    print(f"✓ {len(jobs)} notebook(s) {'verified' if check else 'recorded'} with {python}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
