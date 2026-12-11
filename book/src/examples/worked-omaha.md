# Worked Omaha Hi-Lo hands

Omaha Hi-Lo is two markets on every street. These two examples use fixed hands on complete
boards, so the split is a counting exercise rather than a range estimate. The first is a
quartering hand; the second is a clean half-pot split.

Both examples count the same object: a player's five-card hand is exactly two hole cards plus
three board cards, so there are `C(4,2) × C(5,3) = 6 × 10 = 60` five-card combinations to
evaluate. On a complete board the result is deterministic. The app still runs its Monte Carlo
engine, but every trial produces the same outcome, which is why the interval is 0.00pp. That is
a **deterministic sample**, not an exact enumeration of a random sample space.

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

<a class="open-in-analyzer" data-example="omaha-quartering" data-tab="equity" data-setup="0" href="../../?example=omaha-quartering&amp;tab=equity&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

The betting is over. The decision was the flop bet, and the settlement is the lesson: which
half of the 180-chip pot does each player win?

### 2. The prior, counted

All three hands are fixed. Each player has one four-card hand, and the board is complete. There
is no range and no card-removal count to run. The evaluation count is the arithmetic that
matters:

```
C(4,2) = 6 hole-card pairs
C(5,3) = 10 board triples
6 × 10 = 60 five-card combinations per player
```

Each combination is evaluated for high; the qualifying ones are also evaluated for low. The
app does this for every player on every trial.

### 3. The likelihood of the action

Not applicable: fixed hands and recorded actions are Carry. No posterior is built.

### 4. The posterior

The posterior is each fixed hand. The relevant object is the high/low split.

### 5. Equity

{{#include generated/omaha-quartering.md}}

The result is the classic quartering outcome:

- You win the high half with a 6-high straight (2-3-4-5-6), using
  <span class="card red">5♦</span> and <span class="card black">6♣</span> with the
  2♣, 3♦, 4♥ board.
- You and Opponent 1 tie the wheel low (A-2-3-4-5).
- You receive half the pot for high and one quarter for low: 75%.
- Opponent 1 receives one quarter for low: 25%.
- Opponent 2 wins nothing, despite trip kings.

The high/low table says the same thing in shares: you have 50% high equity and 25% low equity;
Opponent 1 has 25% low equity and is quartered 100% of the time. The chips column is the
settlement: 135, 45, 0.

### 6. The EV branches

No EV: the hand is over. The earlier flop bet was a value bet with a two-way hand. The
<span class="card red">4♥</span> gave you a wheel draw and a straight draw; the turn and river
did not counterfeit you. The low was tied on the river, which reduced the value but did not
eliminate it.

### 7. Sensitivity

None: all hands are fixed and the board is complete. The generated fragment prints the
fixed-hand note. The 0.00pp interval is a deterministic sample.

### 8. The decision

The flop bet is profitable because the high hand is live. A bare low with no high potential
would be a much worse bet: it can be quartered and has no way to scoop. The quartering risk
changes the commitment threshold.

### 9. Four lenses

> **Fundamentals lens —** Use exactly two hole cards and three board cards. Name the high hand
> and the low hand separately.
>
> **Intermediate lens —** A nut low that is tied is worth a quarter. Look for high potential
> before you commit chips.
>
> **Advanced lens —** Two-way hands are the premium. The high half is what separates a scoop
> from a quarter.
>
> **Pro lens —** In pot-limit Omaha Hi-Lo, a hand that is often quartered cannot support a large
> pot. The split structure changes the commitment threshold.

## Example 2: a clean half-pot split

### The situation

Heads-up on <span class="card black">2♣</span> <span class="card red">3♦</span>
<span class="card red">4♥</span> <span class="card black">5♠</span>
<span class="card black">K♣</span>.

- You: <span class="card black">A♠</span> <span class="card red">6♦</span>
  <span class="card red">Q♦</span> <span class="card red">J♦</span>.
- Opponent: <span class="card red">A♦</span> <span class="card red">7♥</span>
  <span class="card black">K♠</span> <span class="card red">K♦</span>.

<a class="open-in-analyzer" data-example="omaha-split-scoop" data-tab="equity" data-setup="0" href="../../?example=omaha-split-scoop&amp;tab=equity&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

The betting is over. The lesson is the clean split: one player wins the low half, the other wins
the high half, and neither can scoop.

### 2. The prior, counted

Both hands are fixed; the board is complete. The evaluation count is again 60 five-card
combinations per player:

```
C(4,2) × C(5,3) = 6 × 10 = 60
```

There is no range and no likelihood update.

### 3. The likelihood of the action

Not applicable: fixed hands and recorded actions are Carry.

### 4. The posterior

The posterior is each fixed hand. The high/low split is the object.

### 5. Equity

{{#include generated/omaha-split-scoop.md}}

You win the low half with a 6-low: <span class="card black">A♠</span>
<span class="card red">6♦</span> plus 2-3-4. The opponent wins the high half with trip kings:
<span class="card black">K♠</span> <span class="card red">K♦</span> plus the board
<span class="card black">K♣</span>. Each player receives 60 chips, 50% of the 120-chip pot.

The high/low table makes the split explicit: you have 0% high equity and 50% low equity; the
opponent has 50% high and 0% low. The total is 50% each. The previous example was the messy
version: a tied low. This is the clean version.

### 6. The EV branches

No EV: the hand is over. The flop bet was a value bet with the low. The opponent called with
trip kings and the high half. Neither player could scoop; the pot was split.

At the table, the question is whether the low bet is profitable given the chance of a split. If
the opponent has a high-only hand, the low bet wins half the pot. If the opponent also has a
low, the low bet may be quartered. The high/low split and the quartered frequency make the risk
visible.

### 7. Sensitivity

None: all hands are fixed and the board is complete. The fragment prints the fixed-hand note;
the 0.00pp interval is a deterministic sample.

### 8. The decision

The flop bet is a bet on the low market. The opponent's high-only range is the target. In
pot-limit, the size should reflect the chance of a split and the opponent's ability to raise the
high; the one-street model does not include the raise.

### 9. Four lenses

> **Fundamentals lens —** A split pot is not a loss. Winning half is still winning.
>
> **Intermediate lens —** Compare the high and low equities. A hand that is 50% overall can be
> 100% one half and 0% the other.
>
> **Advanced lens —** The flop bet is a bet on the low market. The opponent's high-only range is
> the target.
>
> **Pro lens —** In pot-limit, the size of the low bet should reflect the chance of a split and
> the opponent's ability to raise the high.

## What to take away

- Omaha Hi-Lo is two markets. Always look at high and low separately.
- A player's hand is 60 five-card combinations: two of four hole cards, three of five board
  cards.
- A nut low can be quartered. The quartered frequency is as important as the equity.
- Two-way hands are the premium because they can scoop.
- On a complete board with fixed hands, the result is a deterministic sample. The 0.00pp
  interval is not an exact enumeration of a random sample space.

> **Try it:** Open the quartering example and change the river card to another low card. Watch
> the high/low split and the quartered frequency change. Then change it to a card that pairs the
> board. The low is a function of the board, not a static asset.
