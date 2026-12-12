# Refresher: equity, pot odds, and expected value

This is the arithmetic refresher. Use it to check a formula, not to learn the subject. The
strategy chapters assume you can compute required equity and compare it with an estimate.

You cannot win every hand. You are trying to make decisions that win chips on average. That
sentence contains the whole arithmetic of poker: equity, price, and expected value.

## Equity

**Equity** is your share of the pot if the hand were played out to showdown with no further
betting. If two players are all-in and one has 70% equity, that player wins the pot 70% of the
time in the long run.

Equity is not the same as the probability of winning outright. It includes ties. If three
players each have 40%, 40%, and 20% equity, the pot is split in proportion to those shares
over many repetitions. In a single hand, one player gets the whole pot or a tie share.

Equity depends on:

- your hand,
- your opponent's hand or range,
- the board,
- the remaining cards.

When you do not know the opponent's exact hand, equity is computed against a **range**. The
analyzer samples a hand from each live player's posterior range, runs out the board, evaluates
the showdown, and repeats. The average share is the equity estimate.

## Outs

An **out** is a card that improves your hand to a likely winner. If you have four hearts after
the flop, there are nine hearts left in the deck, so you have nine outs to a flush. Name the
street and the denominator:

```
Flop to turn:  9 / 47 = 19.15%
Turn to river: 9 / 46 = 19.57%
Flop to river: 1 − (38/47)(37/46) = 34.97%
```

The familiar 19.6% is the turn-to-river number. With two cards to come, the exact chance is
34.97%, not 38.7%; adding the two one-card probabilities double-counts the times you hit both.
The full derivation is in
[Probability, price, and the odds of improving](../math/probability-and-price.md).

The familiar shortcuts:

- **Rule of 2:** outs × 2 ≈ percentage chance with one card to come.
- **Rule of 4:** outs × 4 ≈ percentage chance with two cards to come (less accurate with many
  outs).

These are approximations. They also overcount when some outs are not clean: a card that makes
your flush may make an opponent a full house, or your straight may lose to a higher straight.
The analyzer does not use the rule of 2 and 4; it evaluates the actual runouts. The shortcut
is for the table, not for the calculation.

## Pot odds

**Pot odds** compare the amount you must call with the size of the pot after you call.

If the pot is 100 and an opponent bets 50, the pot before your call is 150. You must call 50
to win 200 (the 150 already there plus your 50). Your pot odds are 50:200, or 1:4. As a
percentage, you need to win more than 50 / 200 = 25% of the time to break even.

The analyzer displays this as **required equity**:

```
required equity = call amount / (pot before call + call amount)
```

A call is profitable when your equity against the opponent's range is greater than the
required equity. It is not enough to ask "am I ahead?" You have to ask "am I ahead often
enough given the price?"

## Expected value

**Expected value (EV)** is the average number of chips a decision wins or loses.

For a simple call, there are two equivalent ways to write it:

```
EV(call) = equity × (pot after call) − call
EV(call) = equity × (pot before call) − (1 − equity) × call
```

The first says: when you win, you receive the whole pot including your call; subtract what you
paid. The second says: when you win, you profit by the pot that was already there; when you
lose, you lose your call. Both give the same answer.

Example: the pot before your call is 150, and you must call 50. The pot after your call is 200. At 25% equity:

```
EV = 0.25 × 200 − 50 = 0
```

At 30% equity:

```
EV = 0.30 × 200 − 50 = +10 chips
```

The break-even equity is exactly the required equity: 25%. Do not double-count the call by
using the pot after the call as the reward and also subtracting the call from the winning
branch.

The analyzer computes chip EV from the decision point. Its EV tab shows the net chips for
each candidate action, so you can compare fold, check, call, bet, and raise directly.

## Fold equity

A bet does not only win by showdown. It also wins when everyone folds. **Fold equity** is the
part of a bet's value that comes from folds.

For a bet of B into a pot P, with probability F that everyone folds, and equity E when called:

```
EV(bet) = F × P + (1 − F) × [E × (P + 2B) − B]
```

