"""Board features, river buckets, and the app's policy profile tables."""

from __future__ import annotations

from dataclasses import dataclass

from .cards import COMBO_CARDS, COMBO_CLASS, COMBO_COUNT
from .evaluator import CATEGORY, category_of, evaluate_best

BUCKET = {"VALUE": 0, "MEDIUM": 1, "DRAW": 2, "AIR": 3}
BUCKET_LABELS = ("Value", "Medium", "Draw / semi-bluff", "Air / bluff")
SIZE_BUCKETS = ("tiny", "small", "medium", "large", "overbet", "allin")
BUCKET_KEYS = ("value", "medium", "draw", "air")


def bucket_for_postflop(category: int, percentile: float, has_draw: bool) -> int:
    if category >= CATEGORY["TWO_PAIR"]:
        return BUCKET["VALUE"]
    if category == CATEGORY["PAIR"]:
        return BUCKET["VALUE"] if percentile >= 0.8 else BUCKET["MEDIUM"]
    if category == CATEGORY["HIGH_CARD"] and has_draw:
        return BUCKET["DRAW"]
    return BUCKET["AIR"]


def bucket_for_preflop_percentile(percentile: float) -> int:
    if percentile >= 0.85:
        return BUCKET["VALUE"]
    if percentile >= 0.55:
        return BUCKET["MEDIUM"]
    if percentile >= 0.25:
        return BUCKET["DRAW"]
    return BUCKET["AIR"]


def size_bucket_of_bet(pot_fraction: float | None) -> str:
    if pot_fraction is None:
        return "medium"
    if pot_fraction <= 0.33:
        return "tiny"
    if pot_fraction <= 0.6:
        return "small"
    if pot_fraction <= 1.0:
        return "medium"
    if pot_fraction <= 1.5:
        return "large"
    return "overbet"


@dataclass(frozen=True)
class Profile:
    id: str
    label: str
    description: str
    bet_freq: tuple[float, float, float, float]
    fold: tuple[float, float, float, float]
    call: tuple[float, float, float, float]
    raise_: tuple[float, float, float, float]
    facing: tuple[tuple[float, float, float], ...]
    bet_size_mix: tuple[tuple[float, ...], ...]
    raise_size_mix: tuple[tuple[float, ...], ...]

    def fold_probability(self, bucket: int) -> float:
        return self.facing[bucket][0]

    def call_probability(self, bucket: int) -> float:
        return self.facing[bucket][1]

    def raise_probability(self, bucket: int) -> float:
        return self.facing[bucket][2]


PROFILE_SEEDS = [
    ("balanced", "Balanced", "A mixed strategy with value, semi-bluffs, and some air.",
     (0.8, 0.45, 0.35, 0.12), (0.0, 0.35, 0.25, 0.75), (0.65, 0.6, 0.6, 0.2), (0.35, 0.05, 0.15, 0.05)),
    ("tight", "Tight", "Fewer bluffs and semi-bluffs; folds marginal hands.",
     (0.8, 0.35, 0.2, 0.05), (0.0, 0.55, 0.45, 0.9), (0.7, 0.42, 0.5, 0.08), (0.3, 0.03, 0.05, 0.02)),
    ("lag", "Loose-aggressive", "Bets and raises a wide range, including many draws.",
     (0.85, 0.55, 0.5, 0.28), (0.0, 0.25, 0.15, 0.6), (0.55, 0.6, 0.55, 0.3), (0.45, 0.15, 0.3, 0.1)),
    ("passive", "Passive", "Checks and calls far more than it bets or raises.",
     (0.45, 0.25, 0.1, 0.03), (0.0, 0.4, 0.35, 0.8), (0.85, 0.58, 0.6, 0.18), (0.15, 0.02, 0.05, 0.02)),
    ("station", "Calling station", "Calls almost anything; rarely bets, raises, or folds.",
     (0.35, 0.2, 0.06, 0.02), (0.0, 0.15, 0.1, 0.5), (0.9, 0.83, 0.85, 0.48), (0.1, 0.02, 0.05, 0.02)),
    ("bluffy", "Bluffy", "Widens semi-bluffs and air, especially with blockers.",
     (0.8, 0.5, 0.55, 0.4), (0.0, 0.3, 0.15, 0.55), (0.5, 0.5, 0.45, 0.25), (0.5, 0.2, 0.4, 0.2)),
]

BET_SIZE_MIX = (
    (0.05, 0.2, 0.4, 0.25, 0.07, 0.03),
    (0.15, 0.45, 0.3, 0.08, 0.02, 0.0),
    (0.1, 0.35, 0.35, 0.15, 0.03, 0.02),
    (0.05, 0.2, 0.3, 0.3, 0.1, 0.05),
)
RAISE_SIZE_MIX = (
    (0.0, 0.1, 0.35, 0.35, 0.15, 0.05),
    (0.0, 0.25, 0.45, 0.2, 0.08, 0.02),
    (0.0, 0.15, 0.35, 0.3, 0.15, 0.05),
    (0.0, 0.1, 0.25, 0.35, 0.2, 0.1),
)


def _normalize(values: tuple[float, ...]) -> tuple[float, ...]:
    total = sum(max(0.0, value) for value in values)
    if total <= 0:
        return tuple(0.0 for _ in values)
    return tuple(max(0.0, value) / total for value in values)


