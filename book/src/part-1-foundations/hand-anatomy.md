# Refresher: a poker hand from deal to showdown

This is the rules refresher, not the front door. The rest of the book assumes you have table
time and know how a hand is dealt, ranked, and settled. Skip this chapter unless you want to
check a convention — or unless you are moving between Hold'em, Omaha Hi-Lo, and 5-card draw
and want the differences in one place.

## The deck

A standard poker deck has 52 cards: thirteen ranks in four suits.

| Ranks (high to low) | A   | K    | Q     | J    | T   | 9    | 8     | 7     | 6   | 5    | 4    | 3     | 2   |
| ------------------- | --- | ---- | ----- | ---- | --- | ---- | ----- | ----- | --- | ---- | ---- | ----- | --- |
| Name                | Ace | King | Queen | Jack | Ten | Nine | Eight | Seven | Six | Five | Four | Three | Two |

The suits are clubs (♣), diamonds (♦), hearts (♥), and spades (♠). Suits have no ranking in
poker. A flush in spades does not beat a flush in hearts; the ranks decide. Suits matter for
one reason only: **whether two cards share a suit**. That is why range notation distinguishes
`AKs` (suited) from `AKo` (offsuit).

Cards are usually written rank first, suit second: <span class="card black">A♠</span>,
<span class="card red">K♥</span>, <span class="card red">T♦</span>,
<span class="card black">7♣</span>. The analyzer accepts `T` or `10` for ten.

## The five-card hand rankings

A poker hand is five cards. The possible hands, from strongest to weakest:

1. **Royal flush** — A-K-Q-J-T, all one suit. It is the top straight flush, not a separate
   category in most rule sets.
2. **Straight flush** — five consecutive ranks, all one suit.
3. **Four of a kind** — four cards of one rank, plus a kicker.
4. **Full house** — three of one rank plus two of another.
5. **Flush** — five cards of one suit, not consecutive.
6. **Straight** — five consecutive ranks, mixed suits.
7. **Three of a kind** — three cards of one rank, plus two kickers.
8. **Two pair** — two pairs plus a kicker.
9. **One pair** — one pair plus three kickers.
10. **High card** — none of the above.

The ace is high in a normal straight (A-K-Q-J-T) and low in the wheel (A-2-3-4-5). The wheel
is a five-high straight; it is not a six-high straight and it does not beat a six-high
straight.

## Kickers, and why the fifth card matters

When two hands have the same category, compare the ranks in order of importance.

- Two pair: compare the higher pair, then the lower pair, then the kicker. `AA-77-K` beats
  `AA-77-Q`.
- One pair: compare the pair, then the three kickers in descending order. `KK-A-9-4` beats
  `KK-A-9-3`.
- Trips: compare the trips, then the two kickers.
- Flush: compare the five cards in descending order. `A♠ J♠ 9♠ 6♠ 2♠` beats
  `A♥ T♥ 9♥ 6♥ 2♥` because the second card is higher.
- Straight: compare the highest card. A wheel is five-high. A six-high straight beats it.
- Full house: compare the trips first, then the pair. `QQQ-22` beats `JJJ-AA` because the
  trips are higher. This surprises some new players: the pair in a full house is only a
  tiebreaker after the trips.

A **kicker** is a card that does not make the main part of the hand but still decides ties.
Kickers are the reason `AK` on an ace-high flop is much better than `A2`: both have a pair
of aces, but the king kicker wins many more showdowns.

## Best five out of seven (or more)

In Hold'em and Omaha you have more than five cards available at showdown. You choose the
**best five-card hand**. You do not have to use all your hole cards, and you are not penalized
for ignoring a card. If the board is <span class="card black">A♠</span>
<span class="card red">K♥</span> <span class="card black">Q♣</span>
<span class="card red">J♦</span> <span class="card black">T♠</span>, then any player holding
an ace has a Broadway straight; the second hole card is irrelevant unless it makes a better
hand. If the board itself is a royal flush, everyone still in the hand ties.

