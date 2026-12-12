"""Canonical JSON, hashing, and provenance helpers."""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path

SCHEMA_VERSION = 1
MODEL_VERSION = "python-teaching-model-1"


def round_floats(value, digits: int = 6):
    if isinstance(value, float):
        if not math.isfinite(value):
            raise ValueError("non-finite float in generated data")
        result = round(value, digits)
        return 0.0 if result == 0 else result
    if isinstance(value, list):
        return [round_floats(item, digits) for item in value]
    if isinstance(value, tuple):
        return [round_floats(item, digits) for item in value]
    if isinstance(value, dict):
        return {key: round_floats(item, digits) for key, item in value.items()}
    return value


def canonical_json(value) -> str:
    return json.dumps(
        round_floats(value),
        indent=2,
        sort_keys=True,
        allow_nan=False,
        ensure_ascii=False,
    ) + "\n"


def write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(canonical_json(value), encoding="utf-8")


def read_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    digest.update(path.read_bytes())
    return digest.hexdigest()


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def provenance(seed: int, trials: int, extra: str = "") -> str:
    suffix = f" · {extra}" if extra else ""
    return (
        f"Notebook model · seed {seed} · {trials:,} trials · parity-checked · "
        f"not an analyzer run{suffix}"
    )
