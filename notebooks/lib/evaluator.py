"""Poker hand evaluator with the engine's packed score encoding.

A score is ``(category << 20) | (r0 << 16) | (r1 << 12) | (r2 << 8) |
(r3 << 4) | r4`` where the ranks are the tiebreak ranks, strongest first.
The evaluator is intentionally identical in semantics to
``src/engine/evaluator.ts`` so parity tests can compare exact integers.
"""

from __future__ import annotations

CATEGORY = {
    "HIGH_CARD": 0,
    "PAIR": 1,
    "TWO_PAIR": 2,
    "TRIPS": 3,
    "STRAIGHT": 4,
    "FLUSH": 5,
    "FULL_HOUSE": 6,
    "QUADS": 7,
    "STRAIGHT_FLUSH": 8,
}


def pack(category: int, *ranks: int) -> int:
    r0, r1, r2, r3, r4 = (tuple(ranks) + (0, 0, 0, 0, 0))[:5]
    return (
        (category << 20)
        | (r0 << 16)
        | (r1 << 12)
        | (r2 << 8)
        | (r3 << 4)
        | r4
    )


def straight_high_rank(mask: int) -> int:
    """Highest straight rank in a 13-bit rank mask, or -1.

    The wheel A-5 returns 3 (the five), matching the engine's convention.
    """
    for high in range(12, 3, -1):
        window = 0b11111 << (high - 4)
        if mask & window == window:
            return high
    wheel = (1 << 12) | 0b1111
    if mask & wheel == wheel:
        return 3
    return -1


def _top_ranks(mask: int, count: int = 5) -> list[int]:
    ranks: list[int] = []
    for rank in range(12, -1, -1):
        if mask & (1 << rank):
            ranks.append(rank)
            if len(ranks) == count:
                break
    while len(ranks) < count:
        ranks.append(0)
    return ranks


def _score(cards: list[int]) -> int:
    rank_counts = [0] * 13
    suit_counts = [0] * 4
    suit_masks = [0] * 4
    rank_mask = 0
    for card in cards:
        rank = card >> 2
        suit = card & 3
        rank_counts[rank] += 1
        suit_counts[suit] += 1
        suit_masks[suit] |= 1 << rank
        rank_mask |= 1 << rank

    flush_suit = -1
    for suit in range(4):
        if suit_counts[suit] >= 5:
            flush_suit = suit
            break

    if flush_suit >= 0:
        straight = straight_high_rank(suit_masks[flush_suit])
        if straight >= 0:
            return pack(CATEGORY["STRAIGHT_FLUSH"], straight)

    quad = -1
    trip1 = -1
    for rank in range(12, -1, -1):
        count = rank_counts[rank]
        if count == 4:
            quad = rank
            break
        if count == 3 and trip1 < 0:
            trip1 = rank

    if quad >= 0:
        kicker = 0
        for rank in range(12, -1, -1):
            if rank != quad and rank_counts[rank] > 0:
                kicker = rank
                break
        return pack(CATEGORY["QUADS"], quad, kicker)

    if trip1 >= 0:
        pair_for_house = -1
        for rank in range(12, -1, -1):
            if rank != trip1 and rank_counts[rank] >= 2:
                pair_for_house = rank
                break
        if pair_for_house >= 0:
            return pack(CATEGORY["FULL_HOUSE"], trip1, pair_for_house)

    if flush_suit >= 0:
        return pack(CATEGORY["FLUSH"], *_top_ranks(suit_masks[flush_suit]))

    straight = straight_high_rank(rank_mask)
    if straight >= 0:
        return pack(CATEGORY["STRAIGHT"], straight)

    if trip1 >= 0:
        kickers = [rank for rank in range(12, -1, -1) if rank != trip1 and rank_counts[rank] > 0]
        return pack(CATEGORY["TRIPS"], trip1, kickers[0] if kickers else 0, kickers[1] if len(kickers) > 1 else 0)

    pair1 = -1
    pair2 = -1
    for rank in range(12, -1, -1):
        if rank_counts[rank] == 2:
            if pair1 < 0:
                pair1 = rank
            elif pair2 < 0:
                pair2 = rank
                break

    if pair1 >= 0:
        if pair2 >= 0:
            kicker = 0
            for rank in range(12, -1, -1):
                if rank not in (pair1, pair2) and rank_counts[rank] > 0:
                    kicker = rank
                    break
            return pack(CATEGORY["TWO_PAIR"], pair1, pair2, kicker)
        kickers = [rank for rank in range(12, -1, -1) if rank != pair1 and rank_counts[rank] > 0]
        k1 = kickers[0] if kickers else 0
        k2 = kickers[1] if len(kickers) > 1 else 0
        k3 = kickers[2] if len(kickers) > 2 else 0
        return pack(CATEGORY["PAIR"], pair1, k1, k2, k3)

    return pack(CATEGORY["HIGH_CARD"], *_top_ranks(rank_mask))


def evaluate5(a: int, b: int, c: int, d: int, e: int) -> int:
    return _score([a, b, c, d, e])


def evaluate6(a: int, b: int, c: int, d: int, e: int, f: int) -> int:
    return _score([a, b, c, d, e, f])


def evaluate7(a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int:
    return _score([a, b, c, d, e, f, g])


def evaluate_best(cards: list[int] | tuple[int, ...]) -> int:
    return _score(list(cards))


def category_of(score: int) -> int:
    return score >> 20


def tiebreak_ranks(score: int) -> tuple[int, int, int, int, int]:
    return (
        (score >> 16) & 0xF,
        (score >> 12) & 0xF,
        (score >> 8) & 0xF,
        (score >> 4) & 0xF,
        score & 0xF,
    )
