# Ranges as distributions

Two ranges can contain the same number of combinations and behave completely differently. One is
mostly strong hands; the other is mostly air. The combo count alone does not tell you which is
which. You need the distribution.

A range is a weighted distribution over exact combinations. This chapter defines the weights,
the shares, the composition, the percentile scale, and the two ideas the strategy chapters keep
using: **range advantage** and **nut advantage**.

## Mass, shares, and effective combos

A Hold'em range stores a weight from 0 to 100 for each of the 169 classes. At the combination
level, every legal combo in a class inherits the class weight. The total mass is:

```
M = Σ_h w(h)
```

The app reports **effective combos** as `M / 100`. A full range has weight 100 on every class:

```
M = 1,326 × 100 = 132,600
effective combos = 132,600 / 100 = 1,326
```

A single fixed hand has weight 100 on one combination, so `M = 100` and effective combos = 1.

The normalized share of a combination is:

```
s(h) = w(h) / M
```

The share of a class is the sum of its combinations' shares. The share of a bucket is the sum of
the shares of the hands in that bucket. Shares always sum to 1, even when the unnormalized mass
is not 1. This is the scale invariance from Chapter 4.

## Composition is computed, not sampled

**Composition** is the share of the range in each of the four buckets:

```
composition(value) = Σ_{h in value} w(h) / M
```

and similarly for medium, draw, and air. The app computes composition directly from the belief
weights. It is not a Monte Carlo estimate and it has no confidence interval. The equity is
sampled; the composition is arithmetic. Do not read a sampling interval into a composition bar.

**Coverage** is the same arithmetic applied to a hypothetical next card. For each unseen card,
the app adds it to the board, re-evaluates every weighted combo, and sums the mass that improves,
makes two pair or better, makes a pair, or completes a draw. The shares are exact for Hold'em;
Omaha and draw use a deterministic sample of the active range and say how many combos they used.
Coverage is a per-card projection, not a CDF and not an equity interval.

The bucket labels are the app's coarse summary:

| Bucket     | Postflop rule                                                            |
| ---------- | ------------------------------------------------------------------------ |
| **Value**  | Two pair or better; or a pair at or above the 80th percentile            |
| **Medium** | A pair below the 80th percentile                                         |
| **Draw**   | High card with a flush draw, open-ended draw, double gutshot, or gutshot |
| **Air**    | Everything else                                                          |

Preflop uses different thresholds: 85th percentile or better is value, 55th is medium, 25th is
draw, and the rest is air. The thresholds are model choices, not laws of poker. They exist so a
profile can assign a betting frequency to a hand without solving the hand.

## Percentile and the CDF

The app ranks every valid combination by its evaluator score on the current board. If a combo
has rank `r` among `N` valid combos (rank 0 is the best), its percentile is:

```
percentile = 1 − r / (N − 1)
```

A pair at the 80th percentile is stronger than 80% of the valid combinations on that board.
This is board-specific: the same hand can be value on one board and medium on another.

The percentile is a **cumulative distribution**. For a threshold `t`, the CDF `F(t)` is the
share of the range with score at or below `t`. The complement `1 − F(t)` is the share above the
threshold. Those two numbers are how the next section makes "range advantage" precise.

<figure class="screenshot">
  <img src="../images/notebooks/range-cdf.png" alt="Cumulative distribution curves for tight and loose ranges on the same river board" />
  <figcaption>Range CDFs on one complete board, with the top-tail mass annotated. Exact board enumeration; no sampling interval. The uncertainty is in the ranges and the board, not the count. Notebook model; not an analyzer run.</figcaption>
</figure>

