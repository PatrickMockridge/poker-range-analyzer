# Combinations and the shape of equity

The sample space is not a metaphor. Hold'em has 1,326 concrete two-card combinations and 169 editable classes. This notebook counts the space, shows which classes carry how many combinations, and maps how much each class's equity moves when the opponent-range assumption changes.

> **Book home.** This lab is the full treatment behind the
> [overpairs notebook lab](../where-youre-losing/overpairs-and-bluff-catching.md#notebook-lab) and
> the [Refresher ranges lab](../part-1-foundations/ranges-and-buckets.md#notebook-lab-combinations-sensitivity-and-trust).
> The reading order is [the Part I lab map](../where-youre-losing/notebook-lab.md).

> **Notebook model · not an analyzer run.** Monte Carlo equity at the recorded seed and trial count, using the notebook's pure-Python model. It is parity-checked against the analyzer engine at the evaluator, combination-count, and exact-equity boundaries. Equity is not EV: betting, position, fold equity, and future streets are absent. The opponent ranges are assumptions.

<figure class="screenshot">
  <img src="../images/notebooks/class-combo-counts.png" alt="13 by 13 grid of hand classes annotated with 6, 4, or 12 combinations" />
  <figcaption>Pairs have 6 combinations, suited non-pairs 4, and offsuit non-pairs 12. A class weight is a fraction of that count, not a fraction of one hand. Exact combinatorics.</figcaption>
</figure>

A half-weight offsuit class moves six times as many combinations as a half-weight suited class. That is why the app stores combination-level beliefs even though the grid is painted by class.

<figure class="screenshot">
  <img src="../images/notebooks/equity-sensitivity.png" alt="13 by 13 heatmap of equity spread across tight, balanced, loose, and any-two opponent ranges" />
  <figcaption>The equity spread across four opponent ranges. Large values mark classes whose equity is a statement about the opponent's range, not a property of the class alone. Notebook simulation, not an analyzer run.</figcaption>
</figure>

{{#include generated/01-combinations.md}}

## What this does not show

Equity is not EV. The ranges are four assumptions, not a distribution over players, and the grid does not solve a strategy. A one-point difference between classes can sit inside the Monte Carlo interval. The notebook is a map of where range reading can matter, not a chart of what to play.

## Lab prompts

1. **Remove two cards.** Change `dead = parse_cards("As Kd")` to
   `parse_cards("Ah Kh")` in the card-removal cell. Recount `AA`, `KK`, and `AKs`. Observe which
   combinations your own cards delete.
2. **Narrow the intervals.** In `notebooks/pipelines/build_data.py`, change
   `CLASS_TRIALS = 2_000` to `10_000`; rebuild the data. Observe which sensitivity cells survive
   the narrower intervals and which were only sampling noise.
3. **Change the opponent.** In `build_data.py`, change the tight range from `TT+,AQs+,AKo` to
   `QQ+,AKs`; rebuild. Observe which classes gain spread when the opponent's range is narrower.

Local experiments only. Prompts that edit `build_data.py` or `notebooks/lib/beliefs.py` change
committed data when rebuilt; restore the data before committing. `npm run notebooks:check` fails
on a stale data/artifact diff.

## Read and run

- [Open the executed notebook](html/01-combinations.html) for the code and full table.
- [Download the notebook source](files/01-combinations.ipynb).
- [Open a fixed-hand preflop example in the analyzer](../../?example=holdem-aa-vs-kk&tab=equity&setup=0).
- Continue with [Counting the sample space](../math/counting-the-sample-space.md) and [Ranges as distributions](../math/ranges-as-distributions.md).

> **Fundamentals lens —** Count combinations before arguing about a percentage.
>
> **Intermediate lens —** A class weight is a fraction of its combinations; offsuit classes carry more mass.
>
> **Advanced lens —** Equity sensitivity across ranges is evidence about which read matters.
>
> **Pro lens —** A range is a distribution; a single class equity is a marginal summary.
