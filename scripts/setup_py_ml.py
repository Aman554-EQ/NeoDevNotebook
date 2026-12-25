"""`pnpm setup:py:ml`: create .venv-ml/ with the exact packages in requirements-ml.txt.

The ML and LLM notebook runner (`pnpm notebooks`, `pnpm verify:ml`) uses this environment. It is
separate from .venv-verify/ because PyTorch with CUDA is several GB. Safe to re-run.
Ends with a GPU check, so a PyTorch build that can't use this machine's GPU is caught at once.
"""

import subprocess
import sys
import venv
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VENV = ROOT / ".venv-ml"

GPU_CHECK = """
import torch
print(f"torch {torch.__version__}")
if torch.cuda.is_available():
    x = torch.randn(256, 256, device="cuda")
    (x @ x).sum().item()
    print(f"GPU: {torch.cuda.get_device_name(0)} (matmul OK)")
else:
    print("GPU: none found; GPU cells will run on CPU")
"""


def main() -> int:
    if sys.version_info < (3, 13):
        print(f"✗ Python 3.13+ is required (this is {sys.version.split()[0]})")
        return 1
    if not VENV.exists():
        print(f"Creating {VENV.name}/ ...")
        venv.create(VENV, with_pip=True)
    python = VENV / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python")
    subprocess.run([python, "-m", "pip", "install", "-q", "--upgrade", "pip"], check=True)
    subprocess.run([python, "-m", "pip", "install", "-q", "-r", ROOT / "requirements-ml.txt"], check=True)
    subprocess.run([python, "-c", GPU_CHECK], check=True)
    print(f"✓ {VENV.name}/ is ready ({python})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
