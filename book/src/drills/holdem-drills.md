# Hold'em drills

Six one-decision spots. Read the spot, write your answer, open the hand, and compare your
reasoning with the engine's candidate table. The full answer for every drill is generated from
the committed scenario, so it matches what the app shows at the same seed.

## Drill 1: ace-king facing a three-bet

**Variant:** Hold'em, no-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">A♠</span> <span class="card black">K♠</span>.
**Decision:** you open to 60, a tight big blind three-bets to 180. Four-bet, call, or fold?

### Predict

<details class="drill-reveal">
<summary>Show the two questions to ask</summary>

1. What equity does ace-king have against a tight three-bet range?
2. What price does calling offer, and what happens to the hands you beat when you four-bet?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-holdem-ak-facing-threebet" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-ak-facing-threebet&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Check that <span class="ui" data-control="analyzer.entry.head">the next action panel</span>
   names you as the player to act.
3. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
4. Press <span class="ui" data-control="analyzer.ev.run">Run EV</span>.
5. Compare <span class="ui out" data-output="analyzer.ev.table">the candidate table</span> with
   your answer.

### The engine's answer

{{#include ../examples/generated/drill-holdem-ak-facing-threebet.md}}

**Read it this way:** ace-king has about 42% equity and needs only 33% to call, so calling is
profitable. The four-bet candidates are close to zero or negative because the hands that fold
are the ones you already beat, while the hands that continue dominate you. Calling keeps the
worse hands in. The preflop range is a chart; the fold/call response still comes from the
profile's bucket frequencies, not a solved preflop tree.

**Paper check:** `call / (pot + call) = 120 / (240 + 120) = 33.3%`; the table's equity is 42.1%,
so the call clears the price. The call EV is 30.0 chips. The raise candidates have no fold
equity (0.0%), so their EV is the called branch alone.

> **Fundamentals lens —** You are getting the right price. Call and see a flop.
>
> **Intermediate lens —** Ace-king blocks aces and kings, but it still wants folds from worse
> hands. A four-bet turns the hand into a bluff.
>
> **Advanced lens —** The tie share is large. Much of the equity comes from chopping with the
> other ace-king combos, not from winning.
>
> **Pro lens —** Against a range that never folds, the four-bet is pure spew. Against a range
> that over-folds, the ranking can change; make the profile do the work.

**Concept:** [Preflop ranges by position](../part-4-strategy/preflop.md).

## Drill 2: king-nine suited in the big blind

**Variant:** Hold'em, no-limit. **Spot:** BB vs BTN, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">K♠</span> <span class="card black">9♠</span>.
**Decision:** a loose button opens to 60. Call, fold, or three-bet?

### Predict

<details class="drill-reveal">
<summary>Show the questions to ask</summary>

1. What price is the call, and how often will you flop a hand you can continue with?
2. Does a three-bet fold out better hands, or only worse ones?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-holdem-bb-k9s-vs-btn" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-bb-k9s-vs-btn&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="analyzer.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="analyzer.ev.table">call and raise candidates</span>.

### The engine's answer

{{#include ../examples/generated/drill-holdem-bb-k9s-vs-btn.md}}

**Read it this way:** the call needs 33% and gets about 39%, so it clears the price. The
three-bet has a little fold equity but loses more when called. Position is the reason the button
can open wide; the big blind's defence is a price decision, not a range-equity contest. The
preflop range is a chart; the fold/call response uses the profile's bucket frequencies, so treat
the fold-equity number as model output, not a preflop solver result.

**Paper check:** `40 / (80 + 40) = 33.3%` required; equity 38.9%; call EV 7.1. The three-bet
has 8.5% fold equity, and its called EV is negative (−1.3 for the smallest raise), so the fold
branch does not pay for the raise.

> **Fundamentals lens —** You are closing the action for a small price. Call.
>
> **Intermediate lens —** Suitedness and the king give you enough playability to realise equity.
>
> **Advanced lens —** A three-bet only works if the button folds too often. Here the profile
> does not.
>
> **Pro lens —** Frequency matters more than the hand: if you defend K9s here, keep the rest of
> the defence coherent so the button cannot profitably open any two.

**Concept:** [Preflop ranges by position](../part-4-strategy/preflop.md).

## Drill 3: continuation bet on a dry king-high flop

**Variant:** Hold'em, no-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">A♠</span> <span class="card black">Q♠</span>.
**Board:** <span class="card red">K♦</span> <span class="card black">7♣</span>
<span class="card red">2♥</span>. The big blind checks. Bet or check?

### Predict

<details class="drill-reveal">
<summary>Show the two questions to ask</summary>

1. Whose range has more strong hands on this board?
2. Which worse hands can call a bet, and which better hands can fold?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-holdem-cbet-dry-king" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-cbet-dry-king&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="analyzer.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="analyzer.ev.table">the bet sizes with check</span>.

### The engine's answer

{{#include ../examples/generated/drill-holdem-cbet-dry-king.md}}

**Read it this way:** the small bet is best. Fold equity is high, but called EV falls as the
size grows, so the extra chips buy little. The dry board is the reason: few draws connect, and
the preflop raiser's range is stronger.

**Paper check:** bet 40 has 67.2% expected fold equity. The all-fold branch alone is
`0.672 × 120 = 80.6` chips, close to the table's 84.9; the called branch adds the rest. The EV
table uses the sampled all-fold frequency (67.85%) for the row, while the fold-equity column is
the model's expected value, so a few tenths of a chip of difference is expected. Check is 66.8,
so the small bet wins by about 18 chips.

> **Fundamentals lens —** Bet small on a dry board. You win often and risk little.
>
> **Intermediate lens —** The bet is a range bet, not a value bet with ace-high.
>
> **Advanced lens —** Size down when the board offers few draws and the caller's range is
> capped.
>
> **Pro lens —** Ask which hands in the caller's range can raise. If the answer is almost none,
> the small size dominates.

**Concept:** [Flop texture and continuation betting](../part-4-strategy/flop.md).

## Drill 4: combo draw facing a turn bet

**Variant:** Hold'em, no-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">8♠</span> <span class="card black">7♠</span>.
**Board:** <span class="card black">K♠</span> <span class="card black">5♠</span>
<span class="card red">2♦</span> <span class="card red">Q♥</span>. The big blind bets 140.
Call, fold, or raise?

### Predict

<details class="drill-reveal">
<summary>Show the questions to ask</summary>

1. What is the call price, and how many outs do you have?
2. What does a raise need to achieve when it is called?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-holdem-turn-combo-draw-price" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-turn-combo-draw-price&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="analyzer.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="analyzer.ev.table">call and raise candidates</span>.

### The engine's answer

{{#include ../examples/generated/drill-holdem-turn-combo-draw-price.md}}

**Read it this way:** the call is slightly negative at this price. Raising is best because fold
equity is real, even though the called EV is deeply negative: the raise is a semi-bluff, not a
value raise. This is the clearest example in the book of fold equity carrying a decision.

**Paper check:** the call price is `140 / (420 + 140) = 25%`; the table's equity is 23.1% ±1.06,
so the call is −8.1 ±6.0, marginal. The raise to 280 has 32.0% fold equity; the fold branch is
`0.32 × 420 = 134.4` chips, while the called branch is −101.1. The fold branch is what makes the
raise positive.

> **Fundamentals lens —** You have a big draw. Calling is close; raising gives you another way to
> win.
>
> **Intermediate lens —** Compare the call EV with the raise EV, then look at the fold-equity
> column.
>
> **Advanced lens —** The raise is only good while the opponent can fold. Against a station, the
> ranking reverses.
>
> **Pro lens —** The best size is the one that maximises fold equity per chip risked, not the
> one with the most outs.

**Concept:** [Semi-bluffing: draws that bet](../part-4-strategy/semi-bluffing.md).

## Drill 5: river bluff with the ace of spades

**Variant:** Hold'em, no-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">A♠</span> <span class="card red">5♦</span>.
**Board:** <span class="card black">K♠</span> <span class="card black">Q♠</span>
<span class="card red">7♥</span> <span class="card black">4♣</span>
<span class="card red">2♦</span>. The big blind checks. Bet or check?

### Predict

<details class="drill-reveal">
<summary>Show the questions to ask</summary>

1. Which hands does your blocker remove from the opponent's range?
2. What size gives the best ratio of folds to risk?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-holdem-river-ace-blocker" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-river-ace-blocker&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="analyzer.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="analyzer.ev.table">check with the bet sizes</span>.

### The engine's answer

{{#include ../examples/generated/drill-holdem-river-ace-blocker.md}}

**Read it this way:** checking wins a little at showdown; the small bet wins much more because
the opponent folds most of a weak range. The called EV is negative, so every extra chip risked
on a larger size is a losing proposition. The blocker supports the bluff but the size is what
makes it.

**Paper check:** bet 40 has 76.1% fold equity. The fold branch is `0.761 × 120 = 91.3` chips;
the called branch is −25.6. The displayed 76.1% is the model's expected all-fold probability,
while the table's 84.6 uses the sampled all-fold frequency, so the reconstruction is slightly
high. The larger sizes keep the same fold equity and lose more when called, which is why the
smallest bet is best.

> **Fundamentals lens —** You missed. A small bet can still win when the opponent gives up.
>
> **Intermediate lens —** Fold equity is deciding the bet; do not size up without more folds.
>
> **Advanced lens —** The ace of spades removes the opponent's nut-flush draws, which are the
> hands most likely to call or raise.
>
> **Pro lens —** If the opponent never folds a pair here, check and take the showdown.

**Concept:** [Bluffing: air, blockers, and fold equity](../part-4-strategy/bluffing.md).

## Drill 6: thin value with top pair on the river

**Variant:** Hold'em, no-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card red">K♥</span> <span class="card red">J♥</span>.
**Board:** <span class="card red">K♦</span> <span class="card black">8♣</span>
<span class="card black">4♠</span> <span class="card red">2♥</span>
<span class="card black">9♠</span>. The big blind checks. Bet or check?

### Predict

<details class="drill-reveal">
<summary>Show the two questions to ask</summary>

1. Is the opponent's range capped, or can it still hold a better king?
2. Which worse hands call a bet, and how much will they pay?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-holdem-thin-value-river" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-thin-value-river&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="analyzer.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="analyzer.ev.table">check with the value sizes</span>.

### The engine's answer

{{#include ../examples/generated/drill-holdem-thin-value-river.md}}

**Read it this way:** top pair is far ahead of the capped range, so betting is clearly better
than checking. The table's “best” size is an artefact of the model's fixed response: every size
shows the same 75.0% fold equity, so a larger bet risks more to win the same pot when the
opponent folds and gets no extra folds in return. Do not read “Bet 880” as a sizing
recommendation. Change the opponent profile — for example, a station that calls more — and
rerun; the ranking moves because the response, not the size, is doing the work.

**Paper check:** with 75.0% expected fold equity and a called EV of 298.9, the pot-size bet of
240 reconstructs as `0.75 × 240 + 0.25 × 298.9 = 254.7`, matching the table's 254.5. The EV row
uses the sampled 75.4% all-fold frequency, which explains the small difference. Check is 225.2.
The larger sizes keep the same fold equity and raise the called branch; that is exactly why the
ranking is a fixed-response comparison under equal fold probability, not evidence that an
all-in is the best size.

> **Fundamentals lens —** Top pair on a safe river is a bet.
>
> **Intermediate lens —** Thin value means worse hands still call. Check the called EV, not just
> the equity.
>
> **Advanced lens —** The opponent's line — check-call, check, check — caps the range, so the
> called branch pays. The size ranking assumes the same fold probability at every size; treat it
> as pot-math sensitivity.
>
> **Pro lens —** Against a player who folds everything but two pair, the small size may be
> better despite the lower EV at this seed; rerun with that profile.

**Concept:** [Turn and river: polarization and blockers](../part-4-strategy/turn-river.md).
