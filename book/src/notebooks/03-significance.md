# Noise, significance, and power

An EV difference is an estimate. This notebook asks when it is distinguishable from sampling noise, why paired trials are more precise than independent samples, and how many trials a smaller edge would need. The answer is a statement about the simulation, not about a live opponent.

> **Book home.** This lab is the significance check behind
> [the ceiling in Where you're losing](../where-youre-losing/overview.md#the-ceiling) and the
> [overpairs notebook lab](../where-youre-losing/overpairs-and-bluff-catching.md#notebook-lab).
> The reading order is [the Part I lab map](../where-youre-losing/notebook-lab.md).

> **Notebook model · not an analyzer run.** Pure-Python teaching model; river spots; one street; fold/call responses only. Paired intervals share the same deals. Power curves use the normal approximation. The confidence interval covers sampling error only; it says nothing about a wrong range, profile, or omitted branch.

<figure class="screenshot">
  <img src="../images/notebooks/ci-convergence.png" alt="Running mean of the paired bet-minus-check difference with a narrowing 95 percent confidence band" />
  <figcaption>The running paired difference and its narrowing Wald band. One path is not a guarantee; the band is a normal approximation at each prefix, not a model-risk interval. Notebook simulation, not an analyzer run.</figcaption>
</figure>

The standard error is `sd / sqrt(n)` and the 95% half-width is `1.96 × SE`. The estimate wanders inside the band as the sample grows. If the decision flips across seeds, it is inside the noise.

<figure class="screenshot">
  <img src="../images/notebooks/paired-vs-independent.png" alt="Scatter comparing paired and independent confidence half-widths; points fall below the diagonal" />
  <figcaption>Paired versus independent comparison intervals for every grid spot. Common random numbers make the paired interval narrower. The diagonal is equal precision. Notebook simulation, not an analyzer run.</figcaption>
</figure>

<figure class="screenshot">
  <img src="../images/notebooks/power-curve.png" alt="Power curves for edge sizes of 2, 5, and 10 chips as trial count grows on a log axis" />
  <figcaption>Approximate 80%-power sample sizes for the exemplar's paired SD. Planning arithmetic assumes the SD is known; it is an estimate. Notebook simulation, not an analyzer run.</figcaption>
</figure>

{{#include generated/03-significance.md}}

## What this does not show

The interval is sampling noise only. Looking at many spots and picking the smallest p-value is not a family-wise guarantee. The normal approximation is weakest at extreme probabilities. And none of this is evidence about a real player's win rate.

## Lab prompts

1. **Plan a smaller edge.** Change `effects = [2.0, 5.0, 10.0]` to `[1.0, 3.0, 7.0]`. Observe
   how the required sample sizes move.
2. **Change the exemplar.** Change the selector from
   `startswith("dry-ace-high-balanced")` to `startswith("connected-low-balanced")`; observe the
   new paired SD and power curve.
3. **Use less data.** Truncate `paired` to its first 200 values. Watch the running band widen; the
   interval is a function of the sample, not a property of the decision.

Local experiments only. Prompts that edit `notebooks/pipelines/build_data.py` or
`notebooks/lib/beliefs.py` change committed data when rebuilt; restore the data before
committing. `npm run notebooks:check` fails on a stale data/artifact diff.

## Read and run

- [Open the executed notebook](html/03-significance.html) for the running interval and power code.
- [Download the notebook source](files/03-significance.ipynb).
- [Open the turn semi-bluff and use its seed sweep](../../?example=holdem-turn-semi-bluff&tab=ev&setup=0).
- Read [Monte Carlo, variance, and confidence](../math/monte-carlo-and-uncertainty.md).

> **Fundamentals lens —** Read the interval before the decimal.
>
> **Intermediate lens —** More trials narrow the interval; they do not fix a wrong assumption.
>
> **Advanced lens —** Paired comparisons are more precise when the deals are shared.
>
> **Pro lens —** A decision that flips across seeds is inside the noise.
