"""Build the seeded datasets used by the statistical notebooks.

All poker numbers here come from the pure-Python teaching model in
``notebooks/lib``.  The model is parity-checked against the TypeScript engine
fixtures, but these datasets are not analyzer runs.
"""

from __future__ import annotations

import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "notebooks"))

from lib.cards import COMBO_CLASS, COMBO_COUNT, class_label  # noqa: E402
from lib.equity import equity_mc  # noqa: E402
from lib.ev import simulate_spot  # noqa: E402
from lib.features import (  # noqa: E402
    board_features,
    bucket_composition,
    cdf_for_weights,
    nut_mass,
    profile_by_id,
)
from lib.io import MODEL_VERSION, SCHEMA_VERSION, write_json  # noqa: E402
from lib.ranges import class_combo_weights, parse_range_or_raise  # noqa: E402

DATA = ROOT / "notebooks" / "data"
BASE_SEED = 20261217

BOARDS = [
    ("dry-ace-high", "As 8d 3c 4h 2s"),
    ("king-high-two-tone", "Kh Th 6c 9d 2c"),
    ("connected-low", "9s 8d 5c 4h Jd"),
    ("paired", "7s 7d 2c Kd 3h"),
    ("monotone", "Qh Jh 8h 2s 5c"),
    ("broadway-connected", "Qs Js Td 4h 9c"),
]

VILLAIN_RANGES = {
    "tight": "TT+,AQs+,AKo",
    "balanced": "55+,A9s+,KTs+,QTs+,JTs,ATo+,KQo",
    "loose": "22+,A2s+,K9s+,QTs+,JTs,T9s,98s,87s,76s,65s,54s,AJo+,KQo",
}

HERO_BASE = "22+,A2s+,K9s+,QTs+,JTs,T9s,98s,87s,76s,65s,AJo+,KQo"
ANY_TWO = 100

PROFILE_IDS = ("tight", "balanced", "lag")
SIZES = (33.0, 75.0, 125.0)
POT = 100.0

CLASS_TRIALS = 2_000
SPOT_TRIALS = 10_000


def parse_board(text: str) -> list[int]:
    from lib.cards import parse_cards

    return parse_cards(text)


def board_range(base_text: str, board: list[int], construction: str) -> list[float]:
    base = parse_range_or_raise(base_text)
    weights = [float(base[cls]) for cls in COMBO_CLASS]
    if construction == "balanced":
        return weights
    features = board_features(board)
    out = [0.0] * COMBO_COUNT
    for index, weight in enumerate(weights):
        if weight <= 0 or not features.valid[index]:
            continue
        bucket = features.bucket[index]
        if construction == "polarized" and bucket in (0, 3):
            out[index] = weight
        elif construction == "condensed" and bucket == 1:
            out[index] = weight
        elif construction == "condensed" and bucket == 0:
            out[index] = weight * 0.2
    if sum(out) <= 0:
        return weights
    return out


def class_matrix() -> dict:
    classes = []
    opponents = {
        "tight": parse_range_or_raise(VILLAIN_RANGES["tight"]),
        "balanced": parse_range_or_raise(VILLAIN_RANGES["balanced"]),
        "loose": parse_range_or_raise(VILLAIN_RANGES["loose"]),
        "any-two": [ANY_TWO] * 169,
    }
    villain_combo_weights = {
        key: [float(weights[cls]) for cls in COMBO_CLASS] for key, weights in opponents.items()
    }
    for class_id in range(169):
        hero = class_combo_weights(class_id)
        row = {
            "id": class_id,
            "label": class_label(class_id),
            "combos": sum(1 for cls in COMBO_CLASS if cls == class_id),
            "equity": {},
        }
        for key, weights in villain_combo_weights.items():
            result = equity_mc(hero, weights, [], CLASS_TRIALS, BASE_SEED + class_id * 17 + len(key))
            row["equity"][key] = {
                "equity": result.equity,
                "ci95": result.ci95,
                "win": result.win,
                "tie": result.tie,
            }
        sensitivities = [row["equity"][key]["equity"] for key in opponents]
        row["range_sensitivity"] = max(sensitivities) - min(sensitivities)
        classes.append(row)
    classes.sort(key=lambda row: row["range_sensitivity"], reverse=True)
    return {
        "schemaVersion": SCHEMA_VERSION,
        "model": MODEL_VERSION,
        "seed": BASE_SEED,
        "trials": CLASS_TRIALS,
        "opponents": {key: VILLAIN_RANGES.get(key, "any two") for key in opponents},
        "classes": classes,
    }


