# Model risk and decision stability

The river call has an EV of −9.3 against a tight profile. Is the fold robust, or is it an
artifact of the assumption?

A confidence interval answers a narrow question: how much would the estimate move if the same
model were sampled again? It does not answer the question you actually care about: what if the
model is wrong? This chapter separates the kinds of error, defines a robust decision, and gives
a protocol for testing one.

## Three kinds of error

The total error in a decision is roughly the sum of three terms:

```
total error ≈ sampling noise + parameter error + structural error
```

**Sampling noise** is the Monte Carlo interval. It shrinks with more trials. **Parameter error**
is a wrong range, a wrong profile, or a wrong trust. It does not shrink with more trials; a
narrow interval around a wrong range is still wrong. **Structural error** is a missing branch of
the model: the re-raise that the one-street tree omits, the future street it ignores, the
size-dependent fold probability it does not model.

The confidence interval covers only the first term. The sensitivity table is the tool for the
second. The assumptions list is the tool for the third.

<figure class="screenshot">
  <img src="../images/notebooks/edge-variance-map.png" alt="Scatter of action edge against outcome standard deviation, colored by board family, with median quadrant lines" />
  <figcaption>Action edge versus outcome variance across 54 simulated river spots. The upper-right quadrant is high edge and high variance; point size is model sensitivity. Quadrant lines are medians of this grid, not universal thresholds. Notebook simulation; not an analyzer run.</figcaption>
</figure>

The horizontal axis is the best action's edge over checking; the vertical axis is the per-hand
outcome SD. A point can move quadrants when the profile changes, and that movement is parameter
error, not sampling noise. The point size is the spread of the best-action EV across the profile
assumptions.

