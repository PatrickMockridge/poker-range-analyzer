# Overpairs and the bluffing problem

You raise aces from the button. The big blind calls. The flop is Q♦ 7♣ 3♠ and you bet. The
turn is the 2♥ and you bet again. The river is the K♠. The big blind checks, you bet, and they
check-raise all in. You have one pair. The pot is large. You fold, and they show a missed flush
draw. Or you call, and they show KQ.

The hand is not the problem. The problem is that you decided from the hand — "I have aces" or
"I am beat" — instead of from the range and the price.

## The leak

An overpair is a strong hand and a weak range claim at the same time. It beats almost every
hand that was behind on the flop. It loses to every hand that improved, every set, every
two pair, and every straight or flush that got there. When the betting gets large, the
opponent's range stops being "hands I beat" and becomes a claim about the hands that beat me
and the hands that are bluffing.

The leak has two shapes:

- **Folding too often.** You fold because the story is scary, without counting the bluffs and
  the price. A large bet does not prove a strong hand; it proves the opponent wants you to
  think so.
- **Calling too often.** You call because you have a strong hand, without asking whether the
  range that bets this size contains enough bluffs to justify the price. "I have aces" is not
  a range argument.

Both are the same error: treating hand strength as range strength.

## Why it happens

**You remember the bluffs and forget the value.** The bluff that got through is memorable. The
value hand that took the same line is not. Your mental sample is biased toward the times you
were bluffed, so you overcorrect toward calling — or, after a bad call, toward folding.

**You read the story instead of the combinations.** "They would not bet that big with a medium
hand" is a story. The useful question is: how many combinations of value and how many
combinations of bluff make this bet, and what does that mix imply at this price?

**You ignore the price.** A bluff-catcher does not need to win often to be a good call. If the
pot is 300 and the bet is 100, you need 25% equity. A range that is 70% value and 30% bluffs
still makes the call profitable. If the bet is 400 into 300, you need much more, and the same
range becomes a fold. The price is half the decision.

## The fix

1. **Name the range before the decision.** Say the value hands and the bluff hands out loud,
   in combinations. "Sets and two pair: nine combos. Missed flush draws with the ace of
   spades: six combos." The count does not have to be exact. It has to be a count.
2. **Compare the price with the equity.** Required equity is `call / (pot + call)`. Your equity
   is your share against the range, not against the hand you hope to see.
3. **Use blockers as evidence, not as a story.** Holding the ace of the flush suit reduces the
   opponent's nut-flush combinations and changes which bluffs are available. A blocker is a
   count, not a feeling.
4. **State the assumption.** The range you assign is a profile. A tight player and a bluffy
   player do not have the same bluff frequency. The decision should move when the profile
   moves; if it does not, you are not using the profile.

The practical standard: a one-pair hand in a large pot is a **bluff-catcher**. Play it as a
bluff-catcher. Ask what it beats, what it loses to, and what price you are getting. Do not ask
whether it is "strong."

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="ev" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=ev&amp;setup=0">Open the second-pair river decision on the EV tab ↗</a>

Run EV. Read the required-equity column against the candidate price. Then change the
opponent's profile from balanced to tight and run it again. If the best action flips, the
decision was profile-dependent; if it does not, the price is deciding.

The same logic applies preflop, where "I have aces" is a legitimate reason to get money in —
but even there, the question is what the opponent's four-bet range contains, not how the aces
look.

<a class="open-in-analyzer" data-example="holdem-aa-vs-kk" data-tab="range" data-setup="0" href="../../?example=holdem-aa-vs-kk&amp;tab=range&amp;setup=0">Open aces versus kings on the Range tab ↗</a>

## The arithmetic of the leak

A bluff-catcher is a price comparison. If the pot before the opponent's bet is `P` and the bet
is `B`, the required equity is `B / (P + 2B)`. Count the combinations that beat you and the
combinations that bluff; the ratio is the range's composition. A range that is 70% value and
30% bluffs is still a call at a 25% price, because 30% is greater than 25%. At a 40% price, the
same range is a fold. The range did not change; the price did.

The worked river hand makes the arithmetic concrete. The pot before the bet is 240, the bet is
120, so the required equity is `120/480 = 25%`. The generated equity is 23.6% ±0.83 and the
call EV is −9.3 ±4.0. The sensitivity grid is the same hand under four bluff frequencies:
balanced −23.3, tight −9.3, lag −32.2, bluffy −42.0. Every cell is negative, so the fold is
robust to the profile assumptions in the grid. That is a stronger statement than "the tight
profile says fold." See [Probability and price](../math/probability-and-price.md) and
[Bayes and beliefs](../math/bayes-and-beliefs.md).

## Notebook lab

The call tree above is the same identity notebook 04 draws. The figure shows every call threshold
at once, not a new estimate of this hand.

<figure class="screenshot">
  <img src="../images/notebooks/call-ev-curve.png" alt="Call EV lines for three bet sizes, crossing zero at their break-even equities" />
  <figcaption>Call EV is linear in equity; each bet crosses zero at its own break-even price. Notebook model; not an analyzer run. Full treatment in [04 Pot odds and EV trees](../notebooks/04-ev-trees.md).</figcaption>
</figure>

> **Notebook lab — price and posterior.**
> In [04 Pot odds and EV trees](../notebooks/04-ev-trees.md#lab-prompts), change the call table
> from `[50, 93, 140, 210]` to `[33, 75, 125]`. In
> [06 Bayesian range updating](../notebooks/06-bayes.md#lab-prompts), move the trust step from
> `0.8` to `0.0`, then `1.0`.
>
> **Observe:** the break-even equity `B/(P+2B)` rises with the bet. Trust changes the posterior's
> shape and the mass it retains; it does not turn a weak hand into a strong one. The model has no
> re-raise or future street, so treat both as arithmetic, not a verdict.
>
> **Reading order:** [the Part I notebook lab](notebook-lab.md).

## What to practice

- [Thin value with top pair on the river](../drills/holdem-drills.md) — the other side of the
  same decision: betting a marginal hand for value instead of calling with it.
- [Bluff-catching a two-card draw](../drills/draw-drills.md) — the draw format makes the
  price-versus-range question concrete.
- [Worked tough spots](../examples/worked-tough-spots.md) — a second-pair river decision with
  the engine's numbers attached.

For one week, every time you face a bet larger than half the pot with one pair, write down the
value combinations, the bluff combinations, and the required equity before you act. Do not
write down the result. Compare the three numbers after the session.

> **Fundamentals lens —** A pair is a hand, not a range. Name what it beats before you name
> what it loses to.
>
> **Intermediate lens —** The price and the range decide together. A bluff-catcher can be a
> profitable call and still lose most of the time.
>
> **Advanced lens —** Which assumption changes the decision: the opponent's bluff frequency,
> the blocker, or the price? Change one and see whether the decision survives.
>
> **Pro lens —** Against a player who over-bluffs, call more and bluff less. Against a player
> who under-bluffs, fold more and bluff more. The adjustment is about the player, not the hand.
