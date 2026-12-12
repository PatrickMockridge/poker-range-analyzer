# Monte Carlo, variance, and confidence

The equity table says 23.6% ±0.83. What does the ±0.83 mean? How many trials would make it
±0.1? And why does one hand report 0.00pp while another reports a wide interval?

Monte Carlo is sampling. The app deals a hand from each range, runs out the board, evaluates the
showdown, and repeats. The average is an estimate of the true equity under the model. The
interval describes how much the estimate would move if the sampling were repeated. This chapter
derives the interval, explains the seeds, and separates sampling noise from model error.

## The estimator

Let `X_i` be the hero's share of the pot on trial `i`. For a win, `X_i = 1`; for a loss, `0`;
for a `k`-way tie, `1/k`. The equity estimate is the sample mean:

```
μ̂ = (1/n) Σ_i X_i
```

The estimator is unbiased: if you repeated the whole experiment many times, the average of the
estimates would equal the true equity under the model. A single estimate is one sample.

## Variance and standard error

The variance of a single trial is `Var(X)`. The variance of the sample mean is `Var(X)/n`, so
the **standard error** is:

```
SE = sqrt(Var(X) / n)
```

For a win/loss variable with probability `p`, `Var(X) = p(1 − p)`, so:

```
SE = sqrt(p(1 − p) / n)
```

The 95% confidence interval is the normal approximation:

```
CI = μ̂ ± 1.96 × SE
```

The 1.96 is the 97.5th percentile of the standard normal distribution; the interval between the
2.5th and 97.5th percentiles contains 95% of the sampling distribution. It is an approximation,
and it is the one the app uses for equity, EV, and the pooled shard intervals.

<figure class="screenshot">
  <img src="../images/notebooks/ci-convergence.png" alt="Running mean of the paired bet-minus-check difference with a narrowing 95 percent confidence band" />
  <figcaption>A running paired estimate and its narrowing Wald band. One path is not a guarantee; the band is the normal approximation at each prefix, not a model-risk interval. Notebook simulation at the recorded seed and trial count; not an analyzer run.</figcaption>
</figure>