def _make_profile(seed) -> Profile:
    id, label, description, bet, fold, call, raise_ = seed
    facing = tuple(_normalize((f, c, r)) for f, c, r in zip(fold, call, raise_))
    return Profile(
        id=id,
        label=label,
        description=description,
        bet_freq=tuple(max(0.0, min(1.0, v)) for v in bet),
        fold=tuple(fold),
        call=tuple(call),
        raise_=tuple(raise_),
        facing=facing,
        bet_size_mix=tuple(_normalize(mix) for mix in BET_SIZE_MIX),
        raise_size_mix=tuple(_normalize(mix) for mix in RAISE_SIZE_MIX),
    )


PROFILES = {seed[0]: _make_profile(seed) for seed in PROFILE_SEEDS}
PROFILE_IDS = tuple(PROFILES)


def profile_by_id(id: str | None) -> Profile:
    return PROFILES.get(id or "balanced", PROFILES["balanced"])


def bet_likelihood(profile: Profile, bucket: int, size_bucket: str) -> float:
    index = SIZE_BUCKETS.index(size_bucket)
    return max(0.0, min(1.0, profile.bet_freq[bucket] * profile.bet_size_mix[bucket][index]))


def check_likelihood(profile: Profile, bucket: int) -> float:
    return max(0.0, min(1.0, 1.0 - profile.bet_freq[bucket]))


@dataclass
class BoardFeatures:
    board: tuple[int, ...]
    valid: list[bool]
    category: list[int]
    percentile: list[float]
    bucket: list[int]
    score: list[int]

    def valid_combos(self) -> list[int]:
        return [index for index, ok in enumerate(self.valid) if ok]

    def bucket_of(self, combo: int) -> int:
        return self.bucket[combo]


def board_features(board: list[int] | tuple[int, ...]) -> BoardFeatures:
    """Evaluate every legal two-card combo on a board.

    Percentiles use the engine's rule: rank 0 is the best valid combo and
    ``percentile = 1 - rank / (N - 1)``.  River buckets use the postflop rule
    with ``has_draw=False``; draw detection is not part of the teaching model.
    """
    board_tuple = tuple(board)
    board_mask = 0
    for card in board_tuple:
        board_mask |= 1 << card
    valid = [False] * COMBO_COUNT
    category = [0] * COMBO_COUNT
    percentile = [0.0] * COMBO_COUNT
    bucket = [BUCKET["AIR"]] * COMBO_COUNT
    score = [0] * COMBO_COUNT
    ordered: list[int] = []
    for index, (a, b) in enumerate(COMBO_CARDS):
        if (board_mask >> a) & 1 or (board_mask >> b) & 1:
            continue
        value = evaluate_best((a, b) + board_tuple)
        valid[index] = True
        score[index] = value
        category[index] = category_of(value)
        ordered.append(index)
    ordered.sort(key=lambda combo: (-score[combo], combo))
    denominator = max(1, len(ordered) - 1)
    for rank, combo in enumerate(ordered):
        percentile[combo] = 1.0 - rank / denominator
        bucket[combo] = bucket_for_postflop(category[combo], percentile[combo], False)
    return BoardFeatures(board_tuple, valid, category, percentile, bucket, score)


def cdf_for_weights(features: BoardFeatures, weights: list[float], thresholds: list[float]) -> list[float]:
    total = 0.0
    for index, weight in enumerate(weights):
        if weight > 0 and features.valid[index]:
            total += weight
    if total <= 0:
        return [0.0] * len(thresholds)
    out = []
    for threshold in thresholds:
        mass = 0.0
        for index, weight in enumerate(weights):
            if weight > 0 and features.valid[index] and features.percentile[index] <= threshold:
                mass += weight
        out.append(mass / total)
    return out


def nut_mass(features: BoardFeatures, weights: list[float], threshold: float = 0.9) -> float:
    total = 0.0
    top = 0.0
    for index, weight in enumerate(weights):
        if weight > 0 and features.valid[index]:
            total += weight
            if features.percentile[index] >= threshold:
                top += weight
    return top / total if total else 0.0


def bucket_composition(features: BoardFeatures, weights: list[float]) -> dict[str, float]:
    mass = [0.0, 0.0, 0.0, 0.0]
    total = 0.0
    for index, weight in enumerate(weights):
        if weight > 0 and features.valid[index]:
            mass[features.bucket[index]] += weight
            total += weight
    if total <= 0:
        return {key: 0.0 for key in BUCKET_KEYS}
    return {key: mass[BUCKET[key.upper()]] / total for key in BUCKET_KEYS}


def class_bucket_map(features: BoardFeatures) -> dict[int, int]:
    """Map each class id to its dominant river bucket by combo count."""
    counts = [{BUCKET["VALUE"]: 0, BUCKET["MEDIUM"]: 0, BUCKET["DRAW"]: 0, BUCKET["AIR"]: 0} for _ in range(169)]
    for index, cls in enumerate(COMBO_CLASS):
        if features.valid[index]:
            counts[cls][features.bucket[index]] += 1
    out = {}
    for cls, buckets in enumerate(counts):
        out[cls] = max(buckets, key=buckets.get)
    return out
