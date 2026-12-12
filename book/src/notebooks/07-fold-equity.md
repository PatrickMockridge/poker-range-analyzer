# Fold equity and sizing

A bet is a fold branch plus a called branch. This notebook takes one river spot, varies the bet size, and separates the part of EV that comes from folds from the part that comes from the called branch. Because the model holds fold probability constant across sizes, the size ranking is a pot-math result, not evidence that larger bets earn more folds.

> **Book home.** This lab is the full treatment behind the
> [draws notebook lab](../where-youre-losing/draws-and-semi-bluffs.md#notebook-lab) and the
> [Refresher EV lab](../part-1-foundations/equity-pot-odds-ev.md#notebook-lab-the-ev-tree). The
> reading order is [the Part I lab map](../where-youre-losing/notebook-lab.md).

> **Notebook model · not an analyzer run.** Pure-Python teaching model: one street, opponents fold or call; fold probability is bucket-based and size-independent. Profile tables are assumptions, not GTO. No re-raises, future streets, implied odds, or ICM.

<figure class="screenshot">
  <img src="../images/notebooks/ev-size-curve.png" alt="Three EV-versus-bet-size curves for tight, balanced, and lag profiles, with a check baseline" />
  <figcaption>EV by size under three response profiles. Fold probability is identical across sizes; the curves show the pot-math effect and how the ranking depends on the called branch. Notebook simulation, not an analyzer run.</figcaption>
</figure>

`EV(bet) = F P + (1 − F) C`, where `C` is the called branch's expected payoff. If `C < 0`, the bet needs `F* = |C| / (P + |C|)` folds; if `C ≥ 0`, it needs none. The threshold is an indifference calculation, not a prediction.

<figure class="screenshot">
  <img src="../images/notebooks/fold-equity-sankey.png" alt="Sankey diagram splitting a bet's probability into fold and called branches, then into their endpoints" />
  <figcaption>Probability mass, not chips: fold versus called, then their endpoints. The branch labels carry the chip contributions. Notebook simulation, not an analyzer run.</figcaption>
</figure>

{{#include generated/07-fold-equity.md}}

## What this does not show

No size-dependent folds, no re-raise, no future street. The called branch is an average, not one hand. A significant paired interval is not a strategy; it says the difference is distinguishable under this model.

## Lab prompts

1. **Move the spot.** Change the spot id from `dry-ace-high-polarized-balanced` to
   `connected-low-balanced-loose`. Observe the size ranking and the sign of the called branch.
2. **Add a profile.** Add `"bluffy"` to `PROFILE_IDS` in
   `notebooks/pipelines/build_data.py`, rebuild the data, and add it to the notebook's profile
   loop. Observe how the third curve moves when the opponent bluffs more.
3. **Add a size.** Add `200.0` to `SIZES` in `build_data.py`, rebuild, and compare the ranking.
   The model holds fold probability constant across sizes, so a new size changes the pot math,
   not the response rate.

Local experiments only. Prompts that edit `notebooks/pipelines/build_data.py` or
`notebooks/lib/beliefs.py` change committed data when rebuilt; restore the data before
committing. `npm run notebooks:check` fails on a stale data/artifact diff.

## Read and run

- [Open the executed notebook](html/07-fold-equity.html) for the EV curves and threshold table.
- [Download the notebook source](files/07-fold-equity.ipynb).
- [Open the thin-value river drill on the EV tab](../../?example=drill-holdem-thin-value-river&tab=ev&setup=0).
- Read [EV, fold equity, and required equity](../part-3-engine/ev-and-fold-equity.md) and [Expectation and the decision tree](../math/expectation-and-decision-trees.md).

> **Fundamentals lens —** A bet is a fold branch plus a called branch.
>
> **Intermediate lens —** Required fold equity is an indifference calculation, not a prediction.
>
> **Advanced lens —** Equal fold probabilities flatten size rankings; know which assumption is doing the work.
>
> **Pro lens —** A missing re-raise branch is a directional error, not a rounding error.
