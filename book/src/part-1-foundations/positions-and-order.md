# Refresher: positions, blinds, and betting order

This is the position refresher. If you already know the button, the blinds, and the order of
action, skip it. It is here so the app's seat names and the book's position labels do not need
to be decoded twice.

Position is the most reliable advantage in poker. It is not about having better cards; it is
about acting with more information. The player who acts last on each street sees what everyone
else does first. That advantage is worth more than a small difference in hand strength.

## The button

The **button** is a marker that moves one seat clockwise after each hand. The player on the
button acts last after the flop, the turn, and the river. In a cash game, the button is the
best seat at the table because it gets to see the most actions before deciding.

The two players immediately to the left of the button post forced bets:

- The **small blind** posts a smaller forced bet.
- The **big blind** posts a larger forced bet, usually twice the small blind.

The blinds create a pot before anyone acts and give the first players a reason to defend. They
also create the first decision of the hand: the blinds have already put money in, but they
still have to act.

## Position names

The analyzer supports two to ten players. Position names change with the number of seats. In
a full ten-handed game the order clockwise from the button is:

| Seat       | Position | Usually called     |
| ---------- | -------- | ------------------ |
| Button     | BTN      | Button             |
| One left   | SB       | Small blind        |
| Two left   | BB       | Big blind          |
| Three left | UTG      | Under the gun      |
| Four left  | UTG1     | UTG+1              |
| Five left  | UTG2     | UTG+2              |
| Six left   | MP       | Middle position    |
| Seven left | MP1      | Middle position +1 |
| Eight left | HJ       | Hijack             |
| Nine left  | CO       | Cutoff             |

With fewer players, the same clockwise order is compressed. The analyzer shows the computed
position on each seat, so you do not have to guess. The important strategic fact is not the
label; it is how many players are left to act behind you.

## Preflop order

Before the flop, action starts with the player to the left of the big blind. That player is
**under the gun** (UTG). Action proceeds clockwise: the button acts just before the blinds,
then the small blind, then the big blind closes the action. The button is not last preflop;
it is the last seat before the blinds.

Why does the button act last after the flop but not preflop? Preflop order is fixed by the
blinds: the player to the left of the big blind starts, and the button sits immediately before
the small blind. Postflop order starts with the first live player to the left of the button,
so the button acts last on every postflop street.

## Heads-up exception

With exactly two players, the button posts the small blind and acts first preflop. The other
player posts the big blind and closes the preflop action. After the flop, the big blind acts
first and the button acts last. This is the only common situation where the button acts first
preflop.

The analyzer implements this rule. If you set two seats and put the button on seat 0, seat 0
is the small blind, acts first preflop, and acts last postflop.

## Postflop order

After the flop, the first player to act is the first live player to the left of the button.
Action proceeds clockwise. If that player folded, the next live player acts. All-in players
are skipped because they have no chips left to bet.

The order is the same on the turn and river. The button acts last every time unless the
button has folded; then the last live player before the button acts last.

## Why position changes ranges

Imagine the same hand, <span class="card black">Q♠</span>
<span class="card red">J♥</span>, in two seats.

- Under the gun in a ten-handed game, seven or eight players can still wake up with a strong
  hand. Opening QJ is speculative. If you are called, you will often be out of position.
- On the button, only the blinds are left to act. You can open a much wider range, and you
  will act last after the flop. QJ becomes a comfortable open.

The cards did not change. The number of players behind you, the likelihood of being called,
and the information you will have later all changed. A range is always a **positional**
range.

The analyzer's preset charts reflect this. The button opening range is much wider than the
UTG opening range. The blind-defense charts are wider than the opening charts because the
blinds are already invested and close the action.

## Stack depth

Position interacts with stack depth. With shallow stacks, the value of seeing more streets
falls; with deep stacks, position and implied odds matter more. A hand that can flop a
disguised monster is worth more when there is more money behind.

The analyzer uses chip stacks, not tournament equity. It models cash-game chip EV. It does not
model ICM, payouts, or bubble pressure. When those matter, the ranges and EV numbers are only
a starting point.

## Blinds, antes, and the pot

The analyzer supports a small blind, a big blind, and an optional ante. The pot shown in the
header includes the blinds and all contributions, including chips that have not yet been
matched. The Pots tab separates matched layers from uncalled returns.

A common beginner mistake is to treat the big blind as "free money" and ignore it when
calculating pot odds. It is not free. It is part of the pot you are trying to win, and it is
part of the price your opponents are getting. The analyzer's required-equity display uses the
actual pot, including all contributions.

## Position in Omaha and draw

The same position logic applies to Omaha Hi-Lo. The button acts last postflop; the blinds act
first. Because Omaha is usually pot-limit, position also determines how large a bet can be
when the action reaches you.

In 5-card draw, position matters before and after the draw. The player to the left of the
button acts first in the draw round, and the first live player to the left of the button acts
first postdraw. Acting last after the draw means you see who drew how many cards before you
decide whether to bet, check, or fold. That information is the draw game's equivalent of
seeing the flop action before acting.

> **Notebook boundary.** The notebook model holds position fixed and does not model realization
> or future streets. [Notebook 05](../notebooks/05-range-advantage.md) states that limit
> directly; use the analyzer when position and realization are the question.

> **Fundamentals lens —** Before every decision, ask: how many players are left to act behind me?
> If the answer is "many," tighten up. If the answer is "none," you can widen.
>
> **Intermediate lens —** Compare your hand's value in position versus out of position. The
> same hand can be a raise on the button and a fold in the small blind.
>
> **Advanced lens —** Think about who has the range advantage on a given board. Position
> determines who gets to realize their equity and who has to guess.
>
> **Pro lens —** Position is a structural edge. Against strong players, most of your edge
> comes from taking the last action in spots where ranges are wide and uncertain.
