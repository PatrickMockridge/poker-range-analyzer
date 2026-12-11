# Omaha Hi-Lo: the 2+3 rule, the low, and quartering

If you come from Hold'em, this is the chapter that matters. Omaha Hi-Lo looks like Hold'em with
more cards; it is a different game. The extra hole cards create more possibilities, the 2+3
rule removes some obvious ones, and the low half changes the value of every hand.

Read the deal and the 2+3 rule carefully. The rest of the chapter explains the low, the
quartering risk, and the adjustments the analyzer makes for a split pot.

## The deal

Each player receives **four hole cards**. Five community cards are dealt 3/1/1, with betting
after the flop, turn, and river. At showdown there are two separate contests:

- the **high hand**, which is the best standard five-card poker hand;
- the **low hand**, which is the best A–5 low hand that qualifies at **8-or-better**.

Both contests use the same restriction: **exactly two of your four hole cards and exactly
three of the five board cards**. You cannot use one hole card, three hole cards, or four
board cards. That is the 2+3 rule.

The restriction is why Omaha hands are often weaker than they look. Four cards of one suit do
not make a flush; you need two of them plus three suited board cards. A board with four
straight cards does not automatically make a straight; you need two hole cards that complete
it.

## The high hand

The high hand is evaluated normally: best five-card hand, with the 2+3 restriction. A pair,
two pair, straight, flush, full house, quads, and straight flush all count.

The board cannot play itself. You must always use exactly two hole cards. If the board is
<span class="card black">A♠</span> <span class="card red">K♥</span>
<span class="card black">Q♣</span> <span class="card red">J♦</span>
<span class="card black">T♠</span>, a player holding 2-3 does not have a straight: any choice
of three board cards plus 2-3 gives a hand like A-K-Q-3-2 or K-Q-J-3-2, not five consecutive
ranks. A player holding 9-8 can make a straight by using Q-J-T from the board and 9-8 from
their hand: Q-J-T-9-8. The same board gives different players different hands, and some
players can have no straight at all. **The board alone is not a hand in Omaha.**

On a board where four board cards make a straight, a player needs two hole cards that combine
with exactly three board cards to make a better or equal hand. If they cannot, they may have
no straight at all.

## The low hand

The low hand uses the same 2+3 rule and the A–5 ranking:

- Aces are low.
- Straights and flushes do not count against you; the low is ranked by ranks only.
- The five cards must have **five distinct ranks**; pairs do not qualify.
- The highest card must be **8 or lower**. A hand with a nine or higher does not qualify.
- The best low is **A-2-3-4-5**, the wheel. It beats A-2-3-4-6, which beats A-2-3-5-6, and
  so on.

If no player has a qualifying low, the high hand takes the entire pot. If at least one player
qualifies, the pot is split into a high half and a low half.

## Scooping, splitting, and quartering

- **Scoop:** one player wins both the high and the low half. They take the whole pot.
- **Split:** one player wins high, another wins low. Each takes half.
- **Quartering:** two or more players tie for one half, while another player wins the other
  half. If two players tie for low and one wins high, each low winner gets **one quarter** of
  the pot, and the high winner gets one half. The player who thought they had a lock low but
  is tied loses half of what they expected.

Quartering is the defining risk of Omaha Hi-Lo. A hand that makes the nut low but cannot win
high is only worth a quarter of the pot when another player ties the low. That is often less
than the chips invested. The analyzer shows high equity, low equity, scoop frequency, and
quartered frequency so you can see the difference between a scoop and a quarter.

## A worked mini-example

Board: <span class="card black">2♣</span> <span class="card red">3♦</span>
<span class="card red">4♥</span> <span class="card black">8♠</span>
<span class="card black">K♣</span>.

- Player A: <span class="card black">A♠</span> <span class="card red">5♦</span>
  <span class="card black">6♣</span> <span class="card black">7♣</span>.
- Player B: <span class="card black">A♣</span> <span class="card red">5♥</span>
  <span class="card red">9♦</span> <span class="card red">T♦</span>.
- Player C: <span class="card red">K♦</span> <span class="card red">K♥</span>
  <span class="card black">Q♠</span> <span class="card black">J♠</span>.

