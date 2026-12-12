"""Card and range-class encoding compatible with the TypeScript engine.

Cards are integers 0..51 with ``card = rank * 4 + suit``.  Ranks run 0 (deuce)
through 12 (ace); suits run 0..3 (clubs, diamonds, hearts, spades).  The 169
range classes use the engine's layout: pairs are ids 0..12, suited non-pairs
13..90, offsuit non-pairs 91..168.
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

RANK_CHARS = "23456789TJQKA"
SUIT_CHARS = "cdhs"
SUIT_SYMBOLS = ("♣", "♦", "♥", "♠")
RANKS_DESC = tuple(range(12, -1, -1))

CLASS_COUNT = 169
COMBO_COUNT = 1326


def rank_of(card: int) -> int:
    return card >> 2


def suit_of(card: int) -> int:
    return card & 3


def make_card(rank: int, suit: int) -> int:
    return rank * 4 + suit


def card_text(card: int) -> str:
    return f"{RANK_CHARS[rank_of(card)]}{SUIT_SYMBOLS[suit_of(card)]}"


def card_code(card: int) -> str:
    return f"{RANK_CHARS[rank_of(card)]}{SUIT_CHARS[suit_of(card)]}"


def parse_card(text: str) -> int:
    text = text.strip()
    if len(text) != 2:
        raise ValueError(f"invalid card {text!r}")
    rank = RANK_CHARS.index(text[0].upper())
    suit_char = text[1].lower()
    if suit_char in SUIT_CHARS:
        suit = SUIT_CHARS.index(suit_char)
    elif text[1] in SUIT_SYMBOLS:
        suit = SUIT_SYMBOLS.index(text[1])
    else:
        raise ValueError(f"invalid card {text!r}")
    return make_card(rank, suit)


def parse_cards(text: str) -> list[int]:
    return [parse_card(token) for token in text.split()]


def card_mask(cards: list[int] | tuple[int, ...]) -> int:
    mask = 0
    for card in cards:
        mask |= 1 << card
    return mask


@dataclass(frozen=True)
class ClassInfo:
    id: int
    hi: int
    lo: int
    suited: bool
    pair: bool


def class_id_from_ranks(hi: int, lo: int, suited: bool) -> int:
    if hi == lo:
        return hi
    index = hi * (hi - 1) // 2 + lo
    return 13 + index if suited else 91 + index


def get_class(id: int) -> ClassInfo:
    if id < 13:
        return ClassInfo(id, id, id, False, True)
    suited = id < 91
    index = id - 13 if suited else id - 91
    hi = 1
    while (hi + 1) * hi // 2 <= index:
        hi += 1
    lo = index - hi * (hi - 1) // 2
    return ClassInfo(id, hi, lo, suited, False)


def class_label(id: int) -> str:
    info = get_class(id)
    if info.pair:
        return RANK_CHARS[info.hi] * 2
    return f"{RANK_CHARS[info.hi]}{RANK_CHARS[info.lo]}{'s' if info.suited else 'o'}"


def class_combo_count(id: int) -> int:
    if id < 13:
        return 6
    return 4 if id < 91 else 12


def combo_class_id(a: int, b: int) -> int:
    ra, rb = rank_of(a), rank_of(b)
    hi, lo = (ra, rb) if ra > rb else (rb, ra)
    return class_id_from_ranks(hi, lo, suit_of(a) == suit_of(b))


@lru_cache(maxsize=1)
def combo_cards() -> tuple[tuple[int, int], ...]:
    return tuple((a, b) for a in range(52) for b in range(a + 1, 52))


@lru_cache(maxsize=1)
def combo_class_ids() -> tuple[int, ...]:
    return tuple(combo_class_id(a, b) for a, b in combo_cards())


def combo_index(a: int, b: int) -> int:
    if a == b:
        raise ValueError("a combo needs two distinct cards")
    lo, hi = (a, b) if a < b else (b, a)
    index = 0
    for x in range(lo):
        index += 51 - x
    return index + (hi - lo - 1)


COMBO_CARDS = combo_cards()
COMBO_CLASS = combo_class_ids()


def combo_label(index: int) -> str:
    a, b = COMBO_CARDS[index]
    return f"{card_code(a)}{card_code(b)}"


def class_combos(id: int) -> list[int]:
    return [index for index, cls in enumerate(COMBO_CLASS) if cls == id]


def class_grid() -> tuple[tuple[int, ...], ...]:
    """13x13 grid ids with ranks descending A..2, as used by the book/app."""
    grid: list[tuple[int, ...]] = []
    for row, row_rank in enumerate(RANKS_DESC):
        cells: list[int] = []
        for col, col_rank in enumerate(RANKS_DESC):
            if row == col:
                cells.append(class_id_from_ranks(row_rank, row_rank, False))
            elif row < col:
                cells.append(class_id_from_ranks(row_rank, col_rank, True))
            else:
                cells.append(class_id_from_ranks(col_rank, row_rank, False))
        grid.append(tuple(cells))
    return tuple(grid)
