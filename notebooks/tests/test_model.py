from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from lib.beliefs import standard_bayes, toy_bayes
from lib.ev import ev_bet, required_equity, required_fold_equity
from lib.io import read_json
from lib.stats import ci95, required_n, sd
from lib.sankey import draw_sankey

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "notebooks" / "data"


class ModelTest(unittest.TestCase):
    def test_dataset_shapes_and_provenance(self):
        classes = read_json(DATA / "classes.json")
        grid = read_json(DATA / "grid.json")
        beliefs = read_json(DATA / "beliefs.json")
        self.assertEqual(len(classes["classes"]), 169)
        self.assertEqual(len(grid["spots"]), 54)
        self.assertEqual(len(grid["exemplars"]), 3)
        for key in ("schemaVersion", "model", "seed", "trials"):
            self.assertIn(key, classes)
            self.assertIn(key, grid)
        raw = (DATA / "classes.json").read_text(encoding="utf-8")
        self.assertNotIn("timestamp", raw.lower())
        self.assertNotIn("capturedAt", raw)

    def test_ev_identities_from_generated_table(self):
        numbers = json.loads(
            (ROOT / "book/src/reference/example-numbers.json").read_text(encoding="utf-8")
        )
        entry = numbers["holdem-turn-semi-bluff"]
        pot = float(entry["pot"])
        for row in entry["ev"]:
            if row.get("kind") != "bet":
                continue
            identity = row["allFoldProbability"] * row["foldPayoff"] + (
                1.0 - row["allFoldProbability"]
            ) * row["calledEv"]
            self.assertAlmostEqual(identity, row["ev"], places=3)
            expected = ev_bet(
                pot, float(row.get("amount", 0.0)), row["foldEquity"], row["calledEv"]
            )
            self.assertAlmostEqual(
                expected,
                row["foldEquity"] * pot + (1.0 - row["foldEquity"]) * row["calledEv"],
                places=6,
            )
            self.assertGreaterEqual(required_fold_equity(pot, row["calledEv"]), 0.0)

    def test_call_threshold(self):
        self.assertAlmostEqual(required_equity(280.0, 93.0), 93.0 / (280.0 + 186.0), places=12)
        self.assertAlmostEqual(ev_bet(100.0, 50.0, 0.0, -20.0), -20.0, places=12)
        self.assertAlmostEqual(required_fold_equity(100.0, -20.0), 20.0 / 120.0, places=12)

    def test_toy_bayes_matches_book(self):
        toy = toy_bayes()
        step = next(item for item in toy.steps if abs(item.trust - 0.8) < 1e-9)
        self.assertEqual([round(value, 4) for value in step.weights], [1.968, 1.968, 1.956, 0.832])
        self.assertAlmostEqual(step.total_mass, 6.724, places=9)
        self.assertEqual([round(value, 4) for value in step.shares], [0.2927, 0.2927, 0.2909, 0.1237])
        normalized = standard_bayes(toy.prior, toy.likelihoods)
        self.assertAlmostEqual(sum(normalized), 1.0, places=12)
        app = next(item for item in toy.steps if item.trust == 1.0)
        for a, b in zip(normalized, app.shares):
            self.assertAlmostEqual(a, b, places=12)

    def test_stats(self):
        values = [1.0, 2.0, 3.0, 4.0, 5.0]
        self.assertAlmostEqual(ci95(values), 1.96 * sd(values) / (5 ** 0.5), places=12)
        self.assertGreater(required_n(2.0, 10.0), 0)
        self.assertEqual(required_n(0.0, 10.0), 0)

    def test_sankey_totals(self):
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt

        stages = [
            [("a", "A", 10.0)],
            [("b", "B", 4.0), ("c", "C", 6.0)],
        ]
        flows = [(0, "a", "b", 4.0), (0, "a", "c", 6.0)]
        fig, ax = plt.subplots()
        result = draw_sankey(ax, stages, flows)
        plt.close(fig)
        self.assertEqual(result.stage_totals, [10.0, 10.0])
        self.assertAlmostEqual(sum(result.flow_totals), 10.0)


if __name__ == "__main__":
    unittest.main()
