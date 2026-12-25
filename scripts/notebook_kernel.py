"""Runs one lesson's notebook cells in a single interpreter, like a Jupyter kernel.

Started by scripts/run_notebooks.py inside .venv-ml. Reads a job from stdin:
    {"module": ..., "lesson": ..., "cells": [{"index", "code", "flags", "hash"}]}
and prints one JSON document with, per cell: stdout, the value of the last expression (as a table
or text, like Out[n]), the error (cells flagged `raises`), the figures drawn (as SVG) and timing.

Figures: while recording, matplotlib draws with marker colours that the SVG then maps to the site's
CSS variables, so a plot follows the light/dark theme. Learners running the same code on Kaggle get
matplotlib's normal colours, because these settings exist only here.
"""

from __future__ import annotations

import ast
import contextlib
import importlib.metadata
import io
import json
import math
import re
import sys
import time
import traceback
import warnings

# Marker colour → CSS variable. Content uses matplotlib's default colour cycle ("C0", "C1", …).
INK, AXES, GRID = "#010101", "#020202", "#030303"
SERIES = ["#0a0001", "#0a0002", "#0a0003", "#0a0004", "#0a0005", "#0a0006"]
CSS_VARS = {
    INK: "var(--ink)",
    AXES: "var(--muted)",
    GRID: "var(--rule)",
    SERIES[0]: "var(--accent)",
    SERIES[1]: "var(--medium)",
    SERIES[2]: "var(--simple)",
    SERIES[3]: "var(--hard)",
    SERIES[4]: "var(--intuition)",
    SERIES[5]: "var(--math)",
}
MAX_ROWS = 12
PACKAGES = ["numpy", "pandas", "scipy", "matplotlib", "scikit-learn", "torch", "torchvision", "optuna", "xgboost", "lightgbm", "catboost"]


def setup_matplotlib():
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from cycler import cycler

    plt.rcParams.update(
        {
            "figure.figsize": (6.4, 3.8),
            "figure.dpi": 100,
            "svg.fonttype": "none",  # real <text>, so labels are crisp, small and searchable
            "svg.hashsalt": "neodevnotebook",  # stable element ids → stable files
            "font.family": "sans-serif",
            "font.size": 10,
            "text.color": INK,
            "axes.labelcolor": INK,
            "axes.titlecolor": INK,
            "xtick.color": AXES,
            "ytick.color": AXES,
            "xtick.labelcolor": INK,
            "ytick.labelcolor": INK,
            "axes.edgecolor": AXES,
            "axes.facecolor": "none",
            "figure.facecolor": "none",
            "savefig.facecolor": "none",
            "axes.grid": True,
            "grid.color": GRID,
            "grid.linewidth": 0.8,
            "legend.frameon": False,
            "legend.labelcolor": INK,
            "axes.prop_cycle": cycler(color=SERIES),
            "image.cmap": "viridis",
        }
    )
    # plt.show() is a no-op without a screen; the content keeps it so it also works on Kaggle.
    warnings.filterwarnings("ignore", message=".*non-interactive.*")
    warnings.filterwarnings("ignore", message=".*cannot be shown.*")
    return plt


def figure_svg(fig, prefix: str) -> str:
    titles = [ax.get_title() for ax in fig.axes if ax.get_title()]
    if fig._suptitle is not None and fig._suptitle.get_text():  # noqa: SLF001
        titles.insert(0, fig._suptitle.get_text())  # noqa: SLF001
    buf = io.StringIO()
    fig.savefig(buf, format="svg", bbox_inches="tight", metadata={"Date": None, "Creator": None})
    svg = buf.getvalue()
    svg = svg[svg.index("<svg") :]
    # matplotlib's <style> uses a `*` selector, which would leak into the page once inlined.
    svg = re.sub(r"<defs>\s*<style[^>]*>.*?</style>\s*</defs>", "", svg, flags=re.S)
    svg = re.sub(r"<style[^>]*>.*?</style>", "", svg, flags=re.S)
    svg = re.sub(r"<metadata>.*?</metadata>", "", svg, flags=re.S)
    for marker, var in CSS_VARS.items():
        svg = re.sub(re.escape(marker), var, svg, flags=re.I)
    # Several figures share one page: make element ids unique per figure.
    svg = re.sub(r'\bid="([^"]+)"', lambda m: f'id="{prefix}-{m[1]}"', svg)
    svg = re.sub(r"url\(#([^)]+)\)", lambda m: f"url(#{prefix}-{m[1]})", svg)
    svg = re.sub(r'href="#([^"]+)"', lambda m: f'href="#{prefix}-{m[1]}"', svg)
    # Responsive: keep the viewBox, drop the fixed pt size.
    width = re.search(r'<svg[^>]*\bwidth="([\d.]+)pt"', svg)
    max_px = round(float(width[1]) * 4 / 3) if width else 640
    svg = re.sub(r'(<svg[^>]*?)\s+width="[^"]*"', r"\1", svg, count=1)
    svg = re.sub(r'(<svg[^>]*?)\s+height="[^"]*"', r"\1", svg, count=1)
    label = "Figure: " + ("; ".join(titles) if titles else "plot")
    label = label.replace("&", "&amp;").replace('"', "&quot;").replace("<", "&lt;")
    svg = svg.replace(
        "<svg",
        f'<svg role="img" aria-label="{label}" style="width:100%;height:auto;max-width:{max_px}px"',
        1,
    )
    return re.sub(r"\n\s*\n", "\n", svg).strip() + "\n"


