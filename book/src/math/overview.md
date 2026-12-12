# The mathematics of a decision

You are on the button with second pair. The river is out, the pot is 360, and the big blind
bets 120. Do you call?

Everything you need is in the question, but none of it is in the cards alone. You need:

- the hands the opponent can hold, and how much each one weighs;
- the probability that each hand takes this action;
- the price the pot is offering;
- the payoffs of folding, calling, and raising;
- the rules that decide who wins which chips.

Those five objects are the five subjects of this part. They are not five separate topics. They
are one decision, written in five pieces.

## The decision tuple

Call the opponent's weighted range the **belief**. A belief is a set of exact combinations
with a weight on each one. Call the observed action the **evidence**. The **posterior** is the
belief after the evidence. Call the set of legal actions the **decision node**. Each action
leads to a **chance node** where the opponent folds or calls and the board runs out, and then
to a **terminal payoff**.

A poker decision is the pair:

```
(belief after the action line, payoff of each legal action)
```

The first coordinate tells you what you are up against. The second tells you what each choice
is worth. The book's two central identities are:

```
EV(action) = Σ_branches p(branch) × payoff(branch)
posterior(h) ∝ prior(h) × likelihood(h)
```

The first is expectation. The second is Bayes. The rest of this part derives them, checks where
the analyzer follows them exactly, and says where it deliberately simplifies.

## Notation

The same symbols appear in every chapter and on the app's screens.

| Symbol     | Meaning                               |
| ---------- | ------------------------------------- |
| `P`        | Pot before the bet or call            |
| `B`        | Bet or call size                      |
| `F`        | Probability that every opponent folds |
| `e`        | Showdown equity                       |
| `E_called` | Equity conditional on being called    |
| `w(h)`     | Prior weight of exact combination `h` |
| `L(h)`     | Likelihood `P(action \| h)`           |
| `t`        | Trust, from 0 to 1                    |
| `n`        | Monte Carlo trials                    |
| `SE`       | Standard error of an estimate         |
| `CI`       | Confidence interval                   |
| `M`        | Total belief mass, `Σ w(h)`           |

Two conventions prevent most confusion. First, `P` is the pot **before** the bet. The final pot
after a call is `P + 2B`. Second, `e` is a share of the pot, not a probability of winning
outright; ties are split, so `e` can be fractional.

## The five subjects

**Counting.** Poker's sample space is finite. A Hold'em hand is one of 1,326 two-card
combinations; an Omaha hand is one of 270,725 four-card combinations; a five-card draw hand is
one of 2,598,960. Every probability in the book is a ratio with one of those numbers, or a
smaller card-removed version of one, in the denominator.

**Probability and price.** An out is a card that improves you. The chance of hitting it is a
ratio of remaining cards. The price of a call is the fraction of the final pot you must put in.
Comparing the two is the first decision rule in poker, and it is exact.

**Expectation and trees.** Every action is a weighted average of its branches. A call has a
win branch and a lose branch. A bet has an all-fold branch and a called branch. The tree is the
bookkeeping that turns those branches into a number. The analyzer's tree is deliberately
shallow: one street, folds or calls, no re-raises.

**Bayes.** An action is evidence. A hand that would rarely take the action loses weight; a hand
that would often take it keeps weight. The analyzer implements a smoothed, unnormalized form
of Bayes. Chapter 4 derives the textbook update, then shows exactly what the app changes and
why the change does not alter the posterior's shape.

**Sampling and settlement.** The analyzer does not enumerate every runout. It samples, averages,
and reports an interval. The interval is sampling noise only. Settlement is the other half:
side pots, hi/lo halves, quartering, and odd chips decide how the sampled share becomes chips.

## The math map

Read this table as a menu. Each row is a question, a chapter that answers it, and the app
surface that computes it.