The first term is the pot you win immediately. The second is the showdown outcome when called;
the called branch assumes the opponent calls B and there are no future bets. The formula is a
one-street approximation, which is exactly what the analyzer models.

Fold equity is why a semi-bluff can be profitable with less than 50% equity. If the bet wins
often enough immediately, the times it is called and loses are paid for by the folds.

## Equity when called versus equity overall

There are two different questions:

- **What is my equity against the range that calls?** If you bet, the opponent folds their
  worst hands and calls with better ones. Your equity when called is lower than your equity
  against the entire range.
- **What is my equity against the entire range?** This is what you would have if no betting
  happened.

The analyzer's EV tab separates **fold equity**, **called EV**, and the overall EV. A bet can
be good even when called EV is negative, if the fold equity is large enough. It can also be
bad even when called EV is positive, if the bet folds out hands you beat and gets called by
hands that beat you. The comparison is what matters.

## Notebook lab: the EV tree

The formulas above are one identity with two branches. Notebook 04 derives them; notebook 07
varies the size.

<figure class="screenshot">
  <img src="../images/notebooks/bet-branch-bars.png" alt="Bar chart showing the fold-branch contribution, called-branch contribution, and total EV of a bet" />
  <figcaption>Fold-branch contribution, called-branch contribution, and total EV for one bet. The total is the identity, not a second estimate. Notebook model; not an analyzer run. See [04 Pot odds and EV trees](../notebooks/04-ev-trees.md) and [07 Fold equity and sizing](../notebooks/07-fold-equity.md).</figcaption>
</figure>

> **Notebook lab — which branch is doing the work?**
> In [04 Pot odds and EV trees](../notebooks/04-ev-trees.md#lab-prompts), change the spot id. In
> [07 Fold equity and sizing](../notebooks/07-fold-equity.md#lab-prompts), change the profile
> loop or the spot id.
>
> **Observe:** `EV(bet) = F P + (1 - F) C`. A size ranking can reverse when the called branch
> changes. Because the model holds `F` constant across sizes, a size result is pot math, not
> evidence that bigger bets fold more.
>
> **Reading order:** [the Part I notebook lab](../where-youre-losing/notebook-lab.md).

## Variance and confidence intervals

Equity and EV are long-run averages. A single hand is one sample. If you have 60% equity, you
still lose 40% of the time. Over 100 hands, the result can be far from 60%; over 100,000
hands, it will be close.

The analyzer reports a **95% confidence interval** for each Monte Carlo estimate. A result of
62.0% with a ±1.2 percentage-point interval means that, under the model, the true value is
plausibly between 60.8% and 63.2%. More trials shrink the interval. The confidence interval
does not tell you whether the model is right; it only tells you how much sampling noise is
left. The derivation, including the 1.96 and the sample-size arithmetic, is in
[Monte Carlo, variance, and confidence](../math/monte-carlo-and-uncertainty.md).

## Common arithmetic mistakes

- **Ignoring the pot before the call.** Use the actual pot, including the opponent's bet.
- **Counting your call as profit.** Your call is returned when you win; the net reward is the
  pot before your call.
- **Using your hand's equity against the calling range.** If the opponent folds their air,
  the hands that remain are not the same distribution.
- **Treating a 60% favorite as a sure thing.** It is a 60% favorite. You will lose often.
- **Adding fold equity to a call.** Folding and calling have no fold equity; only bets and
  raises do.
- **Forgetting future streets.** A one-street EV number ignores the turn and river. It is a
  snapshot, not a full plan.

> **Fundamentals lens —** Learn required equity and use it on every call. If the price is 25% and
> you think you win 30% of the time, call.
>
> **Intermediate lens —** Start separating equity against the whole range from equity against
> the calling range. The gap is the reason bets and raises exist.
>
> **Advanced lens —** Compare candidate EVs, not just your hand's equity. A lower-equity bet
> can be better than a higher-equity call if it wins the pot often enough.
>
> **Pro lens —** Know the model's boundaries: one street, no re-raises, no future betting.
> The number is a floor and a guide, not a complete strategy.
