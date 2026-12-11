# Worked Omaha Hi-Lo hands

Omaha Hi-Lo is best learned with the high and low halves in front of you. These two examples
use fixed hands on complete boards so the split is exact. The first is a quartering hand. The
second is a clean half-pot split.

## Example 1: quartered with a wheel

### The situation

Three players see a complete board:
<span class="card black">2♣</span> <span class="card red">3♦</span>
<span class="card red">4♥</span> <span class="card black">8♠</span>
<span class="card black">K♣</span>. All three hands are known.

- You: <span class="card black">A♠</span> <span class="card red">5♦</span>
  <span class="card black">6♣</span> <span class="card black">7♣</span>.
- Opponent 1: <span class="card black">A♣</span> <span class="card red">5♥</span>
  <span class="card red">9♦</span> <span class="card red">T♦</span>.
- Opponent 2: <span class="card red">K♦</span> <span class="card red">K♥</span>
  <span class="card black">Q♠</span> <span class="card black">J♠</span>.

<a class="open-in-analyzer" data-example="omaha-quartering" href="../../?example=omaha-quartering">Open this hand in the analyzer ↗</a>

### Setup

| Item    | Value                                                                                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game    | Omaha Hi-Lo, pot-limit                                                                                                                                                     |
| Players | 3                                                                                                                                                                          |
| Stacks  | 1,000 each                                                                                                                                                                 |
| Blinds  | 10 / 20                                                                                                                                                                    |
| Button  | You                                                                                                                                                                        |
| Board   | <span class="card black">2♣</span> <span class="card red">3♦</span> <span class="card red">4♥</span> <span class="card black">8♠</span> <span class="card black">K♣</span> |

### Action line

| Street  | Action                                      | Pot after |
| ------- | ------------------------------------------- | --------: |
| Preflop | You call 20, SB calls 10, BB checks         |        60 |
| Flop    | SB checks, BB checks, you bet 40, both call |       180 |
| Turn    | Checks around                               |       180 |
| River   | Checks around                               |       180 |

### What the ranges say

All three hands are fixed, so the equity is exact up to Monte Carlo sampling. The generated
table shows the total equity, the high/low split, and the quartered frequency.

{{#include generated/omaha-quartering.md}}

The result is the classic quartering outcome:

- You win the high half with a 6-high straight (2-3-4-5-6), using 5♦ and 6♣ with the
  2♣, 3♦, 4♥ board.
- You and Opponent 1 tie the wheel low (A-2-3-4-5).
- You receive half the pot for high and one quarter for low: 75%.
- Opponent 1 receives one quarter for low: 25%.
- Opponent 2 wins nothing, despite trip kings.

The key lesson is that Opponent 1's nut low is not worth half the pot. It is worth a quarter,
because another player has the same low. The analyzer's "quartered" frequency is 100% for
Opponent 1. That is the risk of playing a bare low.

### The decision

The decision in this hand was made before the board ran out. On the flop, the
<span class="card red">4♥</span> gave you a wheel draw and a straight draw. The turn and river
did not counterfeit you. The flop bet was a value bet with a two-way hand; the fact that the
low was tied on the river reduced the value but did not eliminate it.

If you had known Opponent 1 had the same low, the flop bet would still be profitable because
your high hand was live. If your hand had been a bare low with no high potential, the bet would
have been much worse.

### Tier lenses

> **Fundamentals lens —** Count the two hole cards and three board cards. Name the high hand and
> the low hand separately.
>
> **Intermediate lens —** A nut low that is tied is only worth a quarter. Look for high
> potential before you commit chips.
>
> **Advanced lens —** Two-way hands are the premium. The high half is what separates a scoop
> from a quarter.
>
> **Pro lens —** In pot-limit Omaha Hi-Lo, the quartering risk changes the commitment
> threshold. A hand that is often quartered cannot support a large pot.

## Example 2: a clean half-pot split

### The situation

Heads-up on <span class="card black">2♣</span> <span class="card red">3♦</span>
<span class="card red">4♥</span> <span class="card black">5♠</span>
<span class="card black">K♣</span>.

- You: <span class="card black">A♠</span> <span class="card red">6♦</span>
  <span class="card red">Q♦</span> <span class="card red">J♦</span>.
- Opponent: <span class="card red">A♦</span> <span class="card red">7♥</span>
  <span class="card black">K♠</span> <span class="card red">K♦</span>.

<a class="open-in-analyzer" data-example="omaha-split-scoop" href="../../?example=omaha-split-scoop">Open this hand in the analyzer ↗</a>

### Setup

| Item    | Value                                                                                                                                                                      |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game    | Omaha Hi-Lo, pot-limit                                                                                                                                                     |
| Players | 2                                                                                                                                                                          |
| Stacks  | 1,000 each                                                                                                                                                                 |
| Blinds  | 10 / 20                                                                                                                                                                    |
| Button  | You                                                                                                                                                                        |
| Board   | <span class="card black">2♣</span> <span class="card red">3♦</span> <span class="card red">4♥</span> <span class="card black">5♠</span> <span class="card black">K♣</span> |

### Action line

| Street  | Action                                      | Pot after |
| ------- | ------------------------------------------- | --------: |
| Preflop | You call 10, opponent checks                |        40 |
| Flop    | Opponent checks, you bet 40, opponent calls |       120 |
| Turn    | Check, check                                |       120 |
| River   | Check, check                                |       120 |

### What the ranges say

{{#include generated/omaha-split-scoop.md}}

You win the low half with a 6-low: <span class="card black">A♠</span>
<span class="card red">6♦</span> plus 2-3-4. The opponent wins the high half with trip kings:
<span class="card black">K♠</span> <span class="card red">K♦</span> plus the board
<span class="card black">K♣</span>. Each player receives 50%.

The generated table shows the high and low split clearly: you have 0% high equity and 50%
low equity; the opponent has 50% high and 0% low. The total equity is 50% each. This is the
clean version of the split. The previous example was the messy version: a tied low.

### The decision

The flop bet was a value bet with the low. The opponent called with trip kings and the high
half. Neither player could scoop. The pot was split.

At the table, the question is whether the low bet is profitable given the chance of a split.
If the opponent has a high-only hand, the low bet wins half the pot. If the opponent also has
a low, the low bet may be quartered. The analyzer's high/low split and quartered frequency
make the risk visible.

### Tier lenses

> **Fundamentals lens —** A split pot is not a loss. Winning half is still winning.
>
> **Intermediate lens —** Compare the high and low equities. A hand that is 50% overall can be
> 100% one half and 0% the other.
>
> **Advanced lens —** The flop bet is a bet on the low market. The opponent's high-only range
> is the target.
>
> **Pro lens —** In pot-limit, the size of the low bet should reflect the chance of a split
> and the opponent's ability to raise the high. The one-street model does not include the
> raise.

## What to take away

- Omaha Hi-Lo is two markets. Always look at high and low separately.
- A nut low can be quartered. The "quartered" frequency is as important as the equity.
- Two-way hands are the premium because they can scoop.
- The board can counterfeit a low. Recompute the low on every street.
- The analyzer's high/low split is the fastest way to see which half is doing the work.

> **Try it:** Open the quartering example and change the board's river card to another low
> card. Watch the high/low split and the quartered frequency change. Then change it to a card
> that pairs the board. The lesson is that the low is not a static asset; it is a function of
> the board.