Omaha adds a crucial restriction: **you must use exactly two hole cards and exactly three
board cards**. That restriction is the subject of the Omaha chapter. In 5-card draw there is
no board at all; your five hole cards are your hand.

## Betting rounds and streets

A hand is dealt in stages, with betting between them.

- **Preflop** — before any community cards. In Hold'em and Omaha you have two or four hole
  cards. In 5-card draw this is the **predraw** round, with five hole cards.
- **Flop** — three community cards in Hold'em and Omaha. There is no flop in draw.
- **Turn** — one more community card. In draw, the corresponding stage is the **draw**: each
  player may replace cards.
- **River** — the final community card. In draw, the betting stage after the draw is called
  **postdraw**.

The analyzer uses the same street names. When you add a card or record an action, the action
line shows which street it belongs to.

Each betting round follows the same broad pattern:

1. One player opens the action by checking or betting.
2. Players in turn may fold, call, or raise.
3. The round ends when everyone still live has either matched the current bet or is all-in.
4. The next street is dealt, and the first player to act is determined by position.

Checking is only legal when there is no bet to call. Folding is always legal. Calling matches
the current bet. Raising increases it. In no-limit you may bet any amount up to your stack; in
pot-limit the maximum is bounded by the pot; in fixed-limit the bet size and number of raises
are fixed by the rules.

## All-ins and side pots

When a player runs out of chips, they are **all-in**. They keep their hand and can win the
portion of the pot they contributed to, but they cannot act on later streets.

If two players are all-in for different amounts, the pot is split into layers:

- The **main pot** contains the matched portion of every contribution, including the short
  stack. Everyone who put in that much is eligible.
- Each **side pot** contains the excess from the players who contributed more. Only players
  who covered that excess are eligible.
- Any chips that no one can match are returned to the bettor as an **uncalled return**.

Example: you have 1,000 chips, a short stack has 300, and a third player has 1,000. All three
get all-in. The main pot is 900 (300 from each). A side pot of 1,400 is contested by you and
the third player. If the short stack wins the main pot, they still cannot win the side pot,
even if their hand is the best overall. The Pots tab in the analyzer shows exactly this
breakdown.

## Showdown and ties

If more than one player is still live after the final betting round, the hands are compared.
The best hand wins the pot. If hands are equal, the pot is split. Odd chips are assigned by
the room's convention; the analyzer uses one documented convention (the high half gets odd
chips; remaining ties break clockwise from the button).

Ties are more common than many players expect, especially on board-heavy textures. A board of
four consecutive cards can make a straight for everyone. A paired board can counterfeit a
low pair. In Omaha Hi-Lo, ties in the low half are the source of **quartering**, which is one
of the most expensive mistakes in the game.

## What this chapter does not cover

It does not tell you which hands to play. That depends on position, stack depth, the players,
and the betting. It also does not tell you how often a hand wins. That is **equity**, and it
is the next piece of the foundation.

> **Notebook lab.** If you want to see the 1,326 combinations and 169 classes behind the
> rankings, start with [the Part I notebook lab](../where-youre-losing/notebook-lab.md). The
> notebooks do not model the rules; they count the space the rules act on.

> **Fundamentals lens —** Learn the rankings cold, including the wheel and the full-house
> tiebreaker. Count your best five every time until it is automatic.
>
> **Intermediate lens —** Start noticing how often your fifth card is a kicker that loses to
> a better kicker, and how often the board plays for everyone.
>
> **Advanced lens —** Think in terms of the _distribution_ of hands that can be made from a
> board, not just your own. A board that gives you a straight may give several opponents a
> flush draw or a higher straight.
>
> **Pro lens —** The rules are fixed; the edge is in anticipating how other players
> misvalue the same five cards. Most mistakes at showdown come from ignoring what the board
> does to everyone else's range.
