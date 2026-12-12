"""Monte Carlo and exact Hold'em equity over weighted combination ranges."""

from __future__ import annotations

import bisect
import math
import random
from dataclasses import dataclass

from .cards import COMBO_CARDS, COMBO_COUNT
from .evaluator import evaluate_best


@dataclass
class EquityResult:
    equity: float
    ci95: float
    win: float
    tie: float
    trials: int
    seed: int
    sd: float
    shares: list[float] | None = None


@dataclass
class _Entries:
    combos: list[int]
    weights: list[float]
    cumulative: list[float]
    total: float


def _entries(weights: list[float], dead_mask: int = 0) -> _Entries:
    combos: list[int] = []
    values: list[float] = []
    cumulative: list[float] = []
    total = 0.0
    for index in range(COMBO_COUNT):
        weight = weights[index]
        if weight <= 0:
            continue
        a, b = COMBO_CARDS[index]
        if (dead_mask >> a) & 1 or (dead_mask >> b) & 1:
            continue
        total += weight
        combos.append(index)
        values.append(weight)
        cumulative.append(total)
    return _Entries(combos, values, cumulative, total)


def _draw(rng: random.Random, entries: _Entries, used_mask: int = 0, attempts: int = 20) -> int | None:
    if entries.total <= 0:
        return None
    for _ in range(attempts):
        target = rng.random() * entries.total
        position = bisect.bisect_right(entries.cumulative, target)
        if position >= len(entries.combos):
            position = len(entries.combos) - 1
        combo = entries.combos[position]
        a, b = COMBO_CARDS[combo]
        if not ((used_mask >> a) & 1 or (used_mask >> b) & 1):
            return combo
    return None


def _share(scores: list[int]) -> list[float]:
    best = max(scores)
    winners = [index for index, score in enumerate(scores) if score == best]
    share = 1.0 / len(winners)
    return [share if index in winners else 0.0 for index in range(len(scores))]


def equity_mc(
    hero_weights: list[float],
    villain_weights: list[float],
    board: list[int] | tuple[int, ...] = (),
    trials: int = 10_000,
    seed: int = 20261217,
    keep_shares: bool = False,
) -> EquityResult:
    if trials <= 0:
        raise ValueError("trials must be positive")
    board_cards = tuple(board)
    if len(board_cards) > 5:
        raise ValueError("board has at most five cards")
    board_mask = 0
    for card in board_cards:
        board_mask |= 1 << card
    hero_entries = _entries(hero_weights, board_mask)
    villain_entries = _entries(villain_weights, board_mask)
    if hero_entries.total <= 0 or villain_entries.total <= 0:
        raise ValueError("a range has no legal combinations")
    rng = random.Random(seed)
    shares: list[float] = []
    win = 0.0
    tie = 0.0
    needed = 5 - len(board_cards)
    deck = [card for card in range(52) if not ((board_mask >> card) & 1)]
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
        used_mask = board_mask | hero_mask | (1 << va) | (1 << vb)
        runout: list[int]
        if needed:
            available = [card for card in deck if not ((used_mask >> card) & 1)]
            runout = rng.sample(available, needed)
        else:
            runout = []
        full_board = list(board_cards) + runout
        hero_score = evaluate_best([ha, hb, *full_board])
        villain_score = evaluate_best([va, vb, *full_board])
        share = 1.0 if hero_score > villain_score else 0.0 if hero_score < villain_score else 0.5
        shares.append(share)
        if share == 1.0:
            win += 1.0
        elif share == 0.5:
            tie += 1.0
    n = len(shares)
    mean = sum(shares) / n if n else 0.0
    variance = sum((value - mean) ** 2 for value in shares) / n if n else 0.0
    sd = math.sqrt(variance)
    ci = 1.96 * math.sqrt(variance / n) if n else 0.0
    return EquityResult(
        equity=mean,
        ci95=ci,
        win=win / n if n else 0.0,
        tie=tie / n if n else 0.0,
        trials=n,
        seed=seed,
        sd=sd,
        shares=shares if keep_shares else None,
    )


