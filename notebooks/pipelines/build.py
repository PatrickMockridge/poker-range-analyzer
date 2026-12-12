"""Execute the notebooks and publish their artifacts into the book tree.

The source notebooks are clean (no outputs).  This script executes a staged
copy, exports a self-contained dark HTML page, copies figures/findings into
the book, and writes the manifest that the Node-only checker reads.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import nbformat
from nbclient import NotebookClient
from nbconvert import HTMLExporter
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
NOTEBOOKS = ROOT / "notebooks"
DATA = NOTEBOOKS / "data"
OUT = NOTEBOOKS / "out"
BOOK = ROOT / "book" / "src"
REGISTRY = NOTEBOOKS / "registry.json"
MANIFEST = NOTEBOOKS / "manifest.json"


def sha256(path: Path) -> str:
    import hashlib

    digest = hashlib.sha256()
    digest.update(path.read_bytes())
    return digest.hexdigest()


def normalize(notebook):
    for index, cell in enumerate(notebook.cells):
        # nbformat assigns random ids to cells that lack one.  Use a stable id
        # so the source copy, executed notebook, and HTML hash deterministically.
        cell.id = f"cell-{index:03d}"
        cell.outputs = []
        cell.execution_count = None
        if "execution" in cell.metadata:
            del cell.metadata["execution"]
    metadata = {
        "kernelspec": notebook.metadata.get("kernelspec", {
            "display_name": "Python 3",
            "language": "python",
            "name": "python3",
        }),
        "language_info": {"name": "python", "version": "3.12"},
    }
    notebook.metadata = metadata
    return notebook


def execute(source: Path, notebook_id: str):
    notebook = normalize(nbformat.read(source, as_version=4))
    OUT.mkdir(parents=True, exist_ok=True)
    notebook_out = OUT / notebook_id
    if notebook_out.exists():
        shutil.rmtree(notebook_out)
    notebook_out.mkdir(parents=True)
    staged = OUT / "executed" / f"{notebook_id}.ipynb"
    staged.parent.mkdir(parents=True, exist_ok=True)
    env = {
        "POKER_NOTEBOOK_BUILD": "1",
        "POKER_NOTEBOOK_OUT": str(notebook_out),
    }
    old = {key: os.environ.get(key) for key in env}
    os.environ.update(env)
    try:
        client = NotebookClient(
            notebook,
            timeout=900,
            kernel_name="python3",
            resources={"metadata": {"path": str(NOTEBOOKS)}},
        )
        client.execute()
    finally:
        for key, value in old.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value
    for cell in notebook.cells:
        cell.metadata.pop("execution", None)
        cell.metadata.pop("ExecuteTime", None)
        for output in cell.get("outputs", []):
            data = output.get("data", {})
            plain = data.get("text/plain")
            text = plain if isinstance(plain, str) else "".join(plain or [])
            if "pandas.io.formats.style.Styler" in text:
                # The Styler's repr contains an object address; the HTML output
                # is the meaningful one and is deterministic.
                data.pop("text/plain", None)
    nbformat.write(notebook, staged)
    return notebook, staged, notebook_out


def export_html(executed: Path, output: Path) -> None:
    notebook = nbformat.read(executed, as_version=4)
    exporter = HTMLExporter()
    try:
        exporter.theme = "dark"
    except Exception:
        pass
    try:
        exporter.embed_images = True
    except Exception:
        pass
    exporter.exclude_input_prompt = True
    exporter.exclude_output_prompt = True
    body, _resources = exporter.from_notebook_node(notebook)
    # The book has no runtime math/CDN dependency.  Notebook outputs are static
    # (matplotlib images and tables), so remove all script blocks and external
    # stylesheet links; keep ordinary hyperlinks and inline CSS.
    body = re.sub(r"<script\b.*?</script>", "", body, flags=re.IGNORECASE | re.DOTALL)
    body = re.sub(
        r'<link[^>]+href="https?://[^"]+"[^>]*>',
        "",
        body,
        flags=re.IGNORECASE,
    )
    body = re.sub(
        r'<meta[^>]+name="generator"[^>]*>',
        "",
        body,
        flags=re.IGNORECASE,
    )
    output.write_text(body, encoding="utf-8")


def build_one(entry: dict) -> dict:
    notebook_id = entry["id"]
    source = NOTEBOOKS / entry["file"]
    if not source.exists():
        raise FileNotFoundError(source)
    notebook, executed, notebook_out = execute(source, notebook_id)
    sidecar_path = notebook_out / "sidecar.json"
    findings_path = notebook_out / "findings.md"
    if not sidecar_path.exists():
        raise RuntimeError(f"{notebook_id}: notebook did not finalize output")
    sidecar = json.loads(sidecar_path.read_text(encoding="utf-8"))
    if not findings_path.exists():
        raise RuntimeError(f"{notebook_id}: notebook did not write findings.md")

    images_dir = BOOK / "images" / "notebooks"
    generated_dir = BOOK / "notebooks" / "generated"
    html_dir = BOOK / "notebooks" / "html"
    files_dir = BOOK / "notebooks" / "files"
    for path in (images_dir, generated_dir, html_dir, files_dir):
        path.mkdir(parents=True, exist_ok=True)

    expected_figures = set(entry.get("figures", []))
    produced = {figure["name"] for figure in sidecar.get("figures", [])}
    if produced != expected_figures:
        raise RuntimeError(
            f"{notebook_id}: figures {sorted(produced)} do not match registry {sorted(expected_figures)}"
        )
    figures = []
    for figure in sidecar["figures"]:
        source_figure = notebook_out / "figures" / f"{figure['name']}.png"
        if not source_figure.exists():
            raise FileNotFoundError(source_figure)
        target = images_dir / f"{figure['name']}.png"
        shutil.copyfile(source_figure, target)
        with Image.open(target) as image:
            width, height = image.size
        figures.append(
            {
                "name": figure["name"],
                "file": f"book/src/images/notebooks/{figure['name']}.png",
                "source": f"notebooks/out/{notebook_id}/figures/{figure['name']}.png",
                "alt": figure["alt"],
                "caption": figure["caption"],
                "width": width,
                "height": height,
                "sha256": sha256(target),
            }
        )

    findings_target = generated_dir / f"{notebook_id}.md"
    shutil.copyfile(findings_path, findings_target)
    html_target = html_dir / f"{notebook_id}.html"
    export_html(executed, html_target)
    source_target = files_dir / entry["file"]
    # The downloadable source is clean: no outputs, stable ids, no execution
    # metadata.  The executed HTML carries the rendered results.
    clean_source = normalize(nbformat.read(source, as_version=4))
    nbformat.write(clean_source, source_target)

    return {
        "id": notebook_id,
        "title": entry["title"],
        "summary": entry["summary"],
        "chapter": entry["chapter"],
        "source": str(source.relative_to(ROOT)),
        "sourceSha256": sha256(source),
        "seed": sidecar.get("seed"),
        "trials": sidecar.get("trials"),
        "figures": figures,
        "findings": {
            "file": str(findings_target.relative_to(ROOT)),
            "sha256": sha256(findings_target),
        },
        "html": {
            "file": str(html_target.relative_to(ROOT)),
            "sha256": sha256(html_target),
            "bytes": html_target.stat().st_size,
        },
        "sourceCopy": {
            "file": str(source_target.relative_to(ROOT)),
            "sha256": sha256(source_target),
        },
    }


def package_versions() -> dict:
    import matplotlib
    import nbclient
    import nbconvert
    import nbformat
    import numpy

    return {
        "python": f"{sys.version_info.major}.{sys.version_info.minor}.{sys.version_info.micro}",
        "numpy": numpy.__version__,
        "matplotlib": matplotlib.__version__,
        "nbclient": nbclient.__version__,
        "nbconvert": nbconvert.__version__,
        "nbformat": nbformat.__version__,
    }


def hashes(paths: list[Path]) -> dict:
    return {
        str(path.relative_to(ROOT)): sha256(path)
        for path in sorted(paths)
    }


def engine_tree() -> str | None:
    try:
        result = subprocess.run(
            ["git", "rev-parse", "HEAD:src/engine"],
            cwd=ROOT,
            capture_output=True,
            text=True,
            check=False,
        )
        return result.stdout.strip() or None
    except OSError:
        return None


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", action="append", default=None)
    args = parser.parse_args()
    registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
    entries = registry["notebooks"]
    if args.only:
        wanted = set(args.only)
        entries = [entry for entry in entries if entry["id"] in wanted]
        if len(entries) != len(wanted):
            raise SystemExit(f"unknown notebook id in {sorted(wanted)}")

    built = [build_one(entry) for entry in entries]
    library_paths = sorted((NOTEBOOKS / "lib").glob("*.py")) + sorted(
        (NOTEBOOKS / "pipelines").glob("*.py")
    )
    data_paths = sorted(DATA.glob("*.json"))
    fixture = NOTEBOOKS / "tests" / "fixtures" / "engine-parity.json"
    manifest = {
        "schemaVersion": 1,
        "model": "python-teaching-model-1",
        "generatedBy": "notebooks/pipelines/build.py",
        "packages": package_versions(),
        "engineTree": engine_tree(),
        "notebooks": built,
        "sources": hashes([NOTEBOOKS / entry["file"] for entry in entries]),
        "library": hashes(library_paths),
        "data": hashes(data_paths),
        "fixture": {"file": str(fixture.relative_to(ROOT)), "sha256": sha256(fixture)},
    }
    MANIFEST.write_text(json.dumps(manifest, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    for entry in built:
        print(f"built {entry['id']}: {len(entry['figures'])} figures, {entry['html']['bytes']} bytes HTML")
    print(f"wrote {MANIFEST.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
