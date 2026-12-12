"""One-street fold/call EV model with paired per-trial payoffs.

This is a teaching model, not a port of the app's trial-level EV engine.  It
uses the app's profile facing frequencies (raise mass renormalized into
fold/call) and its river bucket rule, but it deliberately ignores re-raises,
future streets, implied odds, and ICM.
"""

from __future__ import annotations

import math
import random
from dataclasses import dataclass, field

from .cards import COMBO_CARDS
from .equity import _draw, _entries
from .evaluator import evaluate_best
from .features import BoardFeatures, board_features, profile_by_id


def _mean(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def _sd(values: list[float]) -> float:
    if len(values) < 2:
        return 0.0
    mean = _mean(values)
    return math.sqrt(sum((value - mean) ** 2 for value in values) / len(values))


def _ci95(values: list[float]) -> float:
    n = len(values)
    if n < 2:
        return 0.0
    return 1.96 * _sd(values) / math.sqrt(n)


def _p_value(values: list[float]) -> float:
    n = len(values)
    if n < 2:
        return 1.0
    mean = _mean(values)
    se = _sd(values) / math.sqrt(n)
    if se == 0:
        return 0.0 if mean != 0 else 1.0
    z = abs(mean) / se
    return math.erfc(z / math.sqrt(2.0))


def ev_call(pot_before_call: float, bet: float, equity: float) -> float:
    return equity * (pot_before_call + 2.0 * bet) - bet


def called_branch_ev(pot: float, bet: float, called_equity: float) -> float:
    """Expected payoff of the called branch, C = E_called (P + 2B) - B."""
    return called_equity * (pot + 2.0 * bet) - bet


def ev_bet(pot: float, bet: float, fold_probability: float, called_ev: float) -> float:
    """EV(bet) = F P + (1 - F) C, where C is the called branch's EV."""
    del bet  # the amount is already embedded in the called EV; kept for readability
    return fold_probability * pot + (1.0 - fold_probability) * called_ev


def required_equity(pot_before_call: float, bet: float) -> float:
    return bet / (pot_before_call + 2.0 * bet)


def required_fold_equity(pot: float, called_ev: float) -> float:
    if called_ev >= 0:
        return 0.0
    return abs(called_ev) / (pot + abs(called_ev))


@dataclass
class ActionSummary:
    label: str
    kind: str
    amount: float
    ev: float
    ci95: float
    sd: float
    fold_equity: float = 0.0
    called_ev: float = 0.0
    call_probability: float = 0.0
    paired_mean: float = 0.0
    paired_ci95: float = 0.0
    p_value: float = 1.0
    significant: bool = False


@dataclass
class ProfileSummary:
    profile: str
    check: ActionSummary
    bets: list[ActionSummary]
    best_label: str
    best_ev: float
    edge: float
    outcome_sd: float
    arrays: dict[str, list[float]] = field(default_factory=dict)


@dataclass
class SpotSummary:
    board: list[int]
    pot: float
    sizes: list[float]
    trials: int
    seed: int
    profiles: dict[str, ProfileSummary]
    base_profile: str
    model_sensitivity: float
    bucket_composition: dict[str, float]


def simulate_spot(
    hero_weights: list[float],
    villain_weights: list[float],
    board: list[int],
    pot: float = 100.0,
    sizes: list[float] | None = None,
    profile_ids: tuple[str, ...] = ("balanced", "tight", "lag"),
    trials: int = 10_000,
    seed: int = 20261217,
    keep_arrays: bool = False,
) -> SpotSummary:
    if len(board) != 5:
        raise ValueError("the EV grid uses complete river boards")
    sizes = sizes or [round(pot * fraction, 6) for fraction in (0.33, 0.75, 1.25)]
    board_tuple = tuple(board)
    board_mask = 0
    for card in board_tuple:
        board_mask |= 1 << card
    hero_entries = _entries(hero_weights, board_mask)
    villain_entries = _entries(villain_weights, board_mask)
    if hero_entries.total <= 0 or villain_entries.total <= 0:
        raise ValueError("a range has no legal combinations")
    features: BoardFeatures = board_features(board_tuple)
    profiles = [profile_by_id(profile_id) for profile_id in profile_ids]
    rng = random.Random(seed)

    # Expected fold probability: weighted over the villain's legal combinations.
    expected_fold = {}
    for profile in profiles:
        total = 0.0
        mass = 0.0
        for combo, weight in zip(villain_entries.combos, villain_entries.weights):
            total += weight * profile.fold_probability(features.bucket[combo])
            mass += weight
        expected_fold[profile.id] = total / mass if mass else 0.0

    check_values: list[float] = []
    bet_values = {profile.id: {amount: [] for amount in sizes} for profile in profiles}
    called_values = {profile.id: {amount: [] for amount in sizes} for profile in profiles}
    paired_values = {profile.id: {amount: [] for amount in sizes} for profile in profiles}
    shares: list[float] = []

    for _ in range(trials):
        hero = _draw(rng, hero_entries)
        if hero is None:
            continue
        ha, hb = COMBO_CARDS[hero]
        hero_mask = (1 << ha) | (1 << hb)
        villain = _draw(rng, villain_entries, hero_mask)
        if villain is None:
            continue
        va, vb = COMBO_CARDS[villain]
        board_cards = [ha, hb, va, vb, *board_tuple]
        hero_score = evaluate_best([ha, hb, *board_tuple])
        villain_score = evaluate_best([va, vb, *board_tuple])
        share = 1.0 if hero_score > villain_score else 0.0 if hero_score < villain_score else 0.5
        shares.append(share)
        check_payoff = share * pot
        check_values.append(check_payoff)
        bucket = features.bucket[villain]
        uniform = rng.random()
        for profile in profiles:
            fold_probability = profile.fold_probability(bucket)
            folded = uniform < fold_probability
            for amount in sizes:
                called_payoff = share * (pot + 2.0 * amount) - amount
                payoff = pot if folded else called_payoff
                bet_values[profile.id][amount].append(payoff)
                paired_values[profile.id][amount].append(payoff - check_payoff)
                if not folded:
                    called_values[profile.id][amount].append(called_payoff)

    if not check_values:
        raise ValueError("no valid trials")

    check_summary = ActionSummary(
        label="Check",
        kind="check",
        amount=0.0,
        ev=_mean(check_values),
        ci95=_ci95(check_values),
        sd=_sd(check_values),
    )

    summaries: dict[str, ProfileSummary] = {}
    best_action_evs: list[float] = []
    for profile in profiles:
        bets: list[ActionSummary] = []
        best_label = "Check"
        best_ev = check_summary.ev
        best_summary = check_summary
        for amount in sizes:
            values = bet_values[profile.id][amount]
            called = called_values[profile.id][amount]
            paired = paired_values[profile.id][amount]
            summary = ActionSummary(
                label=f"Bet {amount:g}",
                kind="bet",
                amount=amount,
                ev=_mean(values),
                ci95=_ci95(values),
                sd=_sd(values),
                fold_equity=expected_fold[profile.id],
                called_ev=_mean(called),
                call_probability=len(called) / len(values) if values else 0.0,
                paired_mean=_mean(paired),
                paired_ci95=_ci95(paired),
                p_value=_p_value(paired),
                significant=(_ci95(paired) < abs(_mean(paired))) if paired else False,
            )
            bets.append(summary)
            if summary.ev > best_ev:
                best_ev = summary.ev
                best_label = summary.label
                best_summary = summary
        arrays: dict[str, list[float]] = {}
        if keep_arrays:
            arrays["check"] = check_values
            for amount in sizes:
                arrays[f"bet:{amount:g}"] = bet_values[profile.id][amount]
                arrays[f"paired:{amount:g}"] = paired_values[profile.id][amount]
        summaries[profile.id] = ProfileSummary(
            profile=profile.id,
            check=check_summary,
            bets=bets,
            best_label=best_label,
            best_ev=best_ev,
            edge=best_ev - check_summary.ev,
            outcome_sd=best_summary.sd,
            arrays=arrays,
        )
        best_action_evs.append(best_ev)

    return SpotSummary(
        board=list(board_tuple),
        pot=pot,
        sizes=list(sizes),
        trials=len(check_values),
        seed=seed,
        profiles=summaries,
        base_profile="balanced",
        model_sensitivity=max(best_action_evs) - min(best_action_evs),
        bucket_composition=_bucket_composition(features, villain_weights),
    )


def _bucket_composition(features: BoardFeatures, weights: list[float]) -> dict[str, float]:
    from .features import bucket_composition

    return bucket_composition(features, weights)
