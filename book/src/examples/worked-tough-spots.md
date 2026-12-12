# Worked tough spots

Two uncomfortable hands: a marginal made hand facing a river bet, and a multiway all-in with a
short stack. The first is a price-versus-posterior problem. The second is a settlement problem.
Neither is decided by the absolute strength of the hero's hand.

## Example 1: second pair facing a river bet

### The situation

You are on the button with <span class="card red">A♥</span>
<span class="card red">T♥</span>. A tight opponent in the big blind calls your preflop raise,
calls your flop bet, checks the turn, and bets the river on
<span class="card black">K♠</span> <span class="card red">T♦</span>
<span class="card black">7♣</span> <span class="card red">3♥</span>
<span class="card black">2♠</span>. You have second pair with an ace kicker.

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="ev" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=ev&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

Call, fold, or raise? The call price is 120 into a pot that becomes 480. The question is whether
the posterior range that bets the river contains enough hands the hero beats to clear 25%.

### 2. The prior, counted

The opponent's starting range is:

```
TT+,77,33,22,AKs,KQs,KJs,KTs,QTs,JTs,T9s,98s,AKo,KQo
```

The hero's <span class="card red">A♥</span> <span class="card red">T♥</span> and the board
remove specific combinations. Count the classes by hand:

| Class | Combos | Why                                           |
| ----- | -----: | --------------------------------------------- |
| AA    |      3 | A♥ dead                                       |
| KK    |      3 | K♠ dead                                       |
| QQ    |      6 | —                                             |
| JJ    |      6 | —                                             |
| TT    |      1 | T♥ and T♦ dead                                |
| 77    |      3 | 7♣ dead                                       |
| 33    |      3 | 3♥ dead                                       |
| 22    |      3 | 2♠ dead                                       |
| AKs   |      2 | A♥ and K♠ dead                                |
| KQs   |      3 | K♠ dead                                       |
| KJs   |      3 | K♠ dead                                       |
| KTs   |      1 | only K♣T♣ survives                            |
| QTs   |      2 | T♥ and T♦ dead                                |
| JTs   |      2 | T♥ and T♦ dead                                |
| T9s   |      2 | T♥ and T♦ dead                                |
| 98s   |      4 | —                                             |
| AKo   |      7 | A♥ and K♠ dead; exclude the two suited combos |
| KQo   |      9 | K♠ dead; exclude the three suited combos      |

The support is 63 combinations. If every combination were equally likely, the hero would win
against only the 10 combinations of QTs, JTs, T9s, and 98s: `10/63 = 15.9%`. The app reports
23.6%, because the action line does not treat the combinations equally. That is the point of
this example: the posterior is not the support.

### 3. The likelihood of the action

The last action is the opponent's river bet of 120 into 240. That is a half-pot bet, which falls
in the profile's small-size bucket. Use the tight profile's bet frequencies and the size mix:

| Bucket | Bet frequency | Small-size mix | Likelihood | Trust 0.8 multiplier |
| ------ | ------------: | -------------: | ---------: | -------------------- |
| Value  |           80% |           0.20 |     0.1600 | 0.328                |
| Medium |           35% |           0.45 |     0.1575 | 0.326                |
| Draw   |           20% |           0.35 |     0.0700 | 0.256                |
| Air    |            5% |           0.20 |     0.0100 | 0.208                |

The air row assumes a blocker score of 0.5; the exact value depends on the combination. The
earlier turn check is what keeps the medium and air hands alive. Under the tight profile, a
check is much more likely from medium, draw, and air than from value:

```
Value check multiplier:  0.2 + 0.8×(1 − 0.80) = 0.36
Medium check multiplier: 0.2 + 0.8×(1 − 0.35) = 0.72
Draw check multiplier:   0.2 + 0.8×(1 − 0.20) = 0.84
Air check multiplier:    0.2 + 0.8×(1 − 0.05) = 0.96
```

This is the mathematical reason a river bet can look strong while the posterior still contains
bluffs: the turn check discounted the value hands first.

### 4. The posterior

The app's Range and Composition tabs show the posterior after the whole line. The value share
rises on the river, but the mass is smaller and the medium/air hands are still present because
of the turn check. The generated equity is computed against that posterior, not against the raw
63-combination support.

### 5. Equity

