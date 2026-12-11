# Probability, price, and the odds of improving

The turn is out. You have nine flush outs and one card to come. The opponent bets. What is the
chance you hit, and what price makes the call break even?

Those are two different questions, and the book has sometimes let them blur. This chapter keeps
them separate: first the probability of the card, then the price of the call, then the
comparison that decides it.

## One card

If you have seen five cards (two in your hand, three on the flop), forty-seven cards remain
unseen. Nine of them are hearts. The chance the turn is a heart is:

```
P(hit on the turn) = 9 / 47 = 0.1915 = 19.15%
```

After the turn, forty-six cards remain unseen. If you are still drawing to the same nine outs:

```
P(hit on the river) = 9 / 46 = 0.1957 = 19.57%
```

The difference is small, but the labels matter. The 19.6% figure you may have memorized is the
turn-to-river number. The flop-to-turn number is 19.15%. Always name the street and the
denominator.

## Two cards

With two cards to come, count the complement: the probability you miss both.

```
P(miss turn)  = 38 / 47
P(miss river) = 37 / 46
P(hit at least one) = 1 − (38/47)(37/46)
                    = 1 − 1,406 / 2,162
                    = 0.3497
                    ≈ 34.97%
```

Adding `9/47 + 9/46` gives 38.7%, which double-counts the times you hit both cards. The
complement method counts each outcome once.

The familiar **rule of 4** says `9 × 4 = 36%`. The exact answer is 34.97%, so the shortcut is
1.03 percentage points high with nine outs. The **rule of 2** says 18% for one card; the exact
answer is 19.15% on the flop and 19.57% on the turn. The rules are useful at the table and
wrong in the last digit. The analyzer evaluates the actual runouts, so its numbers do not need
the shortcut.

Two cautions. Some outs are **dirty**: a heart that pairs the board may make the opponent a
full house, and a card that completes your straight may complete a higher one. And **multiway
equity is not outs**: with three players, the probability you win is not the probability you
improve. Chapter 7 samples the actual showdown.

## The price of a call

Let `P` be the pot before the opponent's bet, and `B` the bet. The pot you are calling into is
`P + B`; after your call the final pot is `P + 2B`. If your equity is `e`:

```
EV(call) = e × (P + 2B) − B
```

The first term is your share of the final pot. The second is what you paid. Set the EV to zero
to find the break-even equity:

```
e × (P + 2B) = B
e* = B / (P + 2B)
```

Equivalently, `required equity = call / (pot before call + call)`. The **pot before call** is
`P + B`, which includes the opponent's bet. The two forms are the same arithmetic.

### Worked example: the river call

The river hand has a pot of 240 before the opponent's bet, and the opponent bets 120:

```
P = 240, B = 120
pot before your call = 360
final pot            = 480
required equity      = 120 / 480 = 25%
```

The generated equity table says the hero has 23.6% ±0.83. The call EV table says −9.3 ±4.0.
The two numbers come from separate Monte Carlo runs, so they do not decompose exactly; the
implied equity from the call EV is:

```
(120 − 9.3) / 480 = 23.06%
```

That is within the equity table's interval. The decision is close, and the next chapters show
how to decide whether "close" means call or fold.

### Worked example: the combo-draw drill

The combo-draw drill has a pot of 420 and a call of 140:

```
required equity = 140 / (420 + 140) = 25%
generated equity = 23.1% ± 1.06
call EV          = −8.1 ± 6.0
```

The call is about 1.4 standard errors below zero. That is not the same as "obviously bad." It
is a marginal decision whose sign depends on the range and the interval. Chapter 8 gives the
protocol for deciding when the model's noise and the model's assumptions disagree.

## Three frequencies that are not the same

The book has used three related fractions, and they answer different questions.

**Call price.** `B / (P + 2B)`. The equity you need to call a bet of `B` into a pot of `P`.

**Bluff break-even frequency.** `B / (P + B)`. The fold frequency a pure bluff needs. If the
opponent folds with probability `F`, a zero-equity bluff has:

