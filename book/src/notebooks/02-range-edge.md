# Where range edge lives

A large action edge and a swingy result are different things. This notebook measures 54 river spots — six boards, three hero range constructions, and three villain ranges — with paired trials at three bet sizes. It separates four things the word "variance" can mean and maps where range play creates a decision edge worth having.

> **Book home.** This lab is the measurement behind the
> [wet-board notebook lab](../where-youre-losing/wet-boards-and-big-pots.md#notebook-lab) and the
> broad map in [the Part I notebook lab](../where-youre-losing/notebook-lab.md). Pair it with
> [03 Noise, significance, and power](03-significance.md) when you want to know whether an edge
> survives its interval.

> **Notebook model · not an analyzer run.** Pure-Python teaching model: river only, one street, opponents fold or call. Fold probability is bucket-based and size-independent. The profiles are assumptions, not GTO. The grid is a designed simulation, not a sample of real players.

<figure class="screenshot">
  <img src="../images/notebooks/edge-variance-map.png" alt="Scatter of action edge against outcome standard deviation, colored by board family, with median quadrant lines" />
  <figcaption>Action edge versus outcome variance. Points in the upper-right have both a large edge and noisy outcomes; point size is model sensitivity. Quadrant lines are medians of this grid, not universal thresholds. Notebook simulation, not an analyzer run.</figcaption>
</figure>

The four qualified meanings are:

- **outcome variance** — the per-hand SD of the chosen action's payoff;
- **sampling variance** — the standard error of the Monte Carlo EV estimate;
- **model variance** — how far the EV moves across the profile assumptions;
- **cross-combination dispersion** — the spread of EV across hands in the hero's range.

A high-outcome-variance spot with no action edge is a trap: the noise is real, but there is no decision value to harvest.

<figure class="screenshot">
  <img src="../images/notebooks/edge-by-board.png" alt="Heatmap of mean action edge by river board and hero construction versus villain range" />
  <figcaption>Mean edge by board and range construction in this grid. The values are cells of a simulation design, not population estimates. Notebook simulation, not an analyzer run.</figcaption>
</figure>

{{#include generated/02-range-edge.md}}

## What this does not show

No future streets, no re-raises, no side pots, no ICM, and no real players. The quadrant lines are medians of 54 designed spots. Use the map to ask better questions, not to memorise "bet the upper-right."

## Lab prompts

1. **Read one board.** Filter the frame before the scatter:
   `frame = frame[frame["board"] == "connected-low"]`. Observe how the medians and quadrant lines
   move when the grid is no longer balanced across boards.
2. **Change the sizes.** In `notebooks/pipelines/build_data.py`, change
   `SIZES = (33.0, 75.0, 125.0)` to `(50.0, 100.0, 200.0)`; rebuild the data. Compare the board
   heatmap before and after.
3. **Move the quadrant line.** Change `high_edge = frame["edge"].quantile(0.75)` to `0.5` and
   count the high-edge/high-variance quadrant. A quadrant line is a choice, not a law.

Local experiments only. Prompts that edit `build_data.py` or `notebooks/lib/beliefs.py` change
committed data when rebuilt; restore the data before committing. `npm run notebooks:check` fails
on a stale data/artifact diff.

## Read and run

- [Open the executed notebook](html/02-range-edge.html) for the full grid and code.
- [Download the notebook source](files/02-range-edge.ipynb).
- [Open the river second-pair example in the analyzer](../../?example=holdem-river-second-pair&tab=ev&setup=0).
- Read [Model risk and decision stability](../math/model-risk-and-decision-stability.md) and [Turn and river](../part-4-strategy/turn-river.md).

> **Fundamentals lens —** Separate a swingy result from a valuable decision.
>
> **Intermediate lens —** Edge is best action minus the alternative; variance is a different axis.
>
> **Advanced lens —** Model sensitivity can be larger than sampling error; vary the profile before trusting a ranking.
>
> **Pro lens —** A high-variance, low-edge spot is a trap, not an opportunity.
