# Equity, side pots, and hi/lo settlement

Equity is the bridge between ranges and chips. The analyzer samples a hand from each live
player's current range, runs out the board, evaluates the showdown, and repeats. The average
share is the equity estimate. The details of the settlement matter as much as the average.

## How the evaluators work

- **Hold'em:** best five of two hole cards plus five board cards.
- **Omaha Hi-Lo:** high and low are evaluated separately, each using exactly two hole cards
  and three board cards. The low must be A–5, 8-or-better, with five distinct ranks.
- **5-card draw:** best five of five hole cards; no board.

The evaluators produce a packed score that makes comparisons cheap. The Rust/WASM engine and
the TypeScript oracle are tested for parity; they produce the same scores for the same cards.

## Monte Carlo and exact heads-up

Most equity runs are Monte Carlo. The engine samples hands from each range, samples the
remaining board, and accumulates win/tie shares. The result includes the number of trials and
a 95% confidence interval.

Some heads-up jobs can be enumerated exactly. When the ranges and board allow it, the analyzer
runs the exact enumeration instead of sampling. Exact results have no sampling error. The UI
does not always distinguish exact from sampled runs; the trial count and the presence of a
confidence interval tell you which mode you are in.

## Shares, wins, and ties

For each player, the result includes:

- **Equity:** the average share of the pot.
- **Chips:** the expected chips won from the pot.
- **Win:** the frequency of winning the whole pot (or the player's full share).
- **Tie:** the frequency of a split pot.
- **±95%:** the confidence interval for the equity estimate.

Equity sums to approximately 1 across all live players. Chips sum to the total pot. Win and tie
are not the same as equity: a player can have 40% equity with a 30% win rate and a 10% tie
rate.

## Side pots

When players are all-in for different amounts, the analyzer settles each layer separately:

- The **main pot** is the matched portion of every contribution.
- Each **side pot** is the excess contributed by players who covered the shorter stacks.
- **Uncalled returns** are chips that no one can match.

A short stack's equity is computed only for the layers they are eligible for. A player who
covers everyone can win the side pots even if they lose the main pot. The Pots tab shows the
layers; the Equity tab shows the chips and by-layer shares.

The side-pot example in this book is designed to make the point concrete: the short stack wins
the main pot with a set, while the covering player wins the side pot with aces. The total-pot
equity shares (69% / 31% / 0%) are not the same as the pot-by-pot results. Always look at the
chips and the layers, not only the percentages.

## Hi/lo settlement

Omaha Hi-Lo splits each layer into a high half and a low half:

- If at least one player qualifies for low, each half is settled independently. Ties split the
  half.
- If no player qualifies, the high hand takes the whole layer.
- The analyzer reports **high equity**, **low equity**, **scoop** frequency, and **quartered**
  frequency.

Quartering is not a separate payout rule; it is the consequence of ties in one half. If two
players tie for low and one player wins high, the high winner gets 50% and each low winner gets
25%. The low winners are quartered.

Odd chips are assigned by a documented convention. The analyzer gives the odd chip to the high
half and breaks remaining ties clockwise from the button. Room rules vary; the analyzer's
convention is one valid choice, not a universal law.

## Confidence intervals

The 95% confidence interval is computed from the sample variance:

```
ci95 = 1.96 × sqrt(variance / trials)
```

More trials narrow the interval. The interval describes sampling noise, not model error. A
narrow interval around a wrong range is still wrong. The range, the profile, and the trust
assumption are the larger sources of uncertainty.

## Fixed hands and dead cards

If a player's hand is known, the analyzer fixes it and removes it from every other range. If a
folded player's hand is known, its cards are treated as dead. If the draw has exact discards
and replacements, those cards are removed from the deck.

These removals change the equity. A known ace in your hand reduces the opponent's combinations
of AA and AK; a known spade reduces flush combinations. The analyzer applies the removals
before sampling.

## Draw equity is postdraw-only

For 5-card draw, the analyzer computes equity after the draw. Pre-draw equity would require
simulating the draw and the second betting round, which the current version does not do. The
UI explains this instead of showing a misleading number. Use the postdraw equity after
recording the draw, and use EV for the postdraw betting decision.

## What equity does not tell you

Equity is a showdown number. It does not include:

- fold equity;
- future betting;
- the cost of getting to showdown;
- the value of information;
- the opponent's adjustment to your line.

That is why the equity tab is not the whole decision. It tells you how often you win if the
hand goes to showdown. The EV tab tells you what a specific action is worth when the opponent
can fold or call. The strategy chapters use both.

> **Fundamentals lens —** Equity is your share of the pot at showdown. Compare it with the
> required equity for a call.
>
> **Intermediate lens —** Look at chips and side-pot layers, not just the percentage. A short
> stack can win the main pot while losing the side pot.
>
> **Advanced lens —** In Omaha, separate high and low equity. A hand that is 50% overall can be
> 100% high and 0% low, or the reverse.
>
> **Pro lens —** Equity is an input, not a verdict. The decision depends on the price, the
> fold equity, and the assumptions behind the range.
