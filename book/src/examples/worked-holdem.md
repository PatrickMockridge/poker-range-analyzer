# Worked Hold'em hands

This chapter contains two Hold'em hands. The first is a fixed-hand matchup that isolates
equity and pot odds. The second is a range-based turn decision that combines draw equity and
fold equity.

## Example 1: aces versus kings

### The situation

You are on the button with <span class="card black">A♠</span>
<span class="card red">A♦</span>. The big blind has
<span class="card black">K♠</span> <span class="card red">K♦</span>. Both stacks are 1,000;
blinds are 10/20. You raise, the big blind three-bets, you four-bet all-in, and the big blind
calls all-in.

<a class="open-in-analyzer" data-example="holdem-aa-vs-kk" href="../../?example=holdem-aa-vs-kk">Open this hand in the analyzer ↗</a>

### Setup

| Item      | Value                                                               |
| --------- | ------------------------------------------------------------------- |
| Game      | Texas Hold'em, no-limit                                             |
| Players   | 2                                                                   |
| Stacks    | 1,000 each                                                          |
| Blinds    | 10 / 20                                                             |
| Button    | You                                                                 |
| Your hand | <span class="card black">A♠</span> <span class="card red">A♦</span> |
| Opponent  | <span class="card black">K♠</span> <span class="card red">K♦</span> |
| Board     | none                                                                |

### Action line

| Street  | Action                     | Pot after |
| ------- | -------------------------- | --------: |
| Preflop | You raise to 60            |        80 |
| Preflop | Opponent raises to 180     |       240 |
| Preflop | You raise all-in to 1,000  |     1,180 |
| Preflop | Opponent calls 820, all-in |     2,000 |

### What the ranges say

Both hands are fixed, so there is no range uncertainty. The lesson is the shape of the
matchup: aces dominate kings, but not as much as beginners expect. The generated table gives
the equity at a fixed seed.

{{#include generated/holdem-aa-vs-kk.md}}

The opponent's call is a pot-odds decision. After the four-bet, the pot is 1,180 and the
opponent must call 820, making the final pot 2,000. Required equity is
820 / 2,000 = 41%. Kings have about 17% equity against aces. The call is a losing proposition
against exactly aces, but the opponent does not know the hand is aces. At the table, the
question is not "what does he have?" but "what range does he four-bet?" If the range is only
aces and kings, the call is much closer.

### The decision

The four-bet all-in is a value bet. The opponent's three-bet range contains enough hands that
are behind aces (kings, queens, ace-king) to make the all-in profitable. The exact range
depends on the opponent. Against a player who only three-bets aces and kings, the four-bet is
less attractive; against a player who three-bets wide, it is clearly good.

### Tier lenses

> **Fundamentals lens —** Aces are the best starting hand, but they lose about one time in six
> against kings. The pot odds still favor the call when the price is right.
>
> **Intermediate lens —** Compare the required equity with the equity against the opponent's
> range, not with your absolute hand strength.
>
> **Advanced lens —** The four-bet range is the key. A range that is only aces and kings makes
> the all-in less profitable than a range that includes bluffs.
>
> **Pro lens —** Against a strong player, the four-bet all-in is also a range-protection bet.
> It denies equity to the opponent's bluffs and builds a pot with the top of your range.

## Example 2: the nut flush draw on the turn

### The situation

You are on the button with <span class="card black">A♠</span>
<span class="card black">5♠</span>. The big blind is a tight player. You raise preflop, bet the
flop, and the opponent calls. On the turn, the opponent checks and you have the nut flush
draw.

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" href="../../?example=holdem-turn-semi-bluff">Open this hand in the analyzer ↗</a>

### Setup

| Item      | Value                                                                                                                                     |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Game      | Texas Hold'em, no-limit                                                                                                                   |
| Players   | 2                                                                                                                                         |
| Stacks    | 1,000 each                                                                                                                                |
| Blinds    | 10 / 20                                                                                                                                   |
| Button    | You                                                                                                                                       |
| Your hand | <span class="card black">A♠</span> <span class="card black">5♠</span>                                                                     |
| Opponent  | Tight profile, defending range                                                                                                            |
| Board     | <span class="card black">K♠</span> <span class="card black">7♠</span> <span class="card red">2♥</span> <span class="card black">9♣</span> |

### Action line

| Street  | Action            | Pot after |
| ------- | ----------------- | --------: |
| Preflop | You raise to 60   |        80 |
| Preflop | Opponent calls 40 |       120 |
| Flop    | Opponent checks   |       120 |
| Flop    | You bet 80        |       200 |
| Flop    | Opponent calls 80 |       280 |
| Turn    | Opponent checks   |       280 |
| Turn    | You to act        |       280 |

### What the ranges say

The opponent's range after the flop call is narrower than the preflop range. The turn check
keeps some strong hands in but also includes medium hands and draws. The hero has the nut
flush draw and an ace overcard. The generated table shows the equity and the candidate EV at a
fixed seed.

{{#include generated/holdem-turn-semi-bluff.md}}

The key numbers are the fold equity and the called EV. The hero's equity against the current
range is about 38%. The bet has positive fold equity, and the called EV is positive for the
smaller sizes because the draw has equity. The best size in the generated table is the
small-to-medium bet; the all-in is worse because it risks too much for the additional fold
equity.

### The decision

Betting is better than checking in the generated table. The semi-bluff puts pressure on the
opponent's medium hands and builds a pot for the times the flush hits. The size should be
large enough to generate folds but not so large that it commits the stack with a draw.

The river plan matters:

- If the flush hits, bet for value.
- If the board pairs, reassess; full houses are possible.
- If the river is a blank, decide whether to barrel based on the opponent's range and folding
  tendency.

### Tier lenses

> **Fundamentals lens —** You have a draw, not a made hand. Checking is free; betting can win now
> or improve later.
>
> **Intermediate lens —** Compare fold equity and called EV. The best size balances the two.
>
> **Advanced lens —** The <span class="card black">A♠</span> blocks the opponent's nut flush,
> and the draw has nut potential. The bet is a range bet, not just a bluff.
>
> **Pro lens —** The one-street model ignores the turn check-raise and the river plan. Against
> a strong opponent, the bet must be justified by the multi-street story, not only by the
> local EV.

## What to take away

- Fixed-hand matchups are useful for learning equity and pot odds, but they are not range
  analysis.
- A semi-bluff is a bet with two ways to win: folds and draw equity.
- The best size is not always the largest. The called branch matters.
- The river plan is part of the turn decision.

> **Try it:** Open the semi-bluff example, change the opponent's profile from Tight to Calling
> Station, and rerun EV. The fold equity should collapse. Then change it to Bluffy and rerun.
> The ranking of sizes may change. That is the model doing its job: showing you which
> assumptions matter.
