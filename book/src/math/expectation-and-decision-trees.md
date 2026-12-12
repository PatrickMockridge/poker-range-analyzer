# Expectation and the decision tree

The turn is out. You can check or bet 93. Which is worth more?

A bet is not one outcome. It is a tree. The opponent folds, or the opponent calls and the board
runs out. To compare actions you have to weight each branch by its probability and add the
payoffs. That is all expected value is. The tree is how you keep the branches straight.

## Expectation

A random variable takes values with probabilities. Its **expectation** is the probability-
weighted average:

```
EV = Σ_i p_i × u_i
```

If a decision is repeated many times, the average payoff converges to this number. One hand is
one sample; the expectation is the long-run value of the decision. That is the sense in which a
call can be "correct" and still lose.

The two identities in this chapter are the call tree and the bet tree.

## The call tree

You face a bet of `B` into a pot of `P`. The pot before your call is `P + B`; after your call it
is `P + 2B`. You win with probability `e` and lose with probability `1 − e`.

```
Call B
├── Win  e:      +(P + B)
└── Lose 1 − e:  −B
```

Weight the branches:

```
EV(call) = e(P + B) − (1 − e)B
         = e(P + 2B) − B
```

The two forms are the same. The first is "win the pot before the call, lose the call." The
second is "take your share of the final pot, subtract what you paid." Do not use the final pot
as the reward and also subtract the call from the winning branch; that double-counts.

Set the EV to zero:

```
e(P + 2B) = B
e* = B / (P + 2B)
```

This is the required equity from Chapter 2, now derived from the tree rather than asserted.

## The bet tree

You bet `B` into a pot of `P`. Every opponent folds with probability `F`. If at least one
calls, your equity against the calling range is `E_called`, and the final pot is `P + 2B`.

```
Bet B
├── All fold F:      +P
└── Called 1 − F
    ├── Win  E_called: +(P + B)
    └── Lose:          −B
```

The called branch has expected payoff:

```
C = E_called(P + 2B) − B
```

so the bet's value is:

```
EV(bet) = F × P + (1 − F) × C
```

The first term is the fold branch. The second is the called branch. A semi-bluff is profitable
when the two together are positive; a pure bluff is profitable when the first term is large
enough to pay for the second.

<figure class="screenshot">
  <img src="../images/notebooks/call-ev-curve.png" alt="Call EV lines for three bet sizes, crossing zero at their break-even equities" />
  <figcaption>Call EV is linear in equity; each bet crosses zero at its own break-even price. Notebook model at the recorded seed and trial count; not an analyzer run.</figcaption>
</figure>