A and B both make the wheel low with A-5 plus the 2-3-4. They tie the low. A also makes a
6-high straight (2-3-4-5-6) for high, which beats C's trip kings. So A wins half the pot for
high and one quarter for low: 75%. B wins one quarter for low: 25%. C wins nothing: 0%.

The analyzer's equity table shows exactly this: A 75%, B 25%, C 0%, with B "quartered" at
100%. That is why the Omaha examples in this book focus on high/low shares rather than a
single equity number.

## Betting structure

Omaha Hi-Lo is traditionally **pot-limit**. The analyzer defaults to pot-limit, but it also
supports no-limit and fixed-limit for experiments. Pot-limit matters because the maximum bet
grows with the pot; a large raise on the turn can commit a deep stack, and the low draw can
become a pot-odds decision.

## Executive summary

<div class="callout">

**Omaha Hi-Lo at a glance**

- **Hole cards:** 4.
- **Board:** 5 community cards, dealt 3/1/1.
- **Showdown:** best high hand plus best A–5 low hand, each using exactly 2 hole + 3 board.
- **Low qualification:** 8-or-better, five distinct ranks, ace low.
- **Default betting:** pot-limit.
- **Split pot:** high half and low half; no low means high scoops.
- **Core skill:** judging two-way value, avoiding counterfeit, and respecting quartering.
- **Analyzer strengths:** sparse Omaha ranges, high/low equity, scoop/quarter frequencies,
  side-pot layers.
- **Main model limit:** the same one-street EV and profile assumptions as Hold'em.

</div>

## Common beginner traps

1. **Playing four-card hands as if all four cards combine.** The 2+3 rule means a hand like
   A-K-Q-J is not a straight unless the board supplies three connecting cards.
2. **Loving a bare nut low.** A nut low with no high potential is a quartering target.
3. **Ignoring counterfeit cards.** A low can be counterfeited when the board pairs or brings
   a higher low card. The analyzer recomputes the low on every board.
4. **Overvaluing a high-only hand on a low board.** If the low half is live, a high-only hand
   is playing for half the pot.
5. **Betting pot blindly.** Pot-limit bets grow quickly; a bet that commits you should be
   justified by both halves, not just the one you are looking at.

## Try it in the analyzer

Load the Omaha quartering example and look at the Equity tab. Then open the Composition tab:
the high and low halves are shown separately, along with the two-way percentage. Change the
villain's profile or move the trust slider and watch the high/low shares move. The lesson is
not a fixed chart; it is that **the value of a low hand depends on who else has the low**.

## The sample space and the split

Omaha has `C(52,4) = 270,725` four-card hole combinations. Each player's hand is exactly two hole
cards plus three board cards, so there are `C(4,2) × C(5,3) = 6 × 10 = 60` five-card
combinations to evaluate on a complete board. On the turn the board factor is `C(4,3)=4`; on the
flop it is 1.

The low is a separate market. The raw five-card low space uses five distinct ranks from A
through 8: `C(8,5)=56` rank sets, each with `4^5 = 1,024` suit assignments, for 57,344
five-card combinations before the board constraint. The board then decides which of them are
available and who holds them.

Quartering follows from the split: if two players tie the low and one wins the high, the high
winner gets half and each low winner gets a quarter. A hand that is often quartered has an
effective share closer to 25% than 50%. Pot-limit raises use the current bet plus the pot before
the raise plus the amount to call; the exact cap is a rules constraint, not a strategy. The
derivations are in [Counting the sample space](../math/counting-the-sample-space.md) and
[Side pots, split pots, and settlement](../math/side-pots-and-settlement.md).

> **Fundamentals lens —** Count your two hole cards and three board cards every time. If you
> cannot name the two hole cards you are using, you do not have the hand you think you have.
>
> **Intermediate lens —** Look for two-way hands. A hand that can win both halves is worth far
> more than a hand that can only win one.
>
> **Advanced lens —** Price quartering explicitly. A nut low that is often tied is not the
> same as a nut low that is often alone.
>
> **Pro lens —** In deep pot-limit games, the threat of quartering and the possibility of
> scooping drive the entire betting plan. The board is a two-market auction, and you are
> bidding in both.
