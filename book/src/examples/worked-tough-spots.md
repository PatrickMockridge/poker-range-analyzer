# Worked tough spots

The hands in this chapter are the ones that feel uncomfortable: a marginal made hand facing a
river bet, and a multiway all-in with a short stack. Both are decided by the range, the price,
and the pot structure — not by the absolute strength of the hero's hand.

## Example 1: second pair facing a river bet

### The situation

You are on the button with <span class="card red">A♥</span>
<span class="card red">T♥</span>. A tight opponent in the big blind calls your preflop raise,
calls your flop bet, checks the turn, and bets the river on
<span class="card black">K♠</span> <span class="card red">T♦</span>
<span class="card black">7♣</span> <span class="card red">3♥</span>
<span class="card black">2♠</span>. You have second pair with an ace kicker.

<a class="open-in-analyzer" data-example="holdem-river-second-pair" href="../../?example=holdem-river-second-pair">Open this hand in the analyzer ↗</a>

### Setup

| Item      | Value                                                                                                                                                                      |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game      | Texas Hold'em, no-limit                                                                                                                                                    |
| Players   | 2                                                                                                                                                                          |
| Stacks    | 1,000 each                                                                                                                                                                 |
| Blinds    | 10 / 20                                                                                                                                                                    |
| Button    | You                                                                                                                                                                        |
| Your hand | <span class="card red">A♥</span> <span class="card red">T♥</span>                                                                                                          |
| Opponent  | Tight profile, defending range                                                                                                                                             |
| Board     | <span class="card black">K♠</span> <span class="card red">T♦</span> <span class="card black">7♣</span> <span class="card red">3♥</span> <span class="card black">2♠</span> |

### Action line

| Street  | Action                                      | Pot after |
| ------- | ------------------------------------------- | --------: |
| Preflop | You raise to 60, opponent calls 40          |       120 |
| Flop    | Opponent checks; you bet 60; opponent calls |       240 |
| Turn    | Check, check                                |       240 |
| River   | Opponent bets 120; you to act               |       360 |

### What the ranges say

The opponent's range after the river bet is not the preflop defending range. It is the range
that called the flop, checked the turn, and bet the river. The tight profile narrows that range
toward value: top pair, sets, two pair, and some strong draws that improved.

The hero's hand is a bluff-catcher: it beats the opponent's bluffs and loses to the value
range. The generated table shows the equity, the candidate EV, and the profile/trust
sensitivity.