def exact_equity_heads_up(
    hero_weights: list[float],
    villain_weights: list[float],
    board: list[int] | tuple[int, ...],
) -> EquityResult:
    board_cards = tuple(board)
    if len(board_cards) != 5:
        raise ValueError("exact equity here requires a complete board")
    board_mask = 0
    for card in board_cards:
        board_mask |= 1 << card
    hero_entries = _entries(hero_weights, board_mask)
    villain_entries = _entries(villain_weights, board_mask)
    weighted_sum = 0.0
    total = 0.0
    wins = 0.0
    ties = 0.0
    for hero_pos, hero in enumerate(hero_entries.combos):
        ha, hb = COMBO_CARDS[hero]
        hero_mask = (1 << ha) | (1 << hb)
        hero_score = evaluate_best([ha, hb, *board_cards])
        hero_weight = hero_entries.weights[hero_pos]
        for villain_pos, villain in enumerate(villain_entries.combos):
            va, vb = COMBO_CARDS[villain]
            if hero_mask & ((1 << va) | (1 << vb)):
                continue
            villain_weight = villain_entries.weights[villain_pos]
            weight = hero_weight * villain_weight
            villain_score = evaluate_best([va, vb, *board_cards])
            if hero_score > villain_score:
                share = 1.0
                wins += weight
            elif hero_score < villain_score:
                share = 0.0
            else:
                share = 0.5
                ties += weight
            weighted_sum += weight * share
            total += weight
    if total <= 0:
        raise ValueError("no legal combination pairs")
    return EquityResult(
        equity=weighted_sum / total,
        ci95=0.0,
        win=wins / total,
        tie=ties / total,
        trials=0,
        seed=0,
        sd=0.0,
    )


def multiway_mc(
    ranges: list[list[float]],
    board: list[int] | tuple[int, ...] = (),
    trials: int = 10_000,
    seed: int = 20261217,
) -> list[EquityResult]:
    """Equal-contribution multiway equity with tie splitting.

    This is the notebook model's simplification: side pots are out of scope.
    """
    if len(ranges) < 2:
        raise ValueError("multiway needs at least two ranges")
    board_cards = tuple(board)
    board_mask = 0
    for card in board_cards:
        board_mask |= 1 << card
    entries = [_entries(weights, board_mask) for weights in ranges]
    if any(item.total <= 0 for item in entries):
        raise ValueError("a range has no legal combinations")
    rng = random.Random(seed)
    needed = 5 - len(board_cards)
    deck = [card for card in range(52) if not ((board_mask >> card) & 1)]
    totals = [0.0] * len(ranges)
    wins = [0.0] * len(ranges)
    ties = [0.0] * len(ranges)
    accepted = 0
    for _ in range(trials):
        used_mask = board_mask
        combos: list[int] = []
        ok = True
        for index, item in enumerate(entries):
            combo = _draw(rng, item, used_mask)
            if combo is None:
                ok = False
                break
            combos.append(combo)
            a, b = COMBO_CARDS[combo]
            used_mask |= (1 << a) | (1 << b)
        if not ok:
            continue
        runout = []
        if needed:
            available = [card for card in deck if not ((used_mask >> card) & 1)]
            runout = rng.sample(available, needed)
        full_board = list(board_cards) + runout
        scores = [evaluate_best([*COMBO_CARDS[combo], *full_board]) for combo in combos]
        best = max(scores)
        winners = [index for index, score in enumerate(scores) if score == best]
        share = 1.0 / len(winners)
        for index in winners:
            totals[index] += share
        if len(winners) == 1:
            wins[winners[0]] += 1.0
        else:
            for index in winners:
                ties[index] += 1.0
        accepted += 1
    n = max(1, accepted)
    out = []
    for index in range(len(ranges)):
        mean = totals[index] / n
        out.append(
            EquityResult(
                equity=mean,
                ci95=1.96 * math.sqrt(max(0.0, mean * (1.0 - mean)) / n),
                win=wins[index] / n,
                tie=ties[index] / n,
                trials=n,
                seed=seed,
                sd=math.sqrt(max(0.0, mean * (1.0 - mean))),
            )
        )
    return out


def exact_share_for_hands(hands: list[tuple[int, int]], board: list[int]) -> float:
    """Hero share for a single showdown, used by exact tie tests."""
    scores = [evaluate_best([a, b, *board]) for a, b in hands]
    return _share(scores)[0]
