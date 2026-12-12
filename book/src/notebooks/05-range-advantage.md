# Range advantage and equity realization

A range has a shape, not just a size. This notebook draws the cumulative distribution of board strength for two ranges, compares composition and the top tail, and shows how hero equity falls as the field grows. It also states the limit clearly: the notebook cannot turn equity into realized EV.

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