def grid() -> dict:
    spots = []
    exemplars = []
    index = 0
    for board_id, board_text in BOARDS:
        board = parse_board(board_text)
        for construction in ("balanced", "polarized", "condensed"):
            hero = board_range(HERO_BASE, board, construction)
            for villain_id in ("tight", "balanced", "loose"):
                villain = parse_range_or_raise(VILLAIN_RANGES[villain_id])
                villain_weights = [float(villain[cls]) for cls in COMBO_CLASS]
                seed = BASE_SEED + index * 101
                summary = simulate_spot(
                    hero,
                    villain_weights,
                    board,
                    pot=POT,
                    sizes=list(SIZES),
                    profile_ids=PROFILE_IDS,
                    trials=SPOT_TRIALS,
                    seed=seed,
                )
                base = summary.profiles["balanced"]
                row = {
                    "id": f"{board_id}-{construction}-{villain_id}",
                    "board": board,
                    "boardLabel": board_id,
                    "construction": construction,
                    "villain": villain_id,
                    "pot": POT,
                    "sizes": list(SIZES),
                    "trials": summary.trials,
                    "seed": seed,
                    "bucketComposition": summary.bucket_composition,
                    "modelSensitivity": summary.model_sensitivity,
                    "base": {
                        "check": _action(base.check),
                        "bets": [_action(bet) for bet in base.bets],
                        "best": base.best_label,
                        "bestEv": base.best_ev,
                        "edge": base.edge,
                        "outcomeSd": base.outcome_sd,
                    },
                    "profiles": {
                        profile_id: {
                            "check": _action(profile.check),
                            "bets": [_action(bet) for bet in profile.bets],
                            "best": profile.best_label,
                            "bestEv": profile.best_ev,
                            "edge": profile.edge,
                            "outcomeSd": profile.outcome_sd,
                        }
                        for profile_id, profile in summary.profiles.items()
                    },
                }
                spots.append(row)
                if index in (0, 8, 20):
                    exemplar = simulate_spot(
                        hero,
                        villain_weights,
                        board,
                        pot=POT,
                        sizes=list(SIZES),
                        profile_ids=("balanced",),
                        trials=SPOT_TRIALS,
                        seed=seed,
                        keep_arrays=True,
                    )
                    arrays = exemplar.profiles["balanced"].arrays
                    exemplars.append(
                        {
                            "id": row["id"],
                            "seed": seed,
                            "arrays": {key: values[:1_000] for key, values in arrays.items()},
                        }
                    )
                index += 1
    return {
        "schemaVersion": SCHEMA_VERSION,
        "model": MODEL_VERSION,
        "seed": BASE_SEED,
        "trials": SPOT_TRIALS,
        "boards": [{"id": key, "cards": parse_board(text)} for key, text in BOARDS],
        "ranges": {"heroBase": HERO_BASE, **VILLAIN_RANGES},
        "profiles": list(PROFILE_IDS),
        "sizes": list(SIZES),
        "spots": spots,
        "exemplars": exemplars,
    }


def _action(action) -> dict:
    return {
        "label": action.label,
        "kind": action.kind,
        "amount": action.amount,
        "ev": action.ev,
        "ci95": action.ci95,
        "sd": action.sd,
        "foldEquity": action.fold_equity,
        "calledEv": action.called_ev,
        "callProbability": action.call_probability,
        "pairedMean": action.paired_mean,
        "pairedCi95": action.paired_ci95,
        "pValue": action.p_value,
        "significant": action.significant,
    }


def beliefs() -> dict:
    from lib.beliefs import bucket_flows, standard_bayes, toy_bayes

    toy = toy_bayes()
    steps = [
        {
            "trust": step.trust,
            "label": step.label,
            "likelihoods": step.likelihoods,
            "weights": step.weights,
            "totalMass": step.total_mass,
            "shares": step.shares,
        }
        for step in toy.steps
    ]
    profile = profile_by_id("tight")
    from lib.features import BUCKET, bet_likelihood

    second_likelihoods = [
        bet_likelihood(profile, BUCKET["VALUE"], "large"),
        bet_likelihood(profile, BUCKET["VALUE"], "large"),
        bet_likelihood(profile, BUCKET["MEDIUM"], "large"),
        bet_likelihood(profile, BUCKET["AIR"], "large"),
    ]
    sequential = standard_bayes(toy.prior, toy.likelihoods)
    sequential = standard_bayes(sequential, second_likelihoods, normalize_output=False)
    cdfs = []
    for board_id, text in BOARDS[:3]:
        board = parse_board(text)
        features = board_features(board)
        entry = {"board": board, "boardLabel": board_id, "ranges": {}}
        for range_id, range_text in (("tight", VILLAIN_RANGES["tight"]), ("loose", VILLAIN_RANGES["loose"])):
            range_weights = parse_range_or_raise(range_text)
            weights = [float(range_weights[cls]) for cls in COMBO_CLASS]
            thresholds = [0.1 * index for index in range(11)]
            entry["ranges"][range_id] = {
                "cdf": cdf_for_weights(features, weights, thresholds),
                "thresholds": thresholds,
                "nutMass": nut_mass(features, weights, 0.9),
                "composition": bucket_composition(features, weights),
            }
        cdfs.append(entry)
    flows = bucket_flows(toy.labels, toy.buckets, toy.prior, toy.likelihoods, 0.8)
    return {
        "schemaVersion": SCHEMA_VERSION,
        "model": MODEL_VERSION,
        "seed": BASE_SEED,
        "toy": {
            "labels": toy.labels,
            "buckets": toy.buckets,
            "prior": toy.prior,
            "likelihoods": toy.likelihoods,
            "steps": steps,
            "flows": flows,
        },
        "sequential": sequential,
        "secondLikelihoods": second_likelihoods,
        "cdfs": cdfs,
    }


def main() -> None:
    started = time.time()
    DATA.mkdir(parents=True, exist_ok=True)
    datasets = {
        "classes.json": class_matrix(),
        "grid.json": grid(),
        "beliefs.json": beliefs(),
    }
    for name, payload in datasets.items():
        write_json(DATA / name, payload)
        print(f"wrote notebooks/data/{name}")
    write_json(
        DATA / "manifest.json",
        {
            "schemaVersion": SCHEMA_VERSION,
            "model": MODEL_VERSION,
            "seed": BASE_SEED,
            "classTrials": CLASS_TRIALS,
            "spotTrials": SPOT_TRIALS,
            "files": sorted(datasets),
        },
    )
    print(f"data build finished in {time.time() - started:.1f}s")


if __name__ == "__main__":
    main()
