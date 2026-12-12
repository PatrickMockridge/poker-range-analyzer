"""Pure-Python teaching model for the statistical notebook collection.

The model is deliberately narrow: Hold'em, weighted two-card ranges, Monte Carlo
equity, and a one-street fold/call EV tree.  It is parity-checked against the
TypeScript engine at the evaluator, range, feature, profile, and exact-equity
boundaries; it is not the app's engine.
"""

from .cards import (  # noqa: F401
    CLASS_COUNT,
    COMBO_CARDS,
    COMBO_CLASS,
    COMBO_COUNT,
    RANK_CHARS,
    SUIT_CHARS,
    card_text,
    class_label,
    combo_index,
    parse_card,
    parse_cards,
)
from .evaluator import CATEGORY, category_of, evaluate5, evaluate6, evaluate7, evaluate_best  # noqa: F401
