# Texas Hold'em: the conventions the analyzer enforces

This is not a Hold'em tutorial. It is the short list of conventions the analyzer enforces —
the deal, the betting order, the side-pot rules, and the traps that matter once ranges are in
play. If you already play Hold'em, skim it and move to the Omaha and draw chapters, where the
differences are larger.

Texas Hold'em is the game most people mean when they say "poker." It is simple to learn,
deep to play, and the default format in the analyzer.

## The deal

Each player receives **two hole cards**, face down. Then five community cards are dealt in
three stages:

1. **Flop** — three cards at once.
2. **Turn** — one card.
3. **River** — one card.

There is a betting round after the hole cards (preflop), after the flop, after the turn, and
after the river. At showdown, each player makes the best five-card hand from their two hole
cards and the five board cards. They may use both hole cards, one, or none.

The analyzer uses the standard 3/1/1 board deal.

## A hand, step by step

Suppose you are on the button with <span class="card black">A♠</span>
<span class="card black">K♠</span>. The blinds are 10/20, and everyone folds to you.

- **Preflop:** You raise to 60. Both blinds fold. You win the blinds.
- **A different preflop:** You raise to 60, the big blind calls. The flop is
  <span class="card black">Q♠</span> <span class="card red">J♦</span>
  <span class="card black">T♠</span>. You have a Broadway straight. The big blind checks;
  you bet 80; the big blind calls.
- **Turn:** <span class="card red">2♥</span>. The big blind checks. You bet 200. The big blind
  raises all-in for 700. You call. The river is
  <span class="card black">3♣</span>. Your straight holds; you win the pot.

The analyzer would show the preflop ranges, the flop range after the check and call, the turn
range after the check-raise, and the equity of your exact hand against the calling range. The
numbers are estimates; the action line is the input.

## Betting structures

The analyzer supports three structures for Hold'em hands:

- **No-limit (NL):** You may bet any amount up to your stack. This is the standard for most
  cash games and tournaments.
- **Pot-limit (PL):** The maximum raise is the current bet plus the pot plus the amount needed
  to call. The analyzer enforces the rule.
- **Fixed-limit (FL):** Bets and raises are fixed sizes; the analyzer uses the small bet on
  preflop and flop and the big bet on turn and river, with a configurable raise cap.

The structure changes the strategy. In no-limit, stack depth and implied odds dominate. In
fixed-limit, pot odds and multiway dynamics matter more because the bet sizes are constrained.

## Executive summary

<div class="callout">

**Texas Hold'em at a glance**

- **Hole cards:** 2.
- **Board:** 5 community cards, dealt 3/1/1.
- **Showdown:** best five of seven; any combination of hole and board.
- **Default betting:** no-limit; pot-limit and fixed-limit also supported.
- **Split pot:** no.
- **Core skill:** ranging opponents on boards where both players can have many hand types.
- **Analyzer strengths:** dense 13×13 Hold'em ranges, side-pot equity, fold equity, and
  candidate EV on one street.
- **Main model limit:** EV excludes future betting and re-raises.

</div>

## What changes from one board to the next

Hold'em strategy is board-driven. The same preflop range can be strong on one flop and weak on
another.

- **Dry boards** (e.g., <span class="card black">K♠</span>
  <span class="card red">7♦</span> <span class="card black">2♣</span>) produce fewer draws
  and more static hand values. Range advantage often belongs to the preflop raiser.
- **Wet boards** (e.g., <span class="card red">9♥</span>
  <span class="card red">8♥</span> <span class="card black">7♠</span>) produce many draws,
  straights, and two-pair combinations. The player with the stronger nutted range can apply
  pressure; the player with more medium hands must be careful.
- **Paired boards** (e.g., <span class="card black">A♠</span>
  <span class="card red">A♦</span> <span class="card black">6♣</span>) make trips and full
  houses possible but also make it harder for either player to have a strong hand. Bluffing
  and thin value both change.
- **High-card boards** (e.g., <span class="card black">A♠</span>
  <span class="card red">K♦</span> <span class="card black">Q♣</span>) favor the preflop
  raiser's range, which contains more strong broadway hands.

The analyzer's Composition tab shows the bucket mix on the actual board. The Equity tab shows
what happens when those ranges go to showdown. The EV tab shows what a bet or call is worth
under the one-street model.

## Common beginner traps

1. **Playing too many hands out of position.** QJ on the button is not the same as QJ under
   the gun.
2. **Calling because "I have top pair."** Top pair with a weak kicker is not the same as top
   pair with a strong kicker, and it is not the same on a wet board as on a dry one.
3. **Betting only strong hands and checking only weak ones.** Predictable players are easy to
   exploit. The analyzer's buckets and profiles exist to make the mixing visible.
4. **Ignoring the board's effect on the opponent's range.** A card that helps you may help
   the opponent more.
5. **Treating a one-street EV number as a full solution.** It is a snapshot. The turn and
   river still have to be played.

## Try it in the analyzer

Open the Hold'em preset charts, choose a button opening range, and give the big blind a
defending range. Deal a flop and record a check. Compare the Composition tab before and after
your continuation bet. Then run Equity and EV. The numbers will not tell you the "right"
answer, but they will show you which assumptions matter.

## The sample space

Hold'em has 1,326 two-card combinations, grouped into 169 classes: 13 pairs with 6 combinations
each, 78 suited classes with 4, and 78 offsuit classes with 12. The best hand is the best five
of seven cards, which is `C(7,5) = 21` five-card combinations to compare conceptually. The
engine's evaluator does this comparison directly.

The board runout is the expensive part. After two players' hole cards and a flop, 45 cards
remain, so an exact heads-up enumeration has `C(45,2) = 990` turn/river pairs. On the turn it is
44; on the river it is 1. That is why the analyzer samples most multi-street equity jobs. The
counting derivation is in
[Counting the sample space](../math/counting-the-sample-space.md); the sampling is in
[Monte Carlo, variance, and confidence](../math/monte-carlo-and-uncertainty.md).

> **Fundamentals lens —** Learn the 3/1/1 board and the best-five rule. Play fewer hands from
> early position and more from the button.
>
> **Intermediate lens —** Start classifying flops by texture and asking who has the range
> advantage.
>
> **Advanced lens —** Use composition to decide whether a bet is value, protection, or a
> semi-bluff.
>
> **Pro lens —** Hold'em is a multi-street game. Use the one-street analyzer to isolate the
> decision in front of you, then plan the next street before you act.
