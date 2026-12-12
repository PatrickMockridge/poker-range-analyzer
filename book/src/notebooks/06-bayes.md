# Bayesian range updating

The opponent bets the river. Before the bet their range was wide; after it, narrower and stronger. How much narrower, and by what rule? This notebook derives Bayes, applies the app's trust blend, and draws the prior-to-posterior flow at bucket level.

> **Book home.** This lab is the full treatment behind the
> [overpairs notebook lab](../where-youre-losing/overpairs-and-bluff-catching.md#notebook-lab) and
> the [Refresher ranges lab](../part-1-foundations/ranges-and-buckets.md#notebook-lab-combinations-sensitivity-and-trust).
> The reading order is [the Part I lab map](../where-youre-losing/notebook-lab.md).

> **Notebook model · not an analyzer run.** The app's likelihood is `(1 − t) + tL` and the posterior is deliberately not normalized. The shape is Bayes; the total mass is evidence, not a probability. Under the default policy context the likelihood is constant within a bucket, so the bucket flow is exact for the app model. The profile is an assumption, not a measured population.

<figure class="screenshot">
  <img src="../images/notebooks/bayes-sankey.png" alt="Sankey diagram of prior hand weights flowing to posterior weights, with the total mass shrinking" />
  <figcaption>Widths are unnormalized mass: prior times the trust-smoothed likelihood. The total shrinks from 22 effective combinations to 6.724; the shares are what downstream sampling uses. Notebook model, not an analyzer run.</figcaption>
</figure>

The trust slider is a linear blend toward no update, not a temperature. More trust applies more of the action model; it does not mean "more certain the hero is ahead."

<figure class="screenshot">
  <img src="../images/notebooks/trust-path.png" alt="Two panels: posterior shares by hand versus trust, and retained total mass versus trust" />
  <figcaption>Trust changes the shape and the mass. Shares are normalized within each step; retained mass is not. A real decision need not be monotone in trust because the price and the surviving hands also change. Notebook model, not an analyzer run.</figcaption>
</figure>

{{#include generated/06-bayes.md}}

## What this does not show

The profile is not calibrated, the app does not solve a joint posterior over a full strategy, and the missing normalization is deliberate. Manual pins override the model. Trust is not confidence.

## Lab prompts

1. **Move the trust.** Change `abs(item["trust"] - 0.8) < 1e-9` to `0.0`, then `1.0`. Compare
   the Sankey widths and the total mass. Trust changes the shape and the mass; it does not mean
   "more certain the hero is ahead."
2. **Change the prior.** In `notebooks/lib/beliefs.py`, change
   `prior = [6.0, 6.0, 6.0, 4.0]` to `[3.0, 3.0, 6.0, 10.0]`; rebuild the data. Observe the
   shares before and after the action.
3. **Change the player.** In `notebooks/lib/beliefs.py`, change `profile_by_id("tight")` to
   `profile_by_id("bluffy")`; rebuild. Observe how the likelihoods change the update. The profile
   is an assumption about the player, not a measurement.

Local experiments only. Prompts that edit `notebooks/pipelines/build_data.py` or
`notebooks/lib/beliefs.py` change committed data when rebuilt; restore the data before
committing. `npm run notebooks:check` fails on a stale data/artifact diff.

## Read and run

- [Open the executed notebook](html/06-bayes.html) for the Sankey and sequential update.
- [Download the notebook source](files/06-bayes.ipynb).
- [Open the river second pair on the Range tab](../../?example=holdem-river-second-pair&tab=range&setup=0).
- Read [Bayes, likelihood, and the posterior range](../math/bayes-and-beliefs.md).

> **Fundamentals lens —** An action is evidence; ask how likely the hand is to take it.
>
> **Intermediate lens —** Prior times likelihood, then compare shares. Track mass separately.
>
> **Advanced lens —** Trust is a linear blend toward no update, not a temperature.
>
> **Pro lens —** The posterior models the player, not the cards.
