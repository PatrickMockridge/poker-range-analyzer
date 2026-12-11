# Worked Hold'em hands

Two hands, two different jobs. The first is a fixed matchup: every card is known, so it isolates
equity and price. The second is a range decision: the cards are fixed, the opponent's range is
not, and the turn bet has to be justified by fold equity and draw equity together.

Both examples follow the same order. Count the prior, state the likelihood, read the posterior,
compute the equity, reconcile the EV branches, then test the assumptions. The generated table is
the engine's confirmation, not the starting point.

## Example 1: aces versus kings

### The situation

You are on the button with <span class="card black">A♠</span>
<span class="card red">A♦</span>. The big blind has
<span class="card black">K♠</span> <span class="card red">K♦</span>. Both stacks are 1,000;
blinds are 10/20. You raise, the big blind three-bets, you four-bet all-in, and the big blind
calls all-in.

<a class="open-in-analyzer" data-example="holdem-aa-vs-kk" data-tab="equity" data-setup="0" href="../../?example=holdem-aa-vs-kk&amp;tab=equity&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

The hand is already over, so there is no candidate EV. The decision that matters is the
opponent's final call: 820 to win a pot that becomes 2,000. The question is whether kings can
call profitably against the range that four-bets, not whether they are behind aces.

### 2. The prior, counted

Before the cards are fixed, `AA` has six combinations and `KK` has six. After the two hands are
known, each is one combination. The board is the only random part: four hole cards are known,
so the five-card board is drawn from the remaining 48 cards:

```
C(48, 5) = 1,712,304 possible boards
```

That is the exact sample space. The app does not enumerate it on the Equity tab; it samples it.
The count is the denominator you would use if you did enumerate.

### 3. The likelihood of the action

There is no likelihood update. Both hands are fixed, so every action is recorded as Carry; the
model has nothing to infer. This is the clean case for seeing equity and price without a
posterior. The next example adds the update.

### 4. The posterior

The posterior is the fixed hand, not a range. That is why the generated fragment says all hands
are fixed and profile/trust cannot move the numbers. There is no composition to read and no
Bayes update to apply.

### 5. Equity

The generated table is a 20,000-trial side-pot Monte Carlo sample:

