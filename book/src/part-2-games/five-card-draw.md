# 5-card draw: predraw, draw, and postdraw

If you already play draw, skim to the sections on the public draw count and the postdraw
betting round. The structure is simple; the information is not.

Five-card draw is the oldest of the three games in this book and the one with the most
visible information. There is no board. Each player holds five cards, and the number of cards
they replace is public. That single number changes everything.

## The deal and the streets

Each player receives **five hole cards**, face down. There is no community board. The hand
runs in three stages:

1. **Predraw betting** — the first betting round, with five cards in each hand.
2. **Draw** — each live player may discard zero to five cards and receive replacements.
3. **Postdraw betting** — a second betting round after the draw.
4. **Showdown** — the best five-card hand wins.

The analyzer calls the streets `predraw`, `draw`, and `postdraw`. A hand is not finished
until the postdraw betting round closes.

## The draw round

The draw is the defining feature of the game. Each player records how many cards they want
to replace:

- **Stand pat** means drawing zero. The player keeps all five cards.
- **Draw 1** through **Draw 5** replace that many cards.

The draw count is public. The exact cards are not. Everyone sees that a player took three
cards; nobody sees which three or what came back.

For a known hand — your own, or an exposed opponent's — the analyzer lets you enter the exact
discards and replacements. Those cards become dead and cannot appear again. In the book's
draw examples, the exact draw is fixed so the arithmetic is reproducible. In real play you
usually know only the count, so the analyzer samples hidden replacements with the draw model.

Draw order is clockwise from the player to the left of the button. All-in players still draw;
only folded players skip the draw round. With a large table, fifty cards can be dealt from a
fifty-two-card deck, so a draw can exhaust the deck. The analyzer surfaces that condition
instead of silently failing, and the analyzer and simulator cap draw tables at five seats
because the engine does not reshuffle.

## What the draw count tells you

A player who stands pat is saying one of two things:

- "I have a made hand that is too good to break." (A straight, a flush, a full house, or
  sometimes a big pair.)
- "I have a draw that I am representing as a made hand." (A bluff or a semi-bluff.)

A player who draws three is usually keeping a pair and hoping to make trips or two pair. A
player who draws two is often keeping a three-card flush or straight draw with two other
cards. A player who draws one is often chasing a four-flush, an open-ended straight, or
improving two pair.

The count is not a perfect tell. Good players mix their draw counts and sometimes stand pat
with a draw. But at low and middle stakes, the count is one of the strongest public signals in
poker. The analyzer's draw model conditions the range on the observed count before sampling
the hidden replacements. That is why the postdraw range is narrower than the predraw range
even when the exact cards are unknown.

## Exact draws and hidden draws

There are two ways to model a draw in the analyzer:

- **Exact draw:** you enter the discarded cards and the replacements. This is used for your
  own hand and for any known opponent hand. The resulting hand is certain.
- **Hidden draw:** you enter only the count. The analyzer samples replacements from the
  remaining deck, keeping the canonical keep/discard strategy and the observed count. The
  postdraw range is a Monte Carlo sample, not an exact enumeration.

The distinction matters for the numbers. An exact draw gives a deterministic equity; a hidden
draw gives a distribution. The analyzer always shows the trials and confidence interval for
sampled beliefs.

## Betting structure

Five-card draw is traditionally played **fixed-limit**. The analyzer defaults to fixed-limit,
with the small bet on predraw and the big bet on postdraw, and a configurable raise cap
(default four total bets). It also supports no-limit and pot-limit if you want to experiment.

Fixed-limit changes the strategy. You cannot blow an opponent off a draw with a huge bet, so
pot odds and draw counts matter more. Position and the information from the draw count matter
more. The price of a call is usually fixed, which makes the equity calculation cleaner.

## A worked mini-example

You hold <span class="card black">A♠</span> <span class="card black">K♠</span>
<span class="card black">Q♠</span> <span class="card black">J♠</span>
<span class="card black">9♠</span>: an ace-high flush, and you stand pat.

