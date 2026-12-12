"""Range notation, class weights, combination expansion, and card removal."""

from __future__ import annotations

from dataclasses import dataclass, field

from .cards import (
    CLASS_COUNT,
    COMBO_CARDS,
    COMBO_CLASS,
    COMBO_COUNT,
    RANK_CHARS,
    class_id_from_ranks,
    class_label,
)

RangeWeights = list[int]
ComboWeights = list[float]


@dataclass
class ParseError:
    token: int
    text: str
    message: str


@dataclass
class ParseResult:
    weights: RangeWeights
    errors: list[ParseError] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


def _parse_rank(ch: str) -> int:
    return RANK_CHARS.index(ch.upper())


def _parse_exact(text: str) -> tuple[int, int, bool, bool] | None:
    up = text.upper()
    if len(up) == 2:
        r1, r2 = _parse_rank(up[0]), _parse_rank(up[1])
        if r1 != r2:
            return None
        return r1, r1, False, True
    if len(up) == 3:
        r1, r2 = _parse_rank(up[0]), _parse_rank(up[1])
        suited = up[2] == "S"
        if r1 == r2 or up[2] not in ("S", "O"):
            return None
        return max(r1, r2), min(r1, r2), suited, False
    return None


def empty_range() -> RangeWeights:
    return [0] * CLASS_COUNT


def full_range(weight: int = 100) -> RangeWeights:
    return [weight] * CLASS_COUNT


def parse_range(text: str) -> ParseResult:
    weights = empty_range()
    errors: list[ParseError] = []
    tokens = [token for token in text.replace("\n", " ").split() if token]
    # Commas are separators too; empty pieces are ignored.
    expanded: list[str] = []
    for token in tokens:
        expanded.extend(piece for piece in token.split(",") if piece)
    for index, raw in enumerate(expanded):
        body = raw
        weight = 100
        if ":" in raw:
            if raw.count(":") > 1:
                errors.append(ParseError(index, raw, "only one weight suffix is allowed"))
                continue
            body, weight_text = raw.split(":", 1)
            if not weight_text.isdigit() or int(weight_text) > 100:
                errors.append(ParseError(index, raw, "invalid weight"))
                continue
            weight = int(weight_text)
        if not body:
            errors.append(ParseError(index, raw, "empty hand"))
            continue
        if body.endswith("+") and "-" in body:
            errors.append(ParseError(index, raw, 'a token cannot combine "+" and a range'))
            continue
        if "-" in body:
            parts = body.split("-")
            if len(parts) != 2 or not all(parts):
                errors.append(ParseError(index, raw, "invalid interval"))
                continue
            first = _parse_exact(parts[0])
            second = _parse_exact(parts[1])
            if first is None or second is None:
                errors.append(ParseError(index, raw, "invalid interval endpoint"))
                continue
            hi1, lo1, suited1, pair1 = first
            hi2, lo2, suited2, pair2 = second
            if pair1 and pair2:
                if hi1 < hi2:
                    hi1, hi2 = hi2, hi1
                for rank in range(hi2, hi1 + 1):
                    weights[class_id_from_ranks(rank, rank, False)] = weight
                continue
            if pair1 or pair2 or hi1 != hi2 or suited1 != suited2:
                errors.append(ParseError(index, raw, "interval endpoints must share the high card and suit shape"))
                continue
            low, high = sorted((lo1, lo2))
            for lo in range(low, high + 1):
                if lo >= hi1:
                    break
                weights[class_id_from_ranks(hi1, lo, suited1)] = weight
            continue
        if body.endswith("+"):
            base = _parse_exact(body[:-1])
            if base is None:
                errors.append(ParseError(index, raw, "invalid plus token"))
                continue
            hi, lo, suited, pair = base
            if pair:
                for rank in range(lo, 13):
                    weights[class_id_from_ranks(rank, rank, False)] = weight
            else:
                for lo2 in range(lo, hi):
                    weights[class_id_from_ranks(hi, lo2, suited)] = weight
            continue
        exact = _parse_exact(body)
        if exact is None:
            errors.append(ParseError(index, raw, "invalid hand"))
            continue
        hi, lo, suited, pair = exact
        weights[class_id_from_ranks(hi, lo, suited)] = weight
    return ParseResult(weights, errors)


def parse_range_or_raise(text: str) -> RangeWeights:
    result = parse_range(text)
    if result.errors:
        raise ValueError("; ".join(f"{err.text}: {err.message}" for err in result.errors))
    return result.weights


def combo_weights(class_weights: RangeWeights) -> ComboWeights:
    return [float(class_weights[cls]) for cls in COMBO_CLASS]


def remove_dead(weights: ComboWeights, dead: list[int] | tuple[int, ...]) -> ComboWeights:
    dead_mask = 0
    for card in dead:
        dead_mask |= 1 << card
    out = weights.copy()
    for index, (a, b) in enumerate(COMBO_CARDS):
        if (dead_mask >> a) & 1 or (dead_mask >> b) & 1:
            out[index] = 0.0
    return out


def total_mass(weights: ComboWeights) -> float:
    return float(sum(weights))


def effective_combos(weights: ComboWeights) -> float:
    return total_mass(weights) / 100.0


def nonzero_combos(weights: ComboWeights) -> list[int]:
    return [index for index, weight in enumerate(weights) if weight > 0]


def class_shares(weights: ComboWeights) -> list[float]:
    mass = total_mass(weights)
    out = [0.0] * CLASS_COUNT
    if mass <= 0:
        return out
    for index, weight in enumerate(weights):
        if weight:
            out[COMBO_CLASS[index]] += weight / mass
    return out


def class_mass(weights: ComboWeights) -> list[float]:
    out = [0.0] * CLASS_COUNT
    for index, weight in enumerate(weights):
        if weight:
            out[COMBO_CLASS[index]] += weight
    return out


def format_weights(weights: RangeWeights) -> str:
    parts = []
    for index, weight in enumerate(weights):
        if weight:
            label = class_label(index)
            parts.append(label if weight == 100 else f"{label}:{weight}")
    return ",".join(parts)


def class_combo_weights(id: int, weight: int = 100) -> ComboWeights:
    out = [0.0] * COMBO_COUNT
    for index, cls in enumerate(COMBO_CLASS):
        if cls == id:
            out[index] = float(weight)
    return out