> **Notebook lab.** [02 Where range edge lives](../notebooks/02-range-edge.md#lab-prompts) lets you
> filter the grid to one board, move the quadrant threshold, and change the bet sizes. The
> [Part I lab map](../where-youre-losing/notebook-lab.md) shows where this figure sits in the
> leak diagnosis.

## The decision region

Let `θ` be the assumptions: the profile, the trust, the range, the precision. For a candidate
set `A`, the model's choice is:

```
A*(θ) = argmax_a EV(a | θ)
```

A decision is **robust** over a plausible set of assumptions `Θ` if `A*(θ)` is the same for
every `θ` in `Θ`. It is **parameter-dependent** if the choice changes within `Θ`. It is
**structurally fragile** if the missing branch would change the choice even when the parameters
are right.

The river sensitivity table is a small `Θ`: four profiles and five trust levels. Read it as a
grid, not as a set of unrelated rows.

## Reading the river grid

The call EV by profile:

| Profile  | Call EV |
| -------- | ------: |
| balanced |   −23.3 |
| tight    |    −9.3 |
| lag      |   −32.2 |
| bluffy   |   −42.0 |

The call EV by trust:

| Trust | Call EV |
| ----- | ------: |
| 0%    |   −43.5 |
| 25%   |   −36.6 |
| 50%   |   −26.5 |
| 80%   |    −9.3 |
| 100%  |   −44.3 |

Every cell is negative. Against this hand, with this price and this range, the fold is robust to
the profile and trust assumptions in the grid. That is a stronger statement than "the tight
profile says fold." It says the sign does not depend on which of these four opponents you
assume.

The trust path is not monotone. The call is worst at trust 0 and trust 100, and least bad at
trust 80. The reason is that trust changes the posterior shape, and the shape changes which
hands remain in the betting range. More trust is not "more certainty that the hero is ahead." It
is "apply the action model more fully," and the action model can make the range more value-heavy.
The non-monotonicity is a warning against treating trust as a confidence dial.

The seed sweep is the sampling-noise version of the same exercise. The turn semi-bluff's best
aggressive EV across five seeds is 186.2, 188.9, 192.4, 191.7, and 191.9, with intervals around
±3.5 chips. The ranking does not flip. The decision is stable across seeds even though the
number moves.

## The structural directions

The model's omissions have directions. Knowing the direction is often enough to adjust the
decision without recomputing it.

- **No re-raises.** The opponent can only fold or call. Thin value bets and small raises are
  overestimated when a raise is likely, because the model never charges you for the re-raise.
- **Bucket-based fold probability.** The fold frequency depends on the hand's bucket, not the
  bet size. Large sizes underestimate fold equity; small sizes overestimate it.
- **One street.** Implied odds and future fold equity are missing. Draws with a large future
  payoff are undervalued; multi-street bluffs are not represented.
- **Independent beliefs.** Each opponent's range is conditioned separately. The model does not
  represent the opponent adjusting to your strategy, and it does not solve an equilibrium.

These are not bugs to hide. They are the model's scope. The book's job is to tell you which
direction the error points so you can correct it at the table.

## A protocol

Use the same sequence on every close decision:

1. **Base case.** Run the decision with the profile and trust you believe.
2. **Vary the profile.** Try a tighter and a looser opponent. Does the sign change?
3. **Vary trust.** Try 0, 50, 80, and 100. Is the path monotone? Does the choice flip?
4. **Vary precision.** If the interval is wider than the margin between the top two candidates,
   the ranking is inside the noise.
5. **Pin or narrow the range.** If you have a read, replace the model's posterior with a pinned
   range and rerun.
6. **Classify.** Robust, parameter-dependent, or structurally fragile.
7. **Act.** If robust, take the line. If parameter-dependent, choose the line that survives the
   assumptions you believe most. If structurally fragile, use the model as an input and plan the
   missing street yourself.

The classification is the output. A single EV number is an input to it.

## In the analyzer

Open the river hand on the EV tab. The sensitivity grid below is a generated **book** table, not
an analyzer panel; it is reproduced by changing the profile and trust in the Profile tab and
rerunning the EV job:

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="ev" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=ev&amp;setup=0">Open the river hand on the EV tab ↗</a>

The profile and trust tables are the grid. Change the profile and trust in the Profile tab and
rerun; the table should reproduce the same values. The app has no sweep control, so each cell is
a manual rerun. Then open the turn semi-bluff:

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="ev" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=ev&amp;setup=0">Open the turn semi-bluff on the EV tab ↗</a>

Here the decision is robust but the size ranking is not: Bet 93 is best under the base case, but
the differences among the smaller sizes are inside the interval. The seed sweep shows the same
stability across seeds. The lesson is to distinguish "the decision is robust" from "the exact
size is robust."

## What this does not tell you

- **Sensitivity is not a probability distribution over opponents.** The grid is a finite set of
  assumptions, not a prior over players.
- **The profiles are archetypes.** A real opponent may be between two of them, or may change
  during the hand.
- **The structural error is not measured.** The model can be robust on the grid and still wrong
  because of the branch it omits.
- **Decision stability is not correctness.** A stable wrong assumption produces a stable wrong
  answer. The grid tests the assumption's influence, not its truth.

## Practice

1. A call has EV −2 with a 95% interval of ±4. Is the call clearly negative? What would you do
   next?
2. The call EV is negative for all four profiles. What does that establish? What does it not
   establish?
3. The call EV is −9.3 at trust 80 and −44.3 at trust 100. Does more trust make the call more
   attractive? Explain.

<details class="drill-reveal">
<summary>Answers</summary>

1. No; the interval includes zero. Vary the profile and trust, and check whether the decision
   flips. The sign is inside the noise.
2. It establishes robustness to those four profiles for this hand and price. It does not
   establish that the range is right or that the omitted structural branches are harmless.
3. No. Trust changes the posterior shape; at 100 the action model applies fully and can make the
   range more value-heavy. More trust is not more certainty that the hero is ahead.

</details>

> **Fundamentals lens —** A confidence interval is not a robustness test. Change an assumption
> before you trust a close number.
>
> **Intermediate lens —** Read the sensitivity grid as a whole. The sign, not the decimal, is the
> first question.
>
> **Advanced lens —** Separate sampling, parameter, and structural error. They have different
> fixes.
>
> **Pro lens —** A robust decision on a wrong model is still wrong. Know which branch the app
> omits and plan it yourself.
