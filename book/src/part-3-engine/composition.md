# Composition and bucket diagnostics

Width is not enough. Two ranges can contain the same number of combinations and behave
completely differently. One might be 60% value; the other might be 60% air. The analyzer's
**Composition** tab shows the mix.

## What the bars mean

For Hold'em, the Composition tab shows four buckets:

- **Value**
- **Medium**
- **Draw / semi-bluff**
- **Air / bluff**

Each bar compares the **before** range (outline) with the **after** range (fill). The before
range is the prior at the selected node; the after range is the posterior after the action.
The numerical mix is part of the model, not a hand-reading guess. It is computed from the
features of every combination weighted by the belief.

A range that goes from 40% value to 70% value after a bet is telling you something: the bet
removed a lot of the non-value hands. A range that goes from 40% value to 45% value after a
check is telling you something else: the check did not remove much value, so the range may be
capped but not empty.

## Kept and dropped

The Composition tab also shows **kept** and **dropped** classes. These are the classes whose
weight increased or decreased the most after the action. They answer a more precise question
than the bucket mix:

- Which specific hands did the action favor?
- Which specific hands did it eliminate?
- Is the action consistent with the story, or does it leave an unexpected hand in the range?

For example, a large turn bet on a wet board might drop weak pairs and keep strong draws and
nut hands. If the dropped list includes the opponent's most likely bluff candidates, the
posterior is more value-heavy than the raw frequency suggests.

## Omaha: high and low halves

Omaha Hi-Lo composition is split into two markets:

- **High half:** value, medium, draw, air.
- **Low half:** made low, low draw, no low.
- **Two-way hands:** the percentage of the range that has meaningful equity in both halves.

This is why a single Omaha equity number is not enough. A hand can have 50% high equity and 0%
low equity; another can have 25% high and 50% low. The total equity is a weighted share of the
whole pot, but the strategic meaning is different. The analyzer shows high and low separately
so you can see the two-way structure.

Composition is computed from the belief weights; it is not sampled. The equity is sampled, and
the trial count and confidence interval apply to the equity. The composition has no interval
because no random draws are involved. The derivation is in
[Ranges as distributions](../math/ranges-as-distributions.md).

## Draw: made, draw, air, and the draw-count distribution

For 5-card draw, composition shows:

- **Made hands** (value/medium), including the made category and pair/trips rank.
- **Draws**, including flush and straight-draw quality.
- **Air**.
- The **observed draw-count distribution**, which is public information.

The draw-count distribution is part of the composition because it is part of the belief. If
most of the opponent's range draws three, the range is likely pair-heavy. If most stands pat,
the range is more polarized between made hands and bluffs. The analyzer conditions on the
observed count before sampling the hidden replacements.

## What composition is not

Composition is not a hand-strength ranking. A range can be 70% "value" and still lose to a
better value range. The buckets are relative to the board and the model, not absolute.

Composition is also not a guarantee about the opponent's actual hand. It is a description of
the distribution under the current assumptions. If the assumptions are wrong, the composition
is wrong.

## Using composition to choose a line

Composition is most useful when you compare two actions:

- **Bet vs check:** Does the bet remove the hands you want to fold? Does it keep the hands that
  call you?
- **Small vs large:** Does the larger size remove more medium hands and leave a more polarized
  range?
- **Call vs raise:** Is the opponent's betting range value-heavy or bluff-heavy? Does your
  raise fold out the hands you beat and get called by the hands that beat you?

The EV tab gives a number. The Composition tab tells you why the number looks the way it does.
Use both.

## Warnings and assumptions

The Composition tab shows the profile label and the trust. It also surfaces warnings when a
manual range is empty, a draw is exhausted, or a posterior cannot be computed. Treat those
warnings as part of the result. A composition computed on an invalid posterior is not a
result.

> **Fundamentals lens —** Look at the bars before and after an action. Ask which bucket grew and
> which bucket shrank.
>
> **Intermediate lens —** Use kept/dropped classes to find the specific hands that drove the
> change.
>
> **Advanced lens —** Compare composition across candidate actions. The best action is often
> the one that leaves the opponent with the worst mix of hands, not the one that folds the
> most.
>
> **Pro lens —** Composition is a model diagnostic. If the mix does not match your read of the
> player, the profile or the range is wrong; fix the input before trusting the output.