Each line crosses zero at its own `B/(P+2B)`. The notebook's call table lets you move the bet and
watch every crossing; the bet list in the plot can be moved with it. [Notebook lab:
04](../notebooks/04-ev-trees.md#lab-prompts).

### Required fold equity

Set the bet EV to zero and solve for `F`:

```
F × P + (1 − F) × C = 0
F(P − C) = −C
```

If `C < 0`, the called branch loses money, and the bet needs folds:

```
F* = |C| / (P + |C|)
```

If `C ≥ 0`, the bet makes money when called, so `F* = 0`: it does not need folds to be
profitable, though folds still add value.

With `P = 100` and `C = −20`, the bet needs `20/120 = 16.7%` folds. With `P = 280` and
`C = 70.4`, the bet is already profitable when called, so it needs no folds; the actual fold
equity is a bonus.

### Multiway

With several opponents, the all-fold probability is the product of the individual fold
probabilities:

```
F = f_1 × f_2 × ... × f_k
```

This is exact only if the opponents' decisions are independent. The app samples each
responder's bucket separately, which implements the product under its model. The called branch
then averages over the cases where one or more opponents continue; the pot size varies with the
number of callers. The app reports the average called payoff `C`.

## Indifference

Two actions are **indifferent** when their EVs are equal. Indifference is how the thresholds in
poker are derived:

- Call versus fold: `e* = B/(P + 2B)`.
- Bet versus check: the `F*` above.
- Bluff versus give up: `F* = B/(P + B)` for a zero-equity hand.

The last one is the bluff frequency from Chapter 2. It is the same indifference calculation with
`C = −B`. MDF is the complement: the continue frequency that makes the opponent's zero-equity
bluff indifferent.

## The app's tree is deliberately shallow

The analyzer's EV model has one decision and one response:

```
Hero candidate → each live opponent folds or calls → showdown
```

It does not include:

- a raise by the opponent after your bet;
- a future street;
- a second barrel;
- stack-depth decisions beyond the current call;
- the opponent's adjustment to your strategy.

A full game tree would add decision nodes for every player, chance nodes for every card, and
information sets for every private hand. The number of nodes grows exponentially. The app
chooses a depth-limited tree because the alternative is a solver, which is a different product
with different assumptions.

The shallow tree is still useful. On the river there is no future street, so the missing
branches are mostly re-raises. On the turn it is a local approximation: the number is what the
current street is worth if the hand ended there. Chapter 8 turns that limitation into a
robustness protocol.

## Reconciling the table

The generated EV table reports the fold branch, the called branch, and the EV. The columns are
not independent; they obey the identity. The turn semi-bluff is the clean example:

```
P = 280, B = 93
displayed fold equity = 56.3%
called EV             = 70.4
EV                    = 188.9
```

Using the displayed fold equity:

```
0.563 × 280 + 0.437 × 70.4 = 157.6 + 30.8 = 188.4
```

The table says 188.9. The 0.5-chip gap is not a rounding error in the formula; it is the
difference between two related probabilities:

- the **Fold equity** column is the model's average expected all-fold probability;
- the **EV** is computed from the actual sampled fold decisions in the run.

Solve for the sampled all-fold frequency `q`:

```
q = (EV − C) / (P − C)
  = (188.9 − 70.4) / (280 − 70.4)
  = 118.5 / 209.6
  = 0.5652
```

So the run folded everyone out 56.52% of the time, while the model's average expected
probability was 56.3%. The gap is Monte Carlo noise. The identity is exact when you use the
sampled frequency.

The river call is a different kind of reconciliation. The equity table and the EV table are
separate runs:

```
equity table: 23.6% ± 0.83
call EV:      −9.3 ± 4.0
implied equity from the call EV: (120 − 9.3) / 480 = 23.06%
```

The two estimates agree within their intervals. Do not expect them to multiply out exactly;
expect them to agree within the noise. Chapter 7 explains why.

## In the analyzer

Open the turn semi-bluff on the EV tab:

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="ev" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=ev&amp;setup=0">Open the turn semi-bluff on the EV tab ↗</a>

Read the Check row, the Bet 93 row, and the called EV. Check the identity on paper. Then open
the river hand:

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="ev" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=ev&amp;setup=0">Open the river hand on the EV tab ↗</a>

The call is a showdown decision, not a fold-equity decision. That is why its Fold equity and
Called EV columns are empty. Only bets and raises have those branches.

## What this does not tell you

- **The tree is one street.** Implied odds, future fold equity, and multi-street plans are
  outside it.
- **The opponent may raise.** The model lets them fold or call. Thin value and small raises are
  therefore overestimated in spots where a raise is likely.
- **Fold probability is bucket-based, not size-based.** A tiny bet and an all-in use the same
  fold frequency for a given hand. The size changes the pot math, not the response probability.
- **The called branch is an average.** It is not a single hand or a single equity number; it is
  the average payoff over all called outcomes.

## Practice

1. `P = 100`, `B = 50`, and the called branch loses 20 chips. What fold frequency does the bet
   need?
2. `P = 280`, `C = 70.4`, and the displayed fold equity is 56.3%. Reconstruct the EV. Why is
   the table's EV slightly different?
3. A call has `e = 0.30`, `P = 200`, `B = 100`. Compute the EV both ways.

<details class="drill-reveal">
<summary>Answers</summary>

1. `F* = 20 / (100 + 20) = 16.7%`.
2. `0.563 × 280 + 0.437 × 70.4 = 188.4`. The table uses the sampled all-fold frequency
   (56.52%), not the expected fold probability, so it reports 188.9.
3. `0.30 × 400 − 100 = 20`; equivalently `0.30 × 300 − 0.70 × 100 = 20`.

</details>

> **Fundamentals lens —** Write the branches before you compare the actions. A bet is not one
> number.
>
> **Intermediate lens —** Separate the fold branch from the called branch. A high EV can come
> from either, and the source changes how robust it is.
>
> **Advanced lens —** Indifference gives the thresholds. Derive the fold frequency instead of
> guessing it.
>
> **Pro lens —** The app's tree omits the raise and the future street. Know which omitted branch
> would change your decision.