```
EV(bluff) = F × P − (1 − F) × B
set 0:   F = B / (P + B)
```

With `P = 100` and `B = 50`, the bluff needs `50/150 = 33.3%` folds.

**Minimum defense frequency (MDF).** `P / (P + B)`. The share of your range you must continue
with so the opponent's zero-equity bluff cannot profit. It is `1 − F`:

```
MDF = 1 − B/(P + B) = P/(P + B)
```

With `P = 100` and `B = 50`, MDF is `100/150 = 66.7%`.

The call price and the bluff frequency are different numbers. A pot-size bet of 100 into 100
requires 33.3% equity to call and needs 50% folds to bluff profitably. Using the bluff number
when you are the caller overstates the price by a wide margin. The leak chapter's discussion
of bluff-catching uses the call price; the bluffing chapter uses the bluff frequency.

## Implied odds

The one-street model sets future winnings to zero. If hitting your draw wins an additional `W`
on later streets, the break-even equity becomes:

```
EV(call) = e × (P + 2B + W) − B
e* = B / (P + 2B + W)
```

A larger `W` lowers the required equity. That is why a draw can be worth calling even when the
immediate price is slightly against it. But `W` is an assumption, not a measurement. It depends
on the opponent paying you off, the board not scaring them, and your draw being live. The app
sets `W = 0` and reports the one-street number. Treat that number as a floor for a draw with
implied odds, not as the whole decision.

## In the analyzer

Open the turn semi-bluff on the Equity tab:

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="equity" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=equity&amp;setup=0">Open the turn semi-bluff on the Equity tab ↗</a>

The hero has the nut flush draw. The equity table shows 37.8% ±0.92 against the opponent's
range, which is more than the flush outs alone produce: the opponent's range includes air,
the hero can win with an ace, and ties are possible. Equity against a range is not outs against
a deck.

Then open the combo-draw drill on the EV tab:

<a class="open-in-analyzer" data-example="drill-holdem-turn-combo-draw-price" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-turn-combo-draw-price&amp;tab=ev&amp;setup=0">Open the combo-draw drill on the EV tab ↗</a>

Compare the call's EV with the fold's zero. Change the opponent's profile from Tight to Calling
Station. The price does not move; the range equity and the call EV do. A price is a property of
the pot. An equity is a property of the range.

## What this does not tell you

- **Outs are a simplification.** The app samples the actual runouts, including cards that help
  the opponent.
- **The one-street price ignores future betting.** Implied odds and future fold equity are
  outside the model.
- **Equity against a range is not equity against a hand.** The range includes hands you beat
  and hands that beat you; the average is not a promise about the hand you will see.
- **A close decision is not a coin flip.** A call can be mildly negative and still be the best
  of the legal actions if every alternative is worse.

## Practice

1. You have nine outs after the flop. What is the probability you hit by the river? What does
   the rule of 4 say, and by how much is it wrong?
2. The pot before the bet is 200, and the opponent bets 100. What is the call price? What is
   the bluff break-even frequency? What is MDF?
3. A call has 30% equity against a required 25%. What is the sign of the call EV? What if the
   equity is 22%?

<details class="drill-reveal">
<summary>Answers</summary>

1. `1 − (38/47)(37/46) = 34.97%`. The rule of 4 says 36%, about 1.03 points high.
2. Call price `100/400 = 25%`; bluff break-even `100/300 = 33.3%`; MDF `200/300 = 66.7%`.
3. At 30% the call is positive. At 22% it is negative by the same formula, before implied odds
   and future streets.

</details>

> **Fundamentals lens —** Name the street and the denominator. "Nine outs" is not a
> probability until you say which cards are unseen.
>
> **Intermediate lens —** Separate the price from the probability. The price is a fact about the
> pot; the equity is an estimate about the range.
>
> **Advanced lens —** Know which of the three frequencies you are using. Call price, bluff
> break-even, and MDF answer different questions.
>
> **Pro lens —** Implied odds are an assumption about future streets. Price the assumption
> explicitly before you let it justify a call.
