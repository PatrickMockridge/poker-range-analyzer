# Statistical notebooks: the reference shelf

> **Start in Part I.** The reader-facing reading order is
> [the notebook lab map](../where-youre-losing/notebook-lab.md). This page is the full shelf:
> every notebook, its Part I and Refresher home, and how to run it.

These eight notebooks are a computational extension of the book. They do not add new strategy rules. They let you manipulate the sample space, watch intervals converge, trace probability through a Bayes update, and see where a range edge is large enough to matter — and where it is only noise.

## Two tracks

1. **Broad analysis** — notebooks 01–03 count the space, map range edge across 54 river spots, and separate action edge from outcome, sampling, and model variance.
2. **Teaching** — notebooks 04–08 derive pot odds and EV trees, range advantage and realization limits, Bayesian updating, fold equity and sizing, and variance/bankroll arithmetic.

## Where the labs live

| Notebook                                                           | Part I / Refresher home                                                                                                                                                                                                                     | Math, engine, or tier home      | First figure         |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------- |
| [01 Combinations and the shape of equity](01-combinations.md)      | [Overpairs](../where-youre-losing/overpairs-and-bluff-catching.md#notebook-lab); [Ranges refresher](../part-1-foundations/ranges-and-buckets.md#notebook-lab-combinations-sensitivity-and-trust)                                            | Counting; Ranges                | `class-combo-counts` |
| [02 Where range edge lives](02-range-edge.md)                      | [Wet boards](../where-youre-losing/wet-boards-and-big-pots.md#notebook-lab); [Part I map](../where-youre-losing/notebook-lab.md)                                                                                                            | Model risk; Turn and river      | `edge-variance-map`  |
| [03 Noise, significance, and power](03-significance.md)            | [The ceiling](../where-youre-losing/overview.md#the-ceiling); [Overpairs](../where-youre-losing/overpairs-and-bluff-catching.md#notebook-lab)                                                                                               | Monte Carlo                     | `ci-convergence`     |
| [04 Pot odds and EV trees](04-ev-trees.md)                         | [Overpairs](../where-youre-losing/overpairs-and-bluff-catching.md#notebook-lab); [Draws](../where-youre-losing/draws-and-semi-bluffs.md#notebook-lab); [EV refresher](../part-1-foundations/equity-pot-odds-ev.md#notebook-lab-the-ev-tree) | Expectation                     | `call-ev-curve`      |
| [05 Range advantage and equity realization](05-range-advantage.md) | [Wet boards](../where-youre-losing/wet-boards-and-big-pots.md#notebook-lab); [Ranges refresher](../part-1-foundations/ranges-and-buckets.md#notebook-lab-combinations-sensitivity-and-trust)                                                | Ranges                          | `range-cdf`          |
| [06 Bayesian range updating](06-bayes.md)                          | [Overpairs](../where-youre-losing/overpairs-and-bluff-catching.md#notebook-lab); [Ranges refresher](../part-1-foundations/ranges-and-buckets.md#notebook-lab-combinations-sensitivity-and-trust)                                            | Bayes                           | `bayes-sankey`       |
| [07 Fold equity and sizing](07-fold-equity.md)                     | [Draws](../where-youre-losing/draws-and-semi-bluffs.md#notebook-lab); [EV refresher](../part-1-foundations/equity-pot-odds-ev.md#notebook-lab-the-ev-tree)                                                                                  | EV and fold equity; Expectation | `ev-size-curve`      |
| [08 Variance, bankroll, and win-rate significance](08-variance.md) | [The ceiling](../where-youre-losing/overview.md#the-ceiling); [Advanced to pro](../part-6-tiers/advanced-pro.md#model-risk)                                                                                                                 | Monte Carlo                     | `bankroll-fan`       |

## How to read a shelf chapter

Each notebook chapter follows the same shape:

1. the question, the provenance line, and a **Book home** pointing back to the Part I or Refresher
   lab that uses it;
2. the figures, with captions that state what each one shows;
3. the generated findings table;
4. **What this does not show** (or the equivalent realization-limits section in notebook 05) —
   the model's limits;
5. **Lab prompts** — two or three parameter changes you can make locally;
6. **Read and run** — the executed HTML, the downloadable source, an analyzer example, and the
   book chapter it extends;
7. the four lenses.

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

`build_data.py` writes the seeded datasets in `notebooks/data/`. The notebooks load those datasets for the broad sweeps; the teaching notebooks compute their small examples live. The build is deterministic for the pinned environment. A local lab prompt is an experiment, not a book result until the artifacts are rebuilt and reviewed.

To rebuild the book artifacts after editing a notebook:

```bash
notebooks/.venv/bin/python notebooks/pipelines/build.py
npm run verify
```

`build.py` executes clean copies of the notebooks, writes the dark figures and executed HTML into the book tree, and updates `notebooks/manifest.json`. The Node-only checker in `book:check` verifies the committed hashes, so CI catches a stale or hand-edited artifact without installing Python.

The figures also appear in Part I, the Refresher, the mathematics spine, the engine, and the tier chapters. Every caption carries the notebook-model label; a second placement is a second reading, not a second model.