def scalar(v, decimals: int = 4) -> str:
    """One table cell, formatted roughly like pandas: dates without a midnight time, floats with
    at most `decimals` decimals (pandas' display.precision, capped at 4), NaN/NaT shown as such."""
    if isinstance(v, bool):
        return str(v)
    if hasattr(v, "strftime"):
        try:
            if v != v:  # NaT
                return "NaT"
            has_time = (v.hour, v.minute, v.second) != (0, 0, 0)
        except (AttributeError, TypeError):
            has_time = False
        return v.strftime("%Y-%m-%d %H:%M:%S" if has_time else "%Y-%m-%d")
    if isinstance(v, float) or type(v).__name__.startswith("float"):
        f = float(v)
        if math.isnan(f):
            return "NaN"
        if f == int(f) and abs(f) < 1e15:
            return f"{f:.1f}"
        if abs(f) < 10 ** -decimals:
            return f"{f:.3e}"
        return f"{f:.{decimals}f}".rstrip("0").rstrip(".")
    return str(v)


def describe(value):
    """The Out[n] of a cell: pandas objects become tables, everything else its repr."""
    try:
        import pandas as pd
    except ImportError:  # pragma: no cover - pandas is always installed in .venv-ml
        pd = None
    if pd is not None and isinstance(value, pd.Series):
        value = value.to_frame(name=value.name if value.name is not None else "")
    if pd is not None and isinstance(value, pd.DataFrame):
        shown = value.head(MAX_ROWS)
        decimals = min(4, int(pd.get_option("display.precision")))
        note = None
        if len(value) > MAX_ROWS:
            note = f"first {MAX_ROWS} of {len(value)} rows × {value.shape[1]} columns"
        return {
            "kind": "table",
            "columns": [str(c) for c in shown.columns],
            "index": [scalar(i, decimals) for i in shown.index],
            "rows": [[scalar(v, decimals) for v in row] for row in shown.itertuples(index=False)],
            **({"note": note} if note else {}),
        }
    return {"kind": "text", "text": repr(value)}


def run(job: dict) -> dict:
    plt = setup_matplotlib()
    gpu = None
    try:
        import torch

        if torch.cuda.is_available():
            gpu = torch.cuda.get_device_name(0)
    except ImportError:
        pass
    namespace: dict = {"__name__": "__main__"}
    outputs = []
    for cell in job["cells"]:
        index, flags = cell["index"], cell["flags"]
        tree = ast.parse(cell["code"], filename=f"<cell {index}>")
        last = tree.body.pop() if tree.body and isinstance(tree.body[-1], ast.Expr) else None
        stdout = io.StringIO()
        result = error = None
        started = time.perf_counter()
        caught: list = []
        try:
            with contextlib.redirect_stdout(stdout), warnings.catch_warnings(record=True) as caught:
                # Like Jupyter: each distinct warning is shown once per cell, below the printed output.
                warnings.simplefilter("always")
                # Deprecations inside libraries are hidden (as in Jupyter) unless the cell's own code triggers them.
                warnings.filterwarnings("ignore", category=DeprecationWarning)
                warnings.filterwarnings("ignore", category=PendingDeprecationWarning)
                warnings.filterwarnings("always", category=DeprecationWarning, module="__main__")
                warnings.filterwarnings("ignore", message=".*non-interactive.*")
                warnings.filterwarnings("ignore", message=".*cannot be shown.*")
                exec(compile(tree, f"<cell {index}>", "exec"), namespace)  # noqa: S102
                if last is not None:
                    value = eval(compile(ast.Expression(last.value), f"<cell {index}>", "eval"), namespace)  # noqa: S307
                    if value is not None:
                        result = describe(value)
        except Exception as exc:  # noqa: BLE001 - reported per cell
            if "raises" not in flags:
                raise SystemExit(
                    f"✗ {job['module']}/{job['lesson']} cell {index} failed:\n{traceback.format_exc()}"
                ) from None
            error = f"{type(exc).__name__}: {exc}"
        seconds = time.perf_counter() - started
        shown: list[str] = []
        for w in caught:
            # Library log lines can carry a clock time ("[00:28:21] WARNING: …"); drop it so recordings are stable.
            text = re.sub(r"\[\d{2}:\d{2}:\d{2}\] ", "", f"{w.category.__name__}: {w.message}")
            if text not in shown:
                shown.append(text)
        if "raises" in flags and error is None:
            raise SystemExit(f"✗ {job['module']}/{job['lesson']} cell {index} is flagged `raises` but ran without error")
        images = []
        for k, num in enumerate(plt.get_fignums(), start=1):
            fig = plt.figure(num)
            name = f"cell-{index:02d}-{k}.svg"
            images.append({"name": name, "svg": figure_svg(fig, f"{job['lesson']}-c{index}-{k}")})
            plt.close(fig)
        outputs.append(
            {
                "index": index,
                "hash": cell["hash"],
                "stdout": stdout.getvalue(),
                "result": result,
                "images": images,
                "error": error,
                **({"warnings": shown} if shown else {}),
                "seconds": round(seconds, 2),
                "device": gpu if ("gpu" in flags and gpu) else "cpu",
            }
        )
    packages = {}
    for name in PACKAGES:
        try:
            packages[name] = importlib.metadata.version(name)
        except importlib.metadata.PackageNotFoundError:
            pass
    return {
        "module": job["module"],
        "lesson": job["lesson"],
        "python": sys.version.split()[0],
        "packages": packages,
        "gpu": gpu,
        "cells": outputs,
    }


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    job = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    real_stdout = sys.stdout
    print(json.dumps(run(job), ensure_ascii=False), file=real_stdout)