{{#include generated/holdem-river-second-pair.md}}

The call price is 120 into a pot of 360, so the required equity is 120 / 480 = 25%. The
generated equity is about 23.6%, below the required equity. The call EV is negative under the
tight profile. The aggressive candidates are worse: raising folds out the bluffs and gets
called by the value hands.

The sensitivity tables are the most important part of the example. The call EV changes with the
profile and with trust. Against this tight profile, the call is a fold. Against a different
profile or a different trust level, the decision can move. That is the model doing its job: it
shows you which assumption is doing the work.

### The decision

Fold. The price is close, but the range is value-heavy and the hero's hand does not beat enough
of the value range. The ace kicker is useful against top pair, but it is not enough against
sets, two pair, and the strongest kings.

The hero's blockers are mixed:

- The <span class="card red">A♥</span> blocks aces and ace-king combinations, which reduces
  some of the opponent's strong hands.
- The <span class="card red">T♥</span> blocks tens, reducing the combinations of TT and some
  two-pair hands.

The blockers help, but they do not turn the hand into a call. The range is still too value-heavy.

### Tier lenses

> **Fundamentals lens —** A pair is not automatically a call. Compare the price to your equity.
>
> **Intermediate lens —** The opponent's river betting range is narrower than their preflop
> range. Use the posterior, not the starting range.
>
> **Advanced lens —** The blockers reduce the value combinations, but the range composition
> still favors folding. The sensitivity table shows how fragile the decision is.
>
> **Pro lens —** Against a strong player, the bet size and the player's adjustment matter. The
> one-street model does not include the re-raise; a fold is robust, a call is not.

## Example 2: the short stack makes sevens full

### The situation

Three players, no-limit. You have <span class="card red">A♥</span>
<span class="card red">A♦</span> on the button. The small blind is short with
<span class="card black">7♣</span> <span class="card red">7♦</span> and 300 chips. The big
blind has <span class="card black">K♠</span> <span class="card black">Q♣</span> and 1,000
chips.

<a class="open-in-analyzer" data-example="holdem-sidepot-river-seven" href="../../?example=holdem-sidepot-river-seven">Open this hand in the analyzer ↗</a>

### Setup

| Item        | Value                                                                                                                                                                      |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Game        | Texas Hold'em, no-limit                                                                                                                                                    |
| Players     | 3                                                                                                                                                                          |
| Stacks      | You 1,000; SB 300; BB 1,000                                                                                                                                                |
| Blinds      | 10 / 20                                                                                                                                                                    |
| Button      | You                                                                                                                                                                        |
| Your hand   | <span class="card red">A♥</span> <span class="card red">A♦</span>                                                                                                          |
| Short stack | <span class="card black">7♣</span> <span class="card red">7♦</span>                                                                                                        |
| Big blind   | <span class="card black">K♠</span> <span class="card black">Q♣</span>                                                                                                      |
| Board       | <span class="card red">Q♥</span> <span class="card black">8♠</span> <span class="card red">3♦</span> <span class="card black">2♣</span> <span class="card black">7♠</span> |

### Action line

| Street  | Action                                                           | Pot after |
| ------- | ---------------------------------------------------------------- | --------: |
| Preflop | You call 20; SB raises all-in to 300; BB calls 280; you call 280 |       900 |
| Flop    | BB checks; you bet 200; BB calls                                 |     1,300 |
| Turn    | Check, check                                                     |     1,300 |
| River   | Check, check                                                     |     1,300 |

### What the ranges say

The short stack is all-in for 300. The main pot is 900: 300 from each player. The side pot is
400: 200 from you and 200 from the big blind. The short stack cannot win the side pot.

{{#include generated/holdem-sidepot-river-seven.md}}

The generated table shows the chip results:

- You: 400 chips, 30.8% of the total pot.
- Short stack: 900 chips, 69.2%.
- Big blind: 0 chips, 0%.

The percentages look strange because the pot is layered. The hero's total-pot equity is 400 /
1,300 = 30.8%, not 100%, even though the hero wins the side pot. The short stack's set of
sevens wins the main pot. The big blind's pair of queens loses both.

The "win" and "tie" columns are omitted for this example because a multi-pot hand does not have
a single win/tie outcome. The chips and the layers are the right view. The Pots tab shows the
main pot and the side pot separately.

### The decision

The hero's flop bet is a value bet into a protected pot. The short stack is all-in and cannot
win the side pot, so the hero is betting against the big blind for the side pot. The hero's
aces are ahead of the big blind's queens. The short stack's set wins the main pot, but that does
not change the side-pot decision.

The example is a reminder that **equity is not the same as chips**. The hero has 30.8% of the
total pot but wins the entire side pot. The short stack has 69.2% of the total pot but cannot
win the side pot. The big blind has 0% and loses both. The layers explain the difference.

### Tier lenses

> **Fundamentals lens —** An all-in player can only win the pots they contributed to. The side pot
> is a separate contest.
>
> **Intermediate lens —** Look at the chips and the layers, not only the percentages. A 30%
> total-pot equity can still mean a profitable side pot.
>
> **Advanced lens —** The side-pot structure changes the value of a bet. Betting into a
> protected pot with a short stack all-in is a bet on the side pot, not the main pot.
>
> **Pro lens —** Multiway side-pot decisions require separating the main pot from the side
> pots. The analyzer's Pots tab makes the layers explicit; use it before you commit chips.

## What to take away

- A marginal hand is a range decision, not a hand-strength decision.
- The price and the opponent's betting range decide a river call.
- Blockers help, but they do not override a value-heavy range.
- In a multiway all-in, the main pot and the side pots are separate contests.
- The total-pot equity can understate the chips a player actually wins or loses.

> **Try it:** Open the river example and move the trust slider from 0% to 100%. The call EV
> changes; the fold is the robust choice under the tight profile. Then open the side-pot
> example and read the Pots tab. The layers are the whole story.
