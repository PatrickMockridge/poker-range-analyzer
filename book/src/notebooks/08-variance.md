# Variance, bankroll, and win-rate significance

A positive EV does not guarantee a smooth bankroll. This notebook looks at the per-hand payoff distribution of one river spot, bootstraps bankroll paths from it, and calculates how many hands are needed before a win rate is distinguishable from zero.

> **Notebook model · not an analyzer run.** The samples come from one river spot in the pure-Python teaching model. Bootstrapping them describes that spot's variability, not a full strategy or a real player. Hand-to-hand independence is assumed. Win-rate arithmetic uses a normal approximation and a known SD.

<figure class="screenshot">
  <img src="../images/notebooks/payoff-distribution.png" alt="Histogram of per-hand payoffs with the mean marked" />
  <figcaption>The distribution is a mixture of fold and called branches, not a bell curve. The mean is the EV; the spread is the outcome variance behind bankroll swings. Notebook simulation, not an analyzer run.</figcaption>
</figure>

<figure class="screenshot">
  <img src="../images/notebooks/bankroll-fan.png" alt="Fan chart of bootstrapped bankroll paths with a median line and 5th to 95th percentile band" />
  <figcaption>Bootstrapped 1,000-hand paths from the spot's payoff distribution. The fan describes resampling variability, not a forecast. Hand independence and the one-spot strategy are assumptions. Notebook simulation, not an analyzer run.</figcaption>
</figure>

<figure class="screenshot">
  <img src="../images/notebooks/winrate-ci.png" alt="Log-log chart of win-rate confidence half-width versus hands for one, two, and five big blinds per 100" />
  <figcaption>The win-rate half-width falls as 1/sqrt(hands). The curves use one spot's per-hand SD and independent hands; they are planning arithmetic, not evidence about a real table. Notebook simulation, not an analyzer run.</figcaption>
</figure>

{{#include generated/08-variance.md}}

## What this does not show

The distribution is conditional on one spot and its ranges. Real sessions have correlated opponents, changing tables, and changing stack depths. The bootstrap is not a forecast, the normal approximation is approximate, and bankroll policy needs more than an EV and an SD.

## Read and run

- [Open the executed notebook](html/08-variance.html) for the bootstrap and power code.
- [Download the notebook source](files/08-variance.ipynb).
- [Open the river second pair on the EV tab](../../?example=holdem-river-second-pair&tab=ev&setup=0).
- Read [Monte Carlo, variance, and confidence](../math/monte-carlo-and-uncertainty.md) and [Advanced to pro](../part-6-tiers/advanced-pro.md).

> **Fundamentals lens —** A positive EV is an average, not a promise for the next hand.
>
> **Intermediate lens —** The per-hand SD determines how wide the bankroll path is.
>
> **Advanced lens —** Win-rate intervals shrink as 1/sqrt(hands); significant does not mean large.
>
> **Pro lens —** A sample-size calculation is only as good as the SD and independence assumptions behind it.