The whole curve is range advantage; the vertical gap at the high threshold is nut advantage.
Notebook 05 draws the same comparison and its lab prompt changes the board and the CDF entry.
[Notebook lab: 05](../notebooks/05-range-advantage.md#lab-prompts).

## Range advantage and nut advantage

**Range advantage** is not "my range is stronger on average" in the loose sense. It is a
statement about the whole distribution. Range A has a range advantage over B if A's CDF is at or
below B's at every relevant threshold:

```
F_A(t) ≤ F_B(t) for all t
```

At every strength level, A has less mass at or below that level. Equivalently, A's mass is
shifted toward stronger hands. This is first-order stochastic dominance.

**Nut advantage** is about the top tail. Pick a high threshold `τ`. The range with more mass
above `τ` has the nut advantage:

```
nut advantage for A if 1 − F_A(τ) > 1 − F_B(τ)
```

A range can have a range advantage and not a nut advantage: it can be stronger on average while
the opponent holds more of the absolute top. That combination is why a board can favor one
player for small bets and the other for large ones.

The strategy chapters use these terms; the definitions here are the ones they mean. When a
chapter says "this board favors the caller's range," it is making a claim about the CDF, not
about one hand.

## The blocker score

The app computes a blocker score for a candidate hand `h = {a, b}` against the other live
players' beliefs:

```
cardMass[c] = Σ_{h' containing c} w(h')
comboMass(h) = w(h)
blockerScore(h) = (cardMass[a] + cardMass[b] − comboMass(h)) / M
```

The numerator counts the mass of opponent hands that contain `a` or `b`, with the hand itself
subtracted once so it is not double-counted. The score is the share of the opponent's range
that overlaps the candidate. It is a heuristic feature, not a conditional probability given
your exact hand:

- It is computed for the acting player's candidate combo against the **other** live players'
  current beliefs.
- Known dead cards have already been removed from those beliefs, so a card that is dead for
  everyone does not create overlap.
- The app computes a `vsValue` table as well, but conditioning uses `vsOpponent`; the book's
  older description of blockers as "blocking strong hands" was too narrow.

The score feeds the air bet frequency:

```
air bet frequency = base × (0.5 + blockerScore)
```

A candidate that overlaps the opponents' ranges is a more likely bluff under the profile. The
multiplier runs from 0.5 to 1.5, so a maximum blocker is three times as likely to be chosen as a
zero blocker, relative to the base frequency.

Draws get a parallel boost from draw quality:

```
draw bet frequency = base × (0.5 + drawQuality)
```

The app maps a flush draw or open-ended straight draw to 1.0, a double gutshot to 0.75, a
gutshot to 0.5, and no draw to 0. These are model parameters, not measured frequencies.

## A worked composition

Return to the toy posterior from Chapter 4. The prior was:

| Hand | Bucket | Combos |
| ---- | ------ | -----: |
| AA   | Value  |      6 |
| KK   | Value  |      6 |
| QQ   | Medium |      6 |
| 98s  | Air    |      4 |

The prior mass is 22 effective combos. Composition: value `12/22 = 54.5%`, medium `6/22 =
27.3%`, air `4/22 = 18.2%`.

At trust 0.8, the weights are 1.968, 1.968, 1.956, and 0.832. The mass is 6.724. Composition:
value `3.936/6.724 = 58.5%`, medium `1.956/6.724 = 29.1%`, air `0.832/6.724 = 12.4%`.

The action changed the composition by about four points toward value and six points away from
air, and it removed two-thirds of the mass. Both facts matter. A range that is 58.5% value is
not the same as a range that is 54.5% value, even though the difference is small; and a range
with 6.7 effective combos is much narrower than one with 22.

## In the analyzer

Open the river hand on the Composition tab:

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="composition" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=composition&amp;setup=0">Open the river hand on the Composition tab ↗</a>

The bars show the prior and posterior mix. The kept and dropped list shows which classes the
action removed. Compare the total mass before and after; the shape and the mass are separate
readings.

Then open the dry-king c-bet drill:

<a class="open-in-analyzer" data-example="drill-holdem-cbet-dry-king" data-tab="composition" data-setup="0" href="../../?example=drill-holdem-cbet-dry-king&amp;tab=composition&amp;setup=0">Open the dry-king c-bet drill on the Composition tab ↗</a>

The board is dry and king-high. The preflop raiser's range has more top-pair and overpair mass;
the caller's range has more medium pairs and draws. That is a range-advantage claim, and the
composition bars are the evidence. Change the board to a wet, connected board and watch the
buckets migrate.

For the blocker arithmetic, open the ace-blocker drill:

<a class="open-in-analyzer" data-example="drill-holdem-river-ace-blocker" data-tab="range" data-setup="0" href="../../?example=drill-holdem-river-ace-blocker&amp;tab=range&amp;setup=0">Open the ace-blocker drill on the Range tab ↗</a>

The <span class="card black">A♠</span> removes nut-flush combinations from the opponent's range
before the action is conditioned. That is card removal; the blocker score is the separate
overlap feature described above.

## What this does not tell you

- **Buckets are coarse.** A hand near a threshold can move buckets with a small board change.
  The bucket is a summary, not a hand-strength ranking.
- **Percentiles are board-specific.** A pair that is value on one board can be medium on
  another.
- **Composition is not equity.** A range that is 60% value can still have low equity against a
  stronger range.
- **The blocker score is a heuristic.** It measures overlap with the model's beliefs, not the
  probability the opponent holds a specific hand.
- **Range advantage is not a license to bet every hand.** It describes the distribution; the
  decision still depends on the price, the fold equity, and your specific hand.

## Practice

1. A full Hold'em range has weight 100 on every class. What are its mass and effective combos?
2. A range has 60 value combos, 25 medium, 10 draws, and 5 air, all at full weight. What is the
   composition?
3. A candidate hand shares cards with 30% of the opponent's range after subtraction. What is
   the air bet multiplier?

<details class="drill-reveal">
<summary>Answers</summary>

1. `M = 132,600`; effective combos `1,326`.
2. Value 60%, medium 25%, draw 10%, air 5%.
3. `0.5 + 0.30 = 0.80`; the base air bet frequency is multiplied by 0.8.

</details>

> **Fundamentals lens —** A range has a shape, not just a size. Read the composition before the
> combo count.
>
> **Intermediate lens —** Shares normalize; mass does not. Track both when an action arrives.
>
> **Advanced lens —** Range advantage is a CDF comparison; nut advantage is the top tail. They
> are different claims.
>
> **Pro lens —** The blocker score is the model's overlap heuristic. Use it to understand the
> profile, not as a proof about the opponent's hand.
