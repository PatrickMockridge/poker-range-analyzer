# Range advantage and equity realization

A range has a shape, not just a size. This notebook draws the cumulative distribution of board strength for two ranges, compares composition and the top tail, and shows how hero equity falls as the field grows. It also states the limit clearly: the notebook cannot turn equity into realized EV.

> **Book home.** This lab is the full treatment behind the
> [wet-board notebook lab](../where-youre-losing/wet-boards-and-big-pots.md#notebook-lab) and the
> [Refresher ranges lab](../part-1-foundations/ranges-and-buckets.md#notebook-lab-combinations-sensitivity-and-trust).
> The reading order is [the Part I lab map](../where-youre-losing/notebook-lab.md).

> **Notebook model · not an analyzer run.** CDFs and composition are exact on the complete board. Multiway equity is Monte Carlo with equal contributions and tie splitting; side pots are out of scope. No future streets, position, or fold equity, so realization is not modeled.

<figure class="screenshot">
  <img src="../images/notebooks/range-cdf.png" alt="Cumulative distribution curves for tight and loose ranges on the same river board" />
  <figcaption>A lower CDF means more mass at stronger percentiles. Exact enumeration on the complete board; no Monte Carlo interval. The uncertainty is in the range and board assumptions, not the count.</figcaption>
</figure>

**Range advantage** is a CDF comparison: one range has less mass at or below every relevant threshold. **Nut advantage** is the top tail: more mass above a high threshold. The two can disagree, which is why one board can favor a player for small bets and the other for large ones.

<figure class="screenshot">
  <img src="../images/notebooks/multiway-equity.png" alt="Line chart of hero equity with confidence intervals for two through five players" />
  <figcaption>Equal-contribution multiway Monte Carlo. Hero equity falls as the field grows, but the pot grows too; this is not a betting strategy. Side pots and future betting are out of scope. Notebook simulation, not an analyzer run.</figcaption>
</figure>

{{#include generated/05-range-advantage.md}}

## Why realization is not modeled

Equity assumes the hand reaches showdown with no more betting. Realization is the share of that equity a hand actually converts, given position, future streets, fold equity, and the opponent's strategy. The app's one-street model does not simulate future streets, and neither does this notebook. A high-equity hand out of position may realize less; a low-equity hand with fold equity may realize more through folds.

## Lab prompts

1. **Change the board.** Change `entry = beliefs["cdfs"][0]` to `beliefs["cdfs"][1]`. Observe
   whether the tight/loose CDF ordering changes and whether the nut-advantage tail moves.
2. **Change the field.** Reorder the multiway `villains` list so `"any-two"` comes first. Observe
   the steeper equity drop as the field widens.
3. **Narrow the interval.** Change `trials=3_000` to `trials=20_000` in the multiway loop. Watch
   the intervals narrow; the exact CDF on the complete board does not get an interval at all.

Local experiments only. Prompts that edit `notebooks/pipelines/build_data.py` or
`notebooks/lib/beliefs.py` change committed data when rebuilt; restore the data before
committing. `npm run notebooks:check` fails on a stale data/artifact diff.

## Read and run

- [Open the executed notebook](html/05-range-advantage.html) for the CDF and multiway code.
- [Download the notebook source](files/05-range-advantage.ipynb).
- [Open the dry-king c-bet drill on the Composition tab](../../?example=drill-holdem-cbet-dry-king&tab=composition&setup=0).
- Read [Ranges as distributions](../math/ranges-as-distributions.md).

> **Fundamentals lens —** A range has a shape, not just a size.
>
> **Intermediate lens —** Composition is arithmetic; equity is sampled. Do not put a sampling interval on a composition bar.
>
> **Advanced lens —** Range advantage is a CDF comparison; nut advantage is the top tail.
>
> **Pro lens —** Equity is not realization; the future betting rounds decide what the equity is worth.