The band narrows as `1/sqrt(n)`; one path is not a guarantee. Notebook 03 changes the sample and
the exemplar, and notebook 08 shows the bankroll version of the same arithmetic. [Notebook lab:
03](../notebooks/03-significance.md#lab-prompts) · [bankroll
lab](../notebooks/08-variance.md#lab-prompts).

## The sample-size arithmetic

Suppose you want a half-width of 1 percentage point at `p = 0.5`, the worst case:

```
1.96 × sqrt(0.25 / n) = 0.01
sqrt(0.25 / n) = 0.01 / 1.96
0.25 / n = (0.01 / 1.96)²
n = 0.25 × (1.96 / 0.01)²
  = 0.25 × 38,416
  = 9,604
```

For ±0.5 points, `n = 38,416`. The app's Standard precision uses 20,000 equity trials for
Hold'em, which gives about ±0.7 points at `p = 0.5`; its Precise setting uses 100,000. The
book's generated tables use 6,000 to 20,000 trials, so their intervals are around ±1 point or
smaller.

## Ties and fractional shares

If two players tie, each gets half the pot. If three tie, each gets a third. The share variable
is not Bernoulli, but the sample variance formula still works:

```
variance = (1/n) Σ X_i² − μ̂²
```

The app accumulates `X_i²` alongside `X_i` for exactly this reason. Ties usually reduce the
variance relative to a win/loss variable with the same mean, because a tie gives both players a
middle value instead of giving one player everything. That is why the turn semi-bluff's table
interval (0.92pp) is slightly narrower than the Bernoulli estimate with the same mean (about
0.95pp).

## Sharding

The app splits a large job into shards, each with its own seed, and merges the results. The
shard size is fixed by job type: 1,000 trials per equity shard, 500 per EV shard, with a cap of
32 shards. The merge must recover the variance, not just average the means.

Each shard reports its own mean `m_i`, its own interval, and its trial count `n_i`. The merge
recovers each shard's standard deviation from its interval:

```
s_i = ci_i × sqrt(n_i) / 1.96
```

Then it pools within-shard and between-shard variance:

```
grand = Σ n_i m_i / Σ n_i
pooled = [Σ (n_i − 1) s_i² + n_i (m_i − grand)²] / (N − 1)
CI = 1.96 × sqrt(pooled / N)
```

The between-shard term is why the pooled interval is not a simple average of the shard
intervals. It is still an approximation; the exact sampling distribution of a pooled estimate is
not normal in general.

## Exact versus sampled

The engine has an exact heads-up path. When there are two players, at least three board cards,
and the estimated evaluation count is at most 2,000,000, it can enumerate the runouts instead of
sampling. Exact results have no sampling error.

But the analyzer's **Equity tab calls the side-pot equity engine, which is always Monte Carlo.**
The exact path exists in the standalone equity engine and is used by the outs tool and the
benchmarks; it is not what the Equity tab displays. A 0.00pp interval in the tab means every
sampled outcome was identical — a fixed hand on a complete board, for example — not that the
engine enumerated the sample space.

This distinction matters for the book's language. "Exact" means counted; "deterministic sample"
means every trial produced the same value. The side-pot example and the Omaha quartering example
are deterministic samples: the hands are fixed and the board is complete, so the interval is
zero. The aces-versus-kings example is a sampled board: both hands are fixed, but the five
community cards are not, so the interval is 0.52pp.

## Seeds

The app uses a seeded pseudo-random generator (sfc32), never `Math.random`. The same seed and
trials produce the same table. The book's generator pins a seed per scenario and records it in
the fragment, so the printed numbers are reproducible.

A different seed moves the numbers within the interval. The new seed-sweep table in the worked
examples makes this concrete. For the turn semi-bluff, five seeds give best-aggressive EVs of
186.2, 188.9, 192.4, 191.7, and 191.9, with intervals around ±3.5 chips. The spread is the
sampling noise the interval describes. If a decision flips across seeds, the decision is inside
the noise.

## The noise margin

When two candidate actions have EVs `EV_a` and `EV_b`, the app's headline can warn that the
margin is close. A conservative screen is:

```
|EV_a − EV_b| ≤ 1.96 × sqrt(SE_a² + SE_b²)
```

If the gap is smaller than that, the two candidates cannot be distinguished at 95% by these
runs. The screen is conservative because the candidates share the same trials and are
correlated; the true paired standard error is usually smaller. Treat it as a warning, not a
formal test. Chapter 8 explains what to do when the warning fires: vary the assumptions.

## Worked numbers

The river second-pair equity is 23.6% from 10,000 trials:

```
SE = sqrt(0.236 × 0.764 / 10,000)
   = sqrt(0.00001803)
   = 0.00425
   = 0.425pp
CI = 1.96 × 0.425 = 0.83pp
```

The combo-draw drill is 23.1% from 6,000 trials:

```
SE = sqrt(0.231 × 0.769 / 6,000) = 0.544pp
CI = 1.96 × 0.544 = 1.06pp
```

The turn semi-bluff is 37.8% from 10,000 trials: the Bernoulli estimate is 0.95pp, and the
table reports 0.92pp because the tie shares reduce the variance.

The call EV intervals are larger in chips because the payoff varies with the pot and the
opponent's response. The turn bet's EV interval is ±3.5 chips; the river call's is ±4.0 chips.
Those are the scales on which "close" should be judged.

## In the analyzer

Open any equity table and change the precision:

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="equity" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=equity&amp;setup=0">Open the river hand on the Equity tab ↗</a>

Fast uses fewer trials and a wider interval; Precise uses more and a narrower one. The estimate
moves inside the interval; the interval shrinks. That is the trade-off, made visible.

The seed-sweep table in the worked examples is the other half of the lesson: the same decision,
five seeds, five estimates inside the same interval.

## What this does not tell you

- **The interval is sampling noise only.** It does not cover a wrong range, a wrong profile, or
  a missing branch of the decision tree.
- **The normal approximation is weakest at extreme probabilities.** A 1% event needs more trials
  for the same relative precision.
- **The pooled interval is approximate.** Sharding is an engineering convenience, not a
  statistical guarantee.
- **A zero interval is not proof of exactness.** It can mean a deterministic sample.
- **Candidates are correlated.** The conservative margin rule overstates the uncertainty of
  their difference.

## Practice

1. `p = 0.5`, `n = 10,000`. What are the standard error and the 95% interval?
2. How many trials give a ±1-point interval at `p = 0.5`? How many for ±0.5?
3. Why can a fixed-hand, complete-board example show 0.00pp?

<details class="drill-reveal">
<summary>Answers</summary>

1. `SE = sqrt(0.25/10,000) = 0.5pp`; `CI = 0.98pp`.
2. 9,604 trials for ±1 point; 38,416 for ±0.5.
3. Every sampled showdown has the same outcome, so the sample variance is zero. That is a
   deterministic sample, not an exact enumeration of the sample space.

</details>

> **Fundamentals lens —** A sampled number is an estimate. Read the interval before you read the
> decimal.
>
> **Intermediate lens —** More trials narrow the interval; they do not fix a wrong assumption.
>
> **Advanced lens —** Distinguish sampling noise from model error. The interval covers only the
> first.
>
> **Pro lens —** If a decision flips across seeds, it is inside the noise. Do not build a
> strategy on the third decimal.
