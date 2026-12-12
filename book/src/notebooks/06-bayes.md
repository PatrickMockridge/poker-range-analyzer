# Bayesian range updating

The opponent bets the river. Before the bet their range was wide; after it, narrower and stronger. How much narrower, and by what rule? This notebook derives Bayes, applies the app's trust blend, and draws the prior-to-posterior flow at bucket level.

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
