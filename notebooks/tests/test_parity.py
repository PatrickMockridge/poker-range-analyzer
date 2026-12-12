from __future__ import annotations

import array
import hashlib
import json
import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib.cards import (
    COMBO_CARDS,
    COMBO_CLASS,
    COMBO_COUNT,
    CLASS_COUNT,
    class_combo_count,
    class_label,
    combo_index,
    parse_cards,
)
from lib.equity import exact_equity_heads_up
from lib.evaluator import category_of, evaluate5, evaluate7
from lib.features import board_features, profile_by_id
from lib.ranges import class_combo_weights, parse_range

FIXTURE = Path(__file__).parent / "fixtures" / "engine-parity.json"


def fixed_weights(cards: tuple[int, int]) -> list[float]:
    weights = [0.0] * COMBO_COUNT
    weights[combo_index(*cards)] = 100.0
    return weights


class ParityTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_combo_class_mapping_and_labels(self):
        self.assertEqual(list(COMBO_CLASS), self.fixture["combos"]["classIds"])
        self.assertEqual(
            [class_label(index) for index in range(CLASS_COUNT)],
            self.fixture["combos"]["labels"],
        )
        self.assertEqual(
            [class_combo_count(index) for index in range(CLASS_COUNT)],
            self.fixture["combos"]["comboCounts"],
        )

    def test_five_card_scores_and_category_counts(self):
        scores = array.array("I")
        counts = [0] * 9
        for a in range(52):
            for b in range(a + 1, 52):
                for c in range(b + 1, 52):
                    for d in range(c + 1, 52):
                        for e in range(d + 1, 52):
                            score = evaluate5(a, b, c, d, e)
                            scores.append(score)
                            counts[category_of(score)] += 1
        if sys.byteorder == "big":
            scores.byteswap()
        digest = hashlib.sha256(scores.tobytes()).hexdigest()
        self.assertEqual(digest, self.fixture["fiveCard"]["hash"])
        self.assertEqual(counts, self.fixture["fiveCard"]["categoryCounts"])

    def test_seven_card_scores(self):
        for cards, expected in self.fixture["sevenCard"]["hands"]:
            self.assertEqual(evaluate7(*cards), expected)
        for cards, expected in self.fixture["sevenCard"]["targeted"]:
            self.assertEqual(evaluate7(*cards), expected)

    def test_board_features(self):
        for fixture in self.fixture["boards"]:
            board = parse_cards(fixture["board"])
            features = board_features(board)
            expected = {entry[0]: entry[1:] for entry in fixture["entries"]}
            actual = {
                index: (features.category[index], features.percentile[index], features.bucket[index])
                for index in range(COMBO_COUNT)
                if features.valid[index]
            }
            self.assertEqual(set(actual), set(expected), fixture["board"])
            for combo, (category, percentile, bucket) in expected.items():
                self.assertEqual(actual[combo][0], category, fixture["board"])
                self.assertEqual(actual[combo][2], bucket, fixture["board"])
                self.assertAlmostEqual(actual[combo][1], percentile, places=6)

    def test_profiles(self):
        for profile_id, expected in self.fixture["profiles"].items():
            profile = profile_by_id(profile_id)
            self.assertEqual(
                list(profile.bet_freq),
                [expected["betFreq"][str(bucket)] for bucket in range(4)],
            )
            for bucket in range(4):
                key = str(bucket)
                self.assertAlmostEqual(profile.facing[bucket][0], expected["facingFreq"][key]["fold"], places=9)
                self.assertAlmostEqual(profile.facing[bucket][1], expected["facingFreq"][key]["call"], places=9)
                self.assertAlmostEqual(profile.facing[bucket][2], expected["facingFreq"][key]["raise"], places=9)
                for size_index, size in enumerate(("tiny", "small", "medium", "large", "overbet", "allin")):
                    self.assertAlmostEqual(
                        profile.bet_size_mix[bucket][size_index],
                        expected["betSizeMix"][key][size],
                        places=9,
                    )
                    self.assertAlmostEqual(
                        profile.raise_size_mix[bucket][size_index],
                        expected["raiseSizeMix"][key][size],
                        places=9,
                    )

    def test_ranges(self):
        for fixture in self.fixture["ranges"]:
            parsed = parse_range(fixture["text"])
            self.assertEqual(bool(parsed.errors), bool(fixture["errors"]), fixture["text"])
            if fixture["errors"]:
                continue
            expanded = [0.0] * COMBO_COUNT
            for index, cls in enumerate(COMBO_CLASS):
                expanded[index] = float(parsed.weights[cls])
            expected = {combo: weight for combo, weight in fixture["combos"]}
            actual = {index: weight for index, weight in enumerate(expanded) if weight > 0}
            self.assertEqual(actual, expected, fixture["text"])

    def test_exact_equity(self):
        for fixture in self.fixture["exactEquity"]:
            board = parse_cards(fixture["board"])
            hero = (
                fixed_weights(tuple(parse_cards(" ".join(fixture["hero"]["fixed"]))))
                if "fixed" in fixture["hero"]
                else _range_weights(fixture["hero"]["range"])
            )
            villain = (
                fixed_weights(tuple(parse_cards(" ".join(fixture["villain"]["fixed"]))))
                if "fixed" in fixture["villain"]
                else _range_weights(fixture["villain"]["range"])
            )
            if fixture["equity"] is None:
                with self.assertRaises(ValueError):
                    exact_equity_heads_up(hero, villain, board)
                continue
            result = exact_equity_heads_up(hero, villain, board)
            self.assertAlmostEqual(result.equity, fixture["equity"], places=9)
            self.assertAlmostEqual(result.win, fixture["win"], places=9)
            self.assertAlmostEqual(result.tie, fixture["tie"], places=9)


def _range_weights(text: str | None) -> list[float]:
    parsed = parse_range(text or "")
    if parsed.errors:
        raise AssertionError(parsed.errors)
    return [float(parsed.weights[cls]) for cls in COMBO_CLASS]


if __name__ == "__main__":
    unittest.main()
