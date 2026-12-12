# Statistical notebooks: how to use them

These eight notebooks are a computational extension of the book. They do not add new strategy rules. They let you manipulate the sample space, watch intervals converge, trace probability through a Bayes update, and see where a range edge is large enough to matter — and where it is only noise.

There are two tracks:

1. **Broad analysis** — notebooks 01–03 count the space, map range edge across 54 river spots, and separate action edge from outcome, sampling, and model variance.
2. **Teaching** — notebooks 04–08 derive pot odds and EV trees, range advantage and realization limits, Bayesian updating, fold equity and sizing, and variance/bankroll arithmetic.

## The model is not the app

The notebooks compute Hold'em equity and EV in **pure Python**. They share the analyzer's card/class encoding, river bucket rule, and six profile tables, and they are parity-checked against the analyzer engine at the evaluator, combination-count, range, feature, exact-equity, and profile boundaries.

They are still a **separate teaching model**:

- Hold'em only; no Omaha or five-card draw.
- Monte Carlo equity; exact enumeration only on complete boards and small fixed matchups.
- One street; opponents fold or call; no re-raises, future streets, implied odds, ICM, or equilibrium.
- Fold probability is bucket-based and size-independent, matching the app's documented limitation.
- Multiway equity uses equal contributions, not side pots.
- The profiles are behavioural assumptions, not GTO and not measurements of real players.

Every notebook, figure caption, and generated findings table is labelled **notebook model · not an analyzer run**. No notebook number is presented as an app result. The app's own assumptions are in [Assumptions and limits](../reference/assumptions-and-limits.md) and [Limitations](https://github.com/PatrickMockridge/poker-range-analyzer/blob/main/docs/limitations.md).

## Run them locally

The notebooks need Python 3.12 and the pinned requirements. From the repository root:

```bash
python3 -m venv notebooks/.venv
notebooks/.venv/bin/pip install -r notebooks/requirements.txt
notebooks/.venv/bin/python notebooks/pipelines/build_data.py
notebooks/.venv/bin/jupyter lab notebooks/
```

`build_data.py` writes the seeded datasets in `notebooks/data/`. The notebooks load those datasets for the broad sweeps; the teaching notebooks compute their small examples live. The build is deterministic for the pinned environment.

To rebuild the book artifacts after editing a notebook:

```bash
notebooks/.venv/bin/python notebooks/pipelines/build.py
npm run verify
```

`build.py` executes clean copies of the notebooks, writes the dark figures and executed HTML into the book tree, and updates `notebooks/manifest.json`. The Node-only checker in `book:check` verifies the committed hashes, so CI catches a stale or hand-edited artifact without installing Python.

## Notebook map

| Notebook                                                           | Question                                                                         | Book chapter                                       |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------- | -------------------------------------------------- |
| [01 Combinations and the shape of equity](01-combinations.md)      | Which classes swing most when the opponent range changes?                        | Counting the sample space; Ranges as distributions |
| [02 Where range edge lives](02-range-edge.md)                      | Where are action edge, outcome variance, and model sensitivity large?            | Turn and river; Model risk                         |
| [03 Noise, significance, and power](03-significance.md)            | When is an EV difference distinguishable from sampling noise?                    | Monte Carlo and uncertainty                        |
| [04 Pot odds and EV trees](04-ev-trees.md)                         | How do the call and bet trees produce the thresholds?                            | Expectation and decision trees                     |
| [05 Range advantage and equity realization](05-range-advantage.md) | What do CDFs and nut advantage say, and why is realization absent?               | Ranges as distributions                            |
| [06 Bayesian range updating](06-bayes.md)                          | How do prior, likelihood, and trust change shape and mass?                       | Bayes and beliefs                                  |
| [07 Fold equity and sizing](07-fold-equity.md)                     | Why does EV(bet) depend on both branches, and when is a size ranking meaningful? | EV and fold equity                                 |
| [08 Variance, bankroll, and win-rate significance](08-variance.md) | How wide are bankroll paths, and how many hands prove a win rate?                | Advanced to pro; Model risk                        |

The figures also appear in the relevant mathematics chapters. The full executed notebooks are linked from each chapter; the downloadable `.ipynb` files are the clean sources.
