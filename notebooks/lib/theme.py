"""Dark, book-compatible matplotlib theme and notebook output staging."""

from __future__ import annotations

import json
import os
from pathlib import Path

import matplotlib
import matplotlib.pyplot as plt

# Categorical order validated for the coal chart surface.  Poker red/green are
# reserved for status/accent use, never as the only series identity.
PALETTE = ("#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#9085e9")
SURFACE = "#161614"
PANEL = "#1d1d1a"
TEXT = "#e8e6df"
MUTED = "#a9a59b"
GRID = "#3a3a33"
BRASS = "#c9a86a"
BLUE_RAMP = ("#102a4c", "#1b4f86", "#3987e5", "#7db3f0", "#c7e1fb")
BUCKET_COLORS = ("#3987e5", "#d95926", "#199e70", "#9085e9")


def apply_theme() -> None:
    plt.rcParams.update(
        {
            "figure.facecolor": SURFACE,
            "savefig.facecolor": SURFACE,
            "axes.facecolor": PANEL,
            "axes.edgecolor": GRID,
            "axes.labelcolor": TEXT,
            "axes.titlecolor": TEXT,
            "axes.grid": True,
            "grid.color": GRID,
            "grid.alpha": 0.55,
            "text.color": TEXT,
            "xtick.color": MUTED,
            "ytick.color": MUTED,
            "font.family": "DejaVu Sans",
            "font.size": 10,
            "axes.titlesize": 12,
            "axes.labelsize": 10,
            "legend.frameon": False,
            "legend.labelcolor": TEXT,
            "figure.constrained_layout.use": True,
            "savefig.dpi": 160,
            "savefig.bbox": "tight",
            "savefig.pad_inches": 0.08,
        }
    )


def repo_root() -> Path:
    current = Path.cwd().resolve()
    for candidate in (current, *current.parents):
        if (candidate / "book" / "book.toml").exists():
            return candidate
    raise RuntimeError("could not find the repository root")


def _output_dir(notebook_id: str) -> Path:
    root = repo_root()
    default = root / "notebooks" / "out" / notebook_id
    return Path(os.environ.get("POKER_NOTEBOOK_OUT", default))


class NotebookOutput:
    """Staging helper: figures, findings, and a machine-readable sidecar."""

    def __init__(self, notebook_id: str, seed: int, trials: int, model: str = "python-teaching-model"):
        self.notebook_id = notebook_id
        self.seed = seed
        self.trials = trials
        self.model = model
        self.dir = _output_dir(notebook_id)
        self.figures_dir = self.dir / "figures"
        self.figures_dir.mkdir(parents=True, exist_ok=True)
        self.figures: list[dict] = []
        self.findings_parts: list[str] = []
        apply_theme()

    def provenance(self, extra: str = "") -> str:
        suffix = f" · {extra}" if extra else ""
        return (
            f"Notebook model · seed {self.seed} · {self.trials:,} trials · "
            f"parity-checked · not an analyzer run{suffix}"
        )

    def figure(
        self,
        fig,
        name: str,
        *,
        alt: str,
        caption: str,
        show: bool = True,
    ) -> str:
        if not alt.strip():
            raise ValueError("every notebook figure needs non-empty alt text")
        path = self.figures_dir / f"{name}.png"
        fig.savefig(path, metadata={"Software": None}, facecolor=SURFACE)
        self.figures.append(
            {
                "name": name,
                "file": f"book/src/images/notebooks/{name}.png",
                "alt": alt,
                "caption": caption,
            }
        )
        if show:
            try:
                from IPython.display import display

                display(fig)
            except Exception:
                plt.show()
        plt.close(fig)
        return str(path)

    def findings(self, markdown: str) -> None:
        self.findings_parts.append(markdown.rstrip() + "\n")

    def finalize(self, extra_provenance: str = "") -> None:
        footer = f"\n\n*{self.provenance(extra_provenance)}*\n"
        findings = "\n".join(self.findings_parts).rstrip() + footer
        (self.dir / "findings.md").write_text(findings, encoding="utf-8")
        sidecar = {
            "notebook": self.notebook_id,
            "seed": self.seed,
            "trials": self.trials,
            "model": self.model,
            "figures": self.figures,
        }
        (self.dir / "sidecar.json").write_text(
            json.dumps(sidecar, indent=2, sort_keys=True) + "\n", encoding="utf-8"
        )