{{#include generated/holdem-aa-vs-kk.md}}

The hero has 82.7% ±0.52; the kings have 17.3% ±0.52. The interval is the board sampling, not
uncertainty about the hands. An exact enumeration of the 1,712,304 boards would produce a fixed
number with no interval. The tab does not use that path; it uses the always-sampled side-pot
engine. The 0.52pp interval is the price of sampling.

### 6. The EV branches

The opponent's call is a call branch:

```
P = 1,180 (pot before the call)
B = 820
final pot = 2,000
required equity = 820 / 2,000 = 41%
```

Against exactly aces, the kings have 17.3%. The call is negative by a wide margin. Against a
range that includes queens, ace-king, and bluffs, the required equity is the same 41%, but the
equity against the range is higher. The decision is a range question even when the cards happen
to be fixed.

The four-bet itself is a value bet. It is profitable against a three-bet range that contains
enough worse hands. Against a player who only three-bets aces and kings, the four-bet is much
less attractive. The fixed example cannot show that range; the next one can.

### 7. Sensitivity

There is none to run: the hands are fixed. The fragment prints the fixed-hand note instead of a
profile/trust table. The only remaining uncertainty is the board sample, and the interval
already reports it.

### 8. The decision

The four-bet all-in is correct against a normal three-bet range. The opponent's call with kings
is correct only if the four-bet range is wider than exactly aces. The lesson is not "aces always
win"; it is "compare the price with the equity against the range, and know which range the
action implies."

### 9. Four lenses

> **Fundamentals lens —** Required equity is 820/2,000 = 41%. The kings have 17.3% against
> exactly aces, so the call needs a wider range to be good.
>
> **Intermediate lens —** The fixed hands remove the range uncertainty. That makes the example
> useful for equity and useless for range reading; do not generalize the 82.7% to a range.
>
> **Advanced lens —** The board is still sampled. The 0.52pp interval is the sampling noise, not
> a claim about the players.
>
> **Pro lens —** The four-bet range is the real decision. The fixed matchup is a sanity check on
> the price, not a strategy for the table.

## Example 2: the nut flush draw on the turn

### The situation

You are on the button with <span class="card black">A♠</span>
<span class="card black">5♠</span>. The big blind is a tight player. You raise preflop, bet the
flop, and the opponent calls. On the turn, the opponent checks and you have the nut flush
draw.

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="ev" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=ev&amp;setup=0">Open this hand in the analyzer ↗</a>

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

### 1. The decision

Bet or check the turn? A bet has two ways to win: the opponent folds, or the river completes the
flush and the hand goes to showdown. A check gives up the fold branch and keeps the draw. The
comparison is `EV(bet)` against `EV(check)`.

### 2. The prior, counted

The hero is fixed. The opponent's range is a list of classes. Count the hands that dominate on
this board before reading the app's total. Four board cards are visible, so the opponent's
combinations are reduced by <span class="card black">K♠</span>
<span class="card black">7♠</span> <span class="card red">2♥</span>
<span class="card black">9♣</span> and by the hero's <span class="card black">A♠</span>
<span class="card black">5♠</span>.

Three examples from the range:

```
AA:  C(3,2) = 3   (A♠ is dead)
KK:  C(3,2) = 3   (K♠ is dead)
99:  C(3,2) = 3   (9♣ is dead)
77:  C(3,2) = 3   (7♠ is dead)
```

Those four classes alone are 12 combinations of sets and overpairs. The full range also contains
suited aces, king-high hands, medium pairs, and draws. The app's Range tab shows the full count
after removal; the point of the hand count is that the strong combinations are a small part of a
wide defending range.

### 3. The likelihood of the action

The last action is the opponent's turn check. Under the tight profile, the check likelihood is
`1 − bet frequency` for the hand's bucket:

| Bucket | Bet frequency | Check likelihood | Trust 0.8 multiplier  |
| ------ | ------------: | ---------------: | --------------------- |
| Value  |           80% |              20% | 0.2 + 0.8×0.20 = 0.36 |
| Medium |           35% |              65% | 0.2 + 0.8×0.65 = 0.72 |
| Draw   |           20% |              80% | 0.2 + 0.8×0.80 = 0.84 |
| Air    |            5% |              95% | 0.2 + 0.8×0.95 = 0.96 |

A check is weak evidence against a tight player's value hands and weak evidence for everything
else. The multiplier is close to 1 for air and well below 1 for value. The posterior keeps more
medium, draw, and air hands than the prior. The earlier actions in the line apply their own
likelihoods; this table is the last step, not the whole update.

### 4. The posterior

The app's Range and Composition tabs show the posterior after the whole line. The generated
equity table below is computed against that posterior, not against the preflop defending range.
Read the composition before the equity: the range that calls the flop and checks the turn is
medium-heavy and draw-heavy, with some strong hands that are trapping. The equity number is a
consequence of that mix.

### 5. Equity

{{#include generated/holdem-turn-semi-bluff.md}}

The hero has 37.8% ±0.92. That is not just the flush draw. With one card to come, nine spades are
`9/46 = 19.57%`; the ace overcard adds three outs, and the opponent's air can lose unimproved.
Equity against a range is not outs against a deck. The river is sampled for every opponent hand,
and the average includes the times the hero wins with ace-high and the times the opponent
improves.

### 6. The EV branches

The generated table gives:

```
Check:      EV 105.8
Bet 93:     EV 188.9, fold equity 56.3%, called EV 70.4
Bet 140:    EV 184.8, called EV 67.3
Bet 210:    EV 177.7, called EV 44.6
Bet 280:    EV 166.8, called EV 23.3
All-in 860: EV 97.9,  called EV −138.7
```

Reconstruct the best bet with the branch identity:

```
EV = q × P + (1 − q) × C
   = q × 280 + (1 − q) × 70.4
```

Using the displayed fold equity (56.3%) gives 188.4; the table says 188.9. The difference is the
sampled all-fold frequency versus the model's expected all-fold probability. Solve for the
sampled `q`:

```
q = (188.9 − 70.4) / (280 − 70.4) = 118.5 / 209.6 = 56.52%
```

The identity is exact with `q`. The bet is profitable even when called: the called EV is 70.4,
so the draw has enough equity to justify the bet without any folds. The fold equity is a bonus,
not the reason the bet works. That is what separates a semi-bluff from a pure bluff.

The size comparison is the second lesson. Bet 93 is best; larger sizes add fold equity but lose
more when called. The all-in is much worse because the called branch is deeply negative. The
best size is not the largest.

### 7. Sensitivity

The generated sensitivity block changes the opponent profile and the trust:

- Profiles: balanced EV 174.9, tight 188.9, lag 171.2, bluffy 168.8; fold equity 42.5% to 56.3%.
- Trust 0% to 100%: EV 152.5, 162.5, 173.4, 188.9, 191.1; fold equity 43.3% to 57.0%.

The best action stays Bet 93 across the grid. The size ranking is stable; the magnitude is not.
The seed sweep shows the same thing: five seeds give best-aggressive EVs from 186.2 to 192.4
with intervals around ±3.5 chips. The decision survives the sampling noise.

### 8. The decision

Bet 93. The bet wins immediately often enough, and it has positive equity when called. The
smaller size keeps the called branch healthy; the larger sizes buy fold equity at a worse price.
The river plan is part of the decision: bet for value when the flush hits, reassess when the
board pairs, and decide before the bet which blank rivers are still barrels.

### 9. Four lenses

> **Fundamentals lens —** You have a draw, not a made hand. The bet can win now or improve later;
> check is an action, not a surrender.
>
> **Intermediate lens —** The called EV is positive, so the bet does not need folds to be good.
> The fold equity is a bonus.
>
> **Advanced lens —** The size ranking is stable across the profile and trust grid, but the EV
> magnitude moves. Read the sensitivity table before you overfit the size.
>
> **Pro lens —** The one-street model omits the turn check-raise and the river plan. The local
> EV is an input; the multi-street story is the decision.

## What to take away

- Fixed-hand matchups teach equity and price; they do not teach range reading.
- A semi-bluff is a bet with two ways to win, and the called branch must be priced.
- The best size balances fold equity against the called branch; it is not always the largest.
- Reconstruct the EV from its branches. If the numbers do not reconcile, find the sampled
  frequency that does.

> **Try it:** Open the semi-bluff example, change the opponent from Tight to Calling Station,
> and rerun EV. Then change trust from 80% to 30% and rerun. The fold equity moves; the best
> action should not. Compare the five seed-sweep rows with the confidence interval.