Your opponent holds <span class="card red">A♥</span> <span class="card red">A♦</span>
<span class="card black">2♣</span> <span class="card red">3♦</span>
<span class="card red">4♥</span> and draws three, keeping the aces. They receive
<span class="card black">7♣</span> <span class="card red">8♦</span>
<span class="card red">T♥</span>, making a pair of aces.

After the draw, the opponent checks. You have the best hand. The question is how much to bet.
In fixed-limit the answer is usually "the fixed bet," but the deeper question is whether the
opponent will call with a pair of aces. The analyzer's EV tab compares checking, betting, and
(if legal) raising. The exact numbers depend on the profile and the posterior range.

Now imagine you hold <span class="card black">A♠</span>
<span class="card black">K♠</span> <span class="card black">Q♠</span>
<span class="card black">J♠</span> <span class="card black">2♣</span> and draw one to
<span class="card red">3♦</span>. You miss the flush. Your opponent stands pat. You have
A-high and a missed draw. The postdraw decision is a bluff or a check. The analyzer's EV tab
will show that a bluff is profitable only if the opponent folds often enough; against a
calling station, checking is better.

## Executive summary

<div class="callout">

**5-card draw at a glance**

- **Hole cards:** 5.
- **Board:** none.
- **Streets:** predraw betting, draw, postdraw betting, showdown.
- **Public information:** each player's draw count (0–5).
- **Default betting:** fixed-limit.
- **Split pot:** no.
- **Core skill:** reading draw counts, valuing pat hands, and deciding whether a missed draw
  is worth bluffing.
- **Analyzer strengths:** exact known draws, sampled hidden draws, postdraw equity and EV,
  draw-count conditioning.
- **Main model limit:** pre-draw equity/EV are not available; the tool needs the draw and the
  second betting round to model them.

</div>

## Common beginner traps

1. **Breaking a made hand to chase a draw.** Drawing to a flush is not free; you give up a
   made hand and a betting round of value.
2. **Ignoring the draw count.** A player who draws three is not representing a flush.
3. **Bluffing a calling station.** Against a player who calls almost anything, a missed draw
   has little fold equity. The analyzer's station profile shows this.
4. **Standing pat with a weak hand and calling a bet.** If you stand pat, you are representing
   strength; calling with a weak pat hand is often worse than folding.
5. **Forgetting deck exhaustion.** In a full-ring game, a draw can run out of cards. The
   analyzer surfaces it; do not assume a replacement is always available.

## Try it in the analyzer

Load the pat-flush example. Look at the postdraw equity: hero is 100% to win because both
hands are known. Then open the EV tab and compare the candidate bets. The opponent's fold
frequency comes from the selected profile, not from the exact hand. That is the model's
assumption. Change the profile to a calling station and watch the value of betting change.

## The replacement arithmetic

A five-card draw hand is one of `C(52,5) = 2,598,960` combinations. After the discard, the
replacement is a choice from the remaining 47 cards:

```
C(47,1) = 47
C(47,2) = 1,081
C(47,3) = 16,215
```

A one-card four-flush draw hits on `9/47 = 19.15%`. A three-flush hand that draws two and needs
both replacements to be hearts hits on `C(9,2)/C(47,2) = 36/1,081 = 3.33%`. An open-ended
straight draw with eight outs hits on `8/47 = 17.02%`; two pair drawing to a full house has four
outs, `4/47 = 8.51%`. These are card probabilities, not equity against the opponent's range. The
app samples the actual replacement and then evaluates the final hands. The derivation is in
[Probability, price, and the odds of improving](../math/probability-and-price.md).

> **Fundamentals lens —** Learn the draw counts and what they usually mean. Do not chase without
> the right price.
>
> **Intermediate lens —** Use position and the draw count together. Acting last after the draw
> is a large informational advantage.
>
> **Advanced lens —** Mix your draw counts and your pat-hand frequency so that the public
> count does not give away your hand.
>
> **Pro lens —** The postdraw betting round is where the information asymmetry pays. Strong
> players exploit predictable draw counts and predictable pat-hand ranges.
