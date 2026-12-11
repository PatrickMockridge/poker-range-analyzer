# Omaha Hi-Lo strategy: scoop, quarter, counterfeit

Omaha Hi-Lo is a game of two markets. Every pot has a high half and, when a low qualifies, a
low half. The players who win consistently are the ones who understand when a hand is playing
for one half, when it is playing for both, and when it is playing for a quarter.

## Two-way hands

A **two-way hand** can win both the high and the low. Examples:

- A hand with a nut low and a straight or flush for high.
- A hand with a set and a low draw.
- A hand with a wheel and a flush draw.

Two-way hands are the premium hands of Omaha Hi-Lo because they can scoop. A hand that can only
win one half is worth less, even if it is the nuts in that half. The analyzer's Composition tab
shows the **two-way percentage** of a range. That number is a useful proxy for how much of the
range is playing for the whole pot.

## Counterfeiting

**Counterfeiting** happens when a card on the board makes your low hand worse without changing
your hole cards. Example: you hold A-2 and the board is 2-3-4. Your low is A-2-3-4 plus a
fifth card. If the turn is another 2, your low may still be A-2-3-4-? but the pair of twos
does not count; you need five distinct ranks. If the board pairs, your low can be reduced or
counterfeited.

Counterfeiting is one of the most expensive mistakes in Omaha Hi-Lo because it turns a
seemingly safe low into a losing or tied hand. The analyzer recomputes the low on every board
and shows the high/low split. The Omaha examples include a counterfeiting board to make the
effect visible.

## Quartering

Quartering is the risk that your low is tied with another player's low while a third player
wins high. In that case, you receive one quarter of the pot, not one half. If you invested
chips as if you had a lock, the result is a loss.

The analyzer reports a **quartered** frequency for each player. A hand that is quartered often
is not the same as a hand that wins the low outright. The difference is the whole point of the
Omaha equity table.

## Low-draw selection

Not all low draws are equal. The best low draws:

- use an ace and a deuce (the wheel is the best low);
- have five distinct ranks;
- are not easily counterfeited;
- have high potential (straights, flushes, two pair);
- have blockers to the opponent's low.

A bare A-2 with no high potential is a low-only hand. It can win half the pot when the low
comes, but it can be quartered and it cannot scoop. A hand like A-2-3-4 with a flush draw is
much stronger because it can win both halves.

The analyzer's sparse range editor lets you build ranges around these structures. The Omaha
presets are a starting point; the composition tab shows whether a range is low-heavy,
high-heavy, or two-way.

## Position and pot-limit

Position matters in Omaha Hi-Lo because:

- the button acts last on every betting round;
- the low can change on the turn and river;
- pot-limit bets grow quickly, so the price of a draw changes with the pot;
- a player with position can control the size of the pot and the commitment threshold.

Pot-limit math is central. A bet of the pot can commit a deep stack by the river. The analyzer's
EV tab compares sizes, but remember the one-street limitation: the future streets in Omaha are
often where the quartering and counterfeiting risks are realized.

## Board texture

- **Low boards** (three low cards) create low draws and two-way hands. The high half may be
  contested by straights, sets, and two pair.
- **High boards** (no low possible) reduce the game to a high-only contest. Low hands become
  worthless.
- **Paired boards** increase full houses and reduce low qualification.
- **Flush boards** increase the value of suited hands and nut-flush blockers.

The analyzer's Omaha features classify the constrained high hand, the low, the high/low draw
quality, and blockers. The Composition tab shows the high and low halves separately.

## A worked example

The quartering example uses the board
<span class="card black">2♣</span> <span class="card red">3♦</span>
<span class="card red">4♥</span> <span class="card black">8♠</span>
<span class="card black">K♣</span>. Player A holds
<span class="card black">A♠</span> <span class="card red">5♦</span>
<span class="card black">6♣</span> <span class="card black">7♣</span>; Player B holds
<span class="card black">A♣</span> <span class="card red">5♥</span>
<span class="card red">9♦</span> <span class="card red">T♦</span>; Player C holds
<span class="card red">K♦</span> <span class="card red">K♥</span>
<span class="card black">Q♠</span> <span class="card black">J♠</span>.

A and B tie the wheel low. A also makes a 6-high straight for high, beating C's trip kings.
A wins 75%, B wins 25%, C wins 0%. B is quartered. The equity table shows the high/low split
and the quartered frequency. The lesson is that the low half is not always half the value; it
depends on who else has it.

## Common Omaha Hi-Lo mistakes

- **Overvaluing a bare low.** A low with no high potential is a quartering target.
- **Ignoring counterfeit cards.** A paired board can turn a nut low into a loser.
- **Playing high-only hands on low boards.** If the low is live, a high-only hand is playing
  for half the pot.
- **Betting pot without a plan.** Pot-limit bets grow; a bet that commits you should be
  justified by both halves.
- **Assuming the board plays.** The 2+3 rule means you always need two hole cards.

## The math of the split

Count the low space before you price the bet. The raw five-card low space is 56 rank sets times
`4^5` suit assignments, 57,344 combinations before the board. On a given board, most of those
are impossible; the ones that remain are the low hands that can be dealt.

Quartering changes the effective share. If you tie the low with one player and lose the high,
your share is `1/2 × 0 + 1/2 × 1/2 = 1/4`, not 1/2. A two-way hand that wins high and ties low
gets `1/2 + 1/4 = 3/4`. That is why the high half is the premium: it is the difference between a
scoop and a quarter. In pot-limit, the commitment threshold should reflect the probability of
being quartered, not just the strength of the low. The derivation is in
[Side pots, split pots, and settlement](../math/side-pots-and-settlement.md).

> **Fundamentals lens —** Count your two hole cards and three board cards every time. Look for
> hands that can win both halves.
>
> **Intermediate lens —** Respect counterfeiting and quartering. A nut low is not always a
> half-pot winner.
>
> **Advanced lens —** Price the low draw with the high potential. The two-way hands are the
> premium.
>
> **Pro lens —** Pot-limit Omaha Hi-Lo is a commitment game. The best hand is the one that can
> scoop and survive the board.

## Drill this

- [Nut low draw facing a pot bet](../drills/omaha-drills.md)
- [Nut low on a paired board](../drills/omaha-drills.md)
- [Quartering risk on the river](../drills/omaha-drills.md)
