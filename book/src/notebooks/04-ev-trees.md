# Pot odds and EV trees

A bet is not one number. It is a fold branch and a called branch, each with its own probability and payoff. This notebook derives the call and bet trees, computes the two indifference thresholds, and shows how an illustrative river spot reconciles its expected fold equity with the sampled all-fold frequency.

> **Notebook model · not an analyzer run.** The arithmetic is exact; the worked inputs come from the notebook's own Python grid. The EV tree is one street, opponents fold or call, and profile probabilities are assumptions. The model is parity-checked against the analyzer engine at the evaluator, range, feature, and exact-equity boundaries, but its Monte Carlo numbers are its own.

<figure class="screenshot">
  <img src="../images/notebooks/call-ev-curve.png" alt="Call EV lines for three bet sizes, crossing zero at their break-even equities" />
  <figcaption>Call EV is linear in equity. The dashed line is the break-even equity for a 93-chip call; every bet has its own threshold. Notebook simulation, not an analyzer run.</figcaption>
</figure>

The call tree gives `EV(call) = e(P + 2B) − B` and the break-even price `e* = B / (P + 2B)`. The bet tree gives `EV(bet) = F P + (1 − F) C`, where `C` is the called branch's expected payoff. When `C < 0`, the bet needs `F* = |C| / (P + |C|)` folds; when `C ≥ 0`, it needs none. The notebook keeps the expected fold probability and the sampled all-fold frequency separate, because the EV identity uses the sampled frequency while the threshold uses the expectation.

<figure class="screenshot">
  <img src="../images/notebooks/bet-branch-bars.png" alt="Bar chart showing the fold-branch contribution, called-branch contribution, and total EV of a bet" />
  <figcaption>The fold branch contributes most of this semi-bluff's EV; the called branch is positive but smaller. The total is the branch identity, not a second estimate. Notebook simulation, not an analyzer run.</figcaption>
</figure>

{{#include generated/04-ev-trees.md}}

## What this does not show

The tree has no re-raise, no future street, and no size-dependent fold probability. A larger bet changes the pot math, not the opponent's response probability. That is why a size ranking can look precise while resting on an assumption the model does not vary. The profile is an assumption, not a measured frequency.

## Read and run

- [Open the executed notebook](html/04-ev-trees.html) for the full derivations and code.
- [Download the notebook source](files/04-ev-trees.ipynb) and run it locally.
- [Open the turn semi-bluff in the analyzer](../../?example=holdem-turn-semi-bluff&tab=ev&setup=0) for a separate generated-table comparison.
- Extend the derivation in [Expectation and the decision tree](../math/expectation-and-decision-trees.md).

> **Fundamentals lens —** Write the branches before comparing actions.
>
> **Intermediate lens —** Separate the fold branch from the called branch; the source of EV changes how robust it is.
>
> **Advanced lens —** Indifference gives the thresholds; derive `e*` and `F*` instead of guessing.
>
> **Pro lens —** Know which omitted branch would change the decision.