| Question                                  | Chapter                                            | App surface                                                   |
| ----------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| How many hands can the opponent have?     | [Counting](counting-the-sample-space.md)           | Range tab, `holdem-river-second-pair`                         |
| How much does a dead card remove?         | [Counting](counting-the-sample-space.md)           | Range tab, `drill-holdem-river-ace-blocker`                   |
| What is the chance I improve?             | [Probability](probability-and-price.md)            | Equity tab, `holdem-turn-semi-bluff`                          |
| What price am I getting?                  | [Probability](probability-and-price.md)            | EV tab, `holdem-river-second-pair`                            |
| What is a bet worth, including folds?     | [Expectation](expectation-and-decision-trees.md)   | EV tab, `holdem-turn-semi-bluff`                              |
| How often must a bluff fold the opponent? | [Expectation](expectation-and-decision-trees.md)   | EV tab, `drill-holdem-turn-combo-draw-price`                  |
| How should this action change my belief?  | [Bayes](bayes-and-beliefs.md)                      | Range/Profile tabs, `holdem-river-second-pair`                |
| What does the trust slider actually do?   | [Bayes](bayes-and-beliefs.md)                      | Profile tab, `holdem-river-second-pair`                       |
| What is the shape of this range?          | [Distributions](ranges-as-distributions.md)        | Composition tab, `holdem-river-second-pair`                   |
| How much can I trust a sampled number?    | [Monte Carlo](monte-carlo-and-uncertainty.md)      | Equity tab, precision and seed sweep                          |
| Who wins which chips?                     | [Settlement](side-pots-and-settlement.md)          | Pots/Equity, `holdem-sidepot-river-seven`, `omaha-quartering` |
| Is the decision robust to my assumptions? | [Model risk](model-risk-and-decision-stability.md) | EV tab, sensitivity table                                     |

## The analyzer is a calculator, not an oracle

The app computes the math exactly where the math is exact: combination counts, card removal,
required equity, pot layers. It samples where enumeration is too large: equity and one-street
EV. It simplifies where a full solution would be a different product: one street, no re-raises,
a profile instead of an equilibrium.

That division is the point. You are not reading numbers off a solver. You are making your
assumptions explicit, watching a machine compute their consequences, and then asking which
assumption the decision depends on.

The book keeps three promises:

1. **Every formula is derived or its parameters are named.** If the book uses a result, it shows
   where the result comes from. When a value is a model parameter — a blocker score, a
   draw-quality weight, a percentile threshold — the book labels it as a choice, not a
   derivation.
2. **Every engine number is labeled.** Numbers from the generated tables are quoted, with
   seed and trials. Numbers you can count on paper are labeled exact. Approximations are
   labeled approximate.
3. **Every simplification is named.** The one-street tree, the bucket-based fold probability,
   the unnormalized posterior, and the sampling interval all have limits, and the limits are
   part of the lesson.

## Two reading paths

**Math first (recommended).** Read this part, then the app manual, then the strategy chapters.
You will recognize each control as the instrument for a derivation you have already seen.

**App first.** Read the manual, then this part. You will have buttons in mind when the
notation arrives. The risk is that the app's vocabulary arrives before the reasons; the math
part is still the place where the reasons live.

Either way, keep the analyzer open in a second tab. Each chapter ends with a hand to load and
one thing to change. If you want to change the sample space itself, start with the
[Part I notebook lab map](../where-youre-losing/notebook-lab.md); the
[statistical notebook shelf](../notebooks/index.md) extends these derivations with runnable
Python, plots, and Sankey flows. Their numbers are labelled notebook simulations, not analyzer
runs.

> **Fundamentals lens —** A decision is a price and a belief. If you cannot state both, you are
> guessing.
>
> **Intermediate lens —** Every action is a weighted average of its branches. Write the
> branches before you argue about the answer.
>
> **Advanced lens —** Bayes tells you how to update; the decision tree tells you what the
> update is worth. Use them in that order.
>
> **Pro lens —** The model's simplifications are where your edge lives. Know which branch the
> app omits before you trust its number.
