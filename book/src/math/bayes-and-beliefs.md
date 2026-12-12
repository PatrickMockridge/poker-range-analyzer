# Bayes, likelihood, and the posterior range

The opponent bets the river. Before the bet you thought their range was wide. After the bet you
think it is narrower and stronger. How much narrower? By what rule?

The rule is Bayes' theorem. This chapter derives it, applies it to a range, and then shows the
exact operator the analyzer uses. The operator is a smoothed, unnormalized form of Bayes. The
differences are deliberate, and understanding them is the difference between using the app and
misreading it.

## Conditional probability

Write `P(H)` for the prior probability of a hypothesis `H`, and `P(A | H)` for the probability
of observing evidence `A` if `H` is true. The probability of both is:

```
P(H and A) = P(A | H) × P(H)
```

The conditional probability of `H` given `A` is:

```
P(H | A) = P(H and A) / P(A)
```

The denominator is the total probability of the evidence:

```
P(A) = Σ_h P(A | h) × P(h)
```

Substitute and you have Bayes' theorem:

```
P(H | A) = P(A | H) P(H) / Σ_h P(A | h) P(h)
```

The three pieces have names:

- **prior** `P(H)`: what you believed before the action;
- **likelihood** `P(A | H)`: how likely the action is for that hand;
- **posterior** `P(H | A)`: what you believe after the action.

The denominator is the **evidence**: the average likelihood across the prior. It normalizes the
posterior back to a probability distribution.

## The range version

A poker range is a set of combinations with weights. The weighted form is:

```
w'(h) = w(h) × L(h)
p'(h) = w(h) L(h) / Z
Z = Σ_h w(h) L(h)
```

`w'(h)` is the unnormalized posterior weight. `p'(h)` is the normalized posterior share. The
normalization constant `Z` is the evidence. Every hand is multiplied by its likelihood, and the
whole set is divided by the total.

## The analyzer's operator

The app does not use `w × L`. It uses:

```
w'_t(h) = w(h) × (1 − t + t × L(h))
        = w(h) × L_t(h)
L_t(h) = (1 − t) + t × L(h)
```

where `t` is the trust slider, from 0 to 1. This is Bayes with a **smoothed likelihood**
`L_t`, followed by **no normalization**.

At `t = 0`, `L_t = 1`, and the prior is unchanged. At `t = 1`, `L_t = L`, and the weights are
unnormalized Bayes. In between, the likelihood is pulled toward 1, which pulls the posterior
toward the prior. Trust is the dial that says "how much of this action do I want to believe?"

### Departure one: no normalization

The app deliberately keeps the absolute scale. An action that is unlikely for most hands
shrinks the total mass; an action that is likely for many hands preserves it. The displayed
"equivalent combos" is `Σ w / 100`, and it can fall after an action even when no class is
removed.

This looks like a violation of Bayes, but it is not a decision error. Everything downstream
that uses the range is scale-invariant:

- **Sampling** draws a combination with probability `w(h) / Σw`; the constant cancels.
- **Composition** is `Σ_{h in bucket} w(h) / Σw`; the constant cancels.
- **Equity** is an average over sampled combinations; the constant cancels.
- **Class shares** are normalized the same way.

The shape of the posterior is identical to the normalized Bayes posterior. What differs is the
interpretation of the total mass: the app reports how much evidence the action carried, not a
probability that sums to one. A range that shrinks a lot is a range that the action made
unlikely. That is information, not an error.

### Departure two: trust is not temperature

A common way to soften a likelihood is a power law:

```
p_β(h) ∝ w(h) × L(h)^β
```

That is a **temperature**. The app's trust is a linear blend:

```
w'_t(h) = w(h) × ((1 − t) + t L(h))
```

The two are not the same. The app's multiplier `L_t` lies between `1 − t` and `1`, so it never
raises a hand above its prior. A temperature with `β > 1` can sharpen the posterior and push
low-likelihood hands down faster than a linear blend. The app's slider is a convex combination
toward "no update," not a power transformation. Call it trust, not temperature, and do not
expect the same curves.