{{#include generated/holdem-river-second-pair.md}}

The hero has 23.6% ±0.83. The gap from the raw-support 15.9% is the action weighting: the
posterior gives more relative weight to the medium and air hands than the raw support does.
That is why counting combinations is necessary but not sufficient; the likelihoods decide how
much each combination counts.

### 6. The EV branches

The call is a showdown branch, not a fold-equity branch:

```
P = 240 before the bet
B = 120
pot before the call = 360
final pot = 480
required equity = 120/480 = 25%
```

The call EV is −9.3 ±4.0. The implied equity from that EV is:

```
(120 − 9.3) / 480 = 23.06%
```

The equity table's 23.6% comes from a separate run; the two agree within the interval. The
raises are much worse: the best aggressive candidate has an EV of −85.9, with 18.6% fold
equity. Raising folds out the bluffs and gets called by the value hands. The fold is 0 by
definition.

### 7. Sensitivity

The generated sensitivity block is the grid:

| Profile  | Call EV |
| -------- | ------: |
| balanced |   −23.3 |
| tight    |    −9.3 |
| lag      |   −32.2 |
| bluffy   |   −42.0 |

| Trust | Call EV |
| ----- | ------: |
| 0%    |   −43.5 |
| 25%   |   −36.6 |
| 50%   |   −26.5 |
| 80%   |    −9.3 |
| 100%  |   −44.3 |

Every cell is negative. The fold is robust to these profile and trust assumptions. The trust
path is not monotone; the call is least bad at trust 80 and worse at both 0 and 100. More trust
is not "more certainty that the hero is ahead"; it applies the action model more fully, which
can make the range more value-heavy.

### 8. The decision

Fold. The price is close, but every assumption in the grid leaves the call negative. The
blockers help — the <span class="card red">A♥</span> reduces aces and ace-king, and the
<span class="card red">T♥</span> reduces tens — but they do not turn a value-heavy posterior
into a call. The hand is a bluff-catcher, and the bluff-catching price is not met.

### 9. Four lenses

> **Fundamentals lens —** A pair is not automatically a call. Compare the price (25%) with the
> equity against the posterior (23.6%).
>
> **Intermediate lens —** The raw support gives 15.9%, but the posterior gives 23.6%. The action
> weighting changes the answer.
>
> **Advanced lens —** The sensitivity grid is all negative, so the fold is robust. The trust path
> is non-monotone; do not read trust as confidence.
>
> **Pro lens —** Against a strong player, the river bet size and the turn check are a coordinated
> story. The one-street model prices the story's range, not the story itself.

## Example 2: the short stack makes a set of sevens

### The situation

Three players, no-limit. You have <span class="card red">A♥</span>
<span class="card red">A♦</span> on the button. The small blind is short with
<span class="card black">7♣</span> <span class="card red">7♦</span> and 300 chips. The big
blind has <span class="card black">K♠</span> <span class="card black">Q♣</span> and 1,000
chips.

<a class="open-in-analyzer" data-example="holdem-sidepot-river-seven" data-tab="pots" data-setup="0" href="../../?example=holdem-sidepot-river-seven&amp;tab=pots&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

There is no betting decision left; the hand is a showdown. The lesson is settlement: which
chips can each player win, and why the short stack's chips are in a separate layer.

### 2. The prior, counted

All three hands are fixed. No range, no likelihood, no posterior. The only arithmetic is the
contribution schedule:

```
Preflop: each player commits 300 (the short stack's all-in)
Flop:    you and the big blind add 200 each
Contributions: you 500, short stack 300, big blind 500
```

### 3. The likelihood of the action

Not applicable: no modelled action updates a fixed hand. The actions are Carry.

### 4. The posterior

The posterior is each fixed hand. The relevant object is not the range; it is the pot structure.

### 5. Equity

{{#include generated/holdem-sidepot-river-seven.md}}

The chips column is the settlement:

- You: 400 chips, 30.8% of 1,300.
- Short stack: 900 chips, 69.2%.
- Big blind: 0 chips, 0%.

The short stack's set of sevens wins the main pot. Your aces win the side pot. The big blind's
queens lose both. The total-pot equity is not a win rate; it is a share of the whole pot after
the layers settle.

### 6. The EV branches

No EV: the hand is over. The earlier flop bet was a side-pot decision. The short stack was
already all-in and could not win the side pot, so your bet was against the big blind for the
400-chip side pot. Your aces were ahead of the big blind's queens, and the side-pot bet was a
value bet in a protected pot.

### 7. Sensitivity

None: all hands are fixed, the board is complete, and the generated fragment prints the
fixed-hand note. The 0.00pp interval is a deterministic sample, not exact enumeration.

### 8. The decision

The flop bet is correct: it charges the big blind for the side pot while the short stack's main
pot is already settled. The hand is a reminder that **chips and total-pot equity are different
views**. The hero has 30.8% of the total pot and wins the entire side pot. The short stack has
69.2% and cannot win the side pot. The layers explain the difference.

### 9. Four lenses

> **Fundamentals lens —** An all-in player can only win the layers they contributed to. The side
> pot is a separate contest.
>
> **Intermediate lens —** Read the chips and the layers, not only the percentages. A 30.8%
> total-pot share can still mean a profitable side pot.
>
> **Advanced lens —** A bet into a protected pot is a bet on the side pot. Price it against the
> players who can still win that layer.
>
> **Pro lens —** Multiway side-pot decisions require separating the main pot from the side pots
> before you commit chips. The Pots tab makes the layers explicit.

## What to take away

- The posterior is not the support. The action likelihoods decide how much each combination
  counts.
- A river bet can look strong while the turn check has already discounted the value hands.
- A call is priced against the posterior, not against the hand you hope to see.
- In a multiway all-in, the main pot and the side pots are separate contests; chips and
  total-pot equity are different views.

> **Try it:** Open the river example and move trust from 80% to 0% and then 100%. The call EV
> moves; the fold stays negative across the grid. Then open the side-pot example and read the
> Pots tab. The layers are the whole story.