<figure class="screenshot">
  <img src="../images/notebooks/bayes-sankey.png" alt="Sankey diagram of prior hand weights flowing to posterior weights, with the total mass shrinking" />
  <figcaption>Prior to posterior at trust 0.8 for the toy river hands. Widths are unnormalized mass: prior times the trust-smoothed likelihood. The total shrinks from 22 effective combinations to 6.724 on purpose. Notebook model; not an analyzer run.</figcaption>
</figure>

Ribbon width is unnormalized mass; the shares that downstream sampling uses are normalized within
each step. Notebook 06 moves the trust and changes the prior and profile. [Notebook lab:
06](../notebooks/06-bayes.md#lab-prompts).

## Where the likelihood comes from

The profile supplies `L(h)`. For a bet, the model multiplies two pieces:

```
L(h) = effectiveBetFrequency(profile, bucket(h)) × betSizeMix[bucket(h)][size]
```

The size mix is the profile's distribution over tiny, small, medium, large, overbet, and
all-in sizes. A specific size is evidence, not just an amount.

Two hand features adjust the bet frequency before the size mix:

```
Air:   f_eff = f_base × (0.5 + blockerScore)
Draw:  f_eff = f_base × (0.5 + drawQuality)
```

A hand that blocks more of the opponent's range is a more likely bluff; a stronger draw is a
more likely semi-bluff. For a check, the likelihood is `1 − betFrequency`. For a facing
decision, the likelihood is the profile's normalized fold, call, or raise frequency for the
bucket.

The likelihoods are a behavioral model, not a fit to a population and not an equilibrium. They
are assumptions with numbers attached.

## A hand-worked posterior

Use a toy prior on the river board <span class="card black">K♠</span>
<span class="card red">T♦</span> <span class="card black">7♣</span>
<span class="card red">3♥</span> <span class="card black">2♠</span>:

| Hand | Bucket | Prior combos |
| ---- | ------ | -----------: |
| AA   | Value  |            6 |
| KK   | Value  |            6 |
| QQ   | Medium |            6 |
| 98s  | Air    |            4 |

The opponent bets 120 into a pot of 240. That is a half-pot bet, which falls in the profile's
small-size bucket. Use the tight profile's bet frequencies (value 80%, medium 35%, air 5%) and
the size mix for a small bet (value 0.20, medium 0.45, air 0.20). Assume a blocker score of 0.5
for the air hand, so its effective frequency is `0.05 × (0.5 + 0.5) = 0.05`:

```
L(value)  = 0.80 × 0.20 = 0.1600
L(medium) = 0.35 × 0.45 = 0.1575
L(air)    = 0.05 × 0.20 = 0.0100
```

At trust 0, the weights are the prior: 6, 6, 6, 4. Total 22 effective combos; shares 27.3%,
27.3%, 27.3%, 18.2%.

At trust 0.8, the multiplier is `0.2 + 0.8L`:

```
AA:   6 × 0.328  = 1.968
KK:   6 × 0.328  = 1.968
QQ:   6 × 0.326  = 1.956
98s:  4 × 0.208  = 0.832
total              = 6.724
```

Shares: 29.3%, 29.3%, 29.1%, 12.4%. The value hands gained share, the air lost share, and the
total mass fell from 22 to 6.7 effective combos.

At trust 1, the weights are `w × L`:

```
AA:   6 × 0.1600 = 0.960
KK:   6 × 0.1600 = 0.960
QQ:   6 × 0.1575 = 0.945
98s:  4 × 0.0100 = 0.040
total             = 2.905
```

Shares: 33.0%, 33.0%, 32.5%, 1.4%. The normalized shares are exactly what textbook Bayes would
give. The total is 2.905 instead of 1 because the app does not divide by the evidence. The air
hand is almost gone; the value hands dominate.

The table shows both effects at once. Trust changes the **shape**; the action changes the
**mass**. A low-probability action shrinks the range even when its shape is stable.

## Why trust is not monotone

It is tempting to think "more trust means I believe the opponent has a stronger hand." That is
not what the slider does. At trust 100, the action model applies fully, and the posterior can
become more value-heavy; at trust 0, the action is ignored. But the direction of the decision
also depends on the price and on which hands the action removes. The river sensitivity table
shows the effect: the call EV at trust 0 is −43.5, at 50 is −26.5, at 80 is −9.3, and at 100 is
−44.3. The path is not monotone. More trust is not the same as more certainty that the hero is
ahead.

The correct reading: trust is a sensitivity dial. Move it, watch the posterior and the
decision, and ask which assumption the answer depends on. The value is in the comparison, not
in a single "right" setting.

## In the analyzer

Open the river hand on the Range tab:

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="range" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=range&amp;setup=0">Open the river hand on the Range tab ↗</a>

The grid shows the prior and posterior classes. The combo count shows the mass. Then open the
Profile tab:

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="policy" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=policy&amp;setup=0">Open the river hand on the Profile tab ↗</a>

Move the trust slider from 80% to 30%, then 0%, then 100%. The posterior changes at each step.
At 0 the action has no effect; at 100 the profile applies fully; the middle values are blends.

Then open the ace-blocker drill:

<a class="open-in-analyzer" data-example="drill-holdem-river-ace-blocker" data-tab="range" data-setup="0" href="../../?example=drill-holdem-river-ace-blocker&amp;tab=range&amp;setup=0">Open the ace-blocker drill on the Range tab ↗</a>

The <span class="card black">A♠</span> removes the opponent's nut-flush combinations before the
action is conditioned. That is card removal. The blocker **score** is a different feature: when
the acting player's candidate hand shares cards with the other live players' ranges, the model
raises that hand's air bet frequency by `0.5 + blockerScore`. The drill shows the removal; the
score appears when the acting player still has a range rather than a fixed hand.

## What this does not tell you

- **The profile is not calibrated.** The likelihoods are behavioral assumptions, not measured
  frequencies for this player.
- **Actions are conditioned sequentially.** Each modelled action reweights the current belief;
  the app does not solve a joint posterior over a full strategy.
- **Normalization is omitted on purpose.** The posterior shape is the same as Bayes; the
  displayed mass is not a probability.
- **Manual pins override the model.** A pinned range or a chart replaces the update rather than
  multiplying it. The model's likelihood never sees it.
- **Carry actions do not update.** An early street recorded as Carry passes the prior through
  unchanged.

## Practice

1. A prior has three hands with weights 50, 30, and 20. Their likelihoods for the observed
   action are 0.2, 0.5, and 0.9. Compute the unnormalized weights and the normalized shares.
2. With trust 0.5 and `L = 0.4`, what multiplier does the app apply to a hand's weight?
3. Why does the missing normalization constant not change the composition percentages?

<details class="drill-reveal">
<summary>Answers</summary>

1. Unnormalized: 10, 15, 18; total 43. Shares: 23.3%, 34.9%, 41.9%.
2. `0.5 + 0.5 × 0.4 = 0.7`; the weight is multiplied by 0.7.
3. Composition divides each bucket's mass by the total mass, so any common factor cancels.

</details>

> **Fundamentals lens —** An action is evidence. Ask how likely the hand is to take the action,
> not just how strong the hand is.
>
> **Intermediate lens —** Prior times likelihood, then compare the shares. The action changes
> both the shape and the mass.
>
> **Advanced lens —** Trust is a linear blend toward no update, not a temperature. Do not read
> more trust as more certainty.
>
> **Pro lens —** The posterior is a model of the player, not of the cards. When the player
> disagrees with the profile, pin the range.
