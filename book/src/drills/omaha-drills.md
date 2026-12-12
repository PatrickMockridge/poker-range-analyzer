# Omaha Hi-Lo drills

Three one-decision spots where the high and low halves pull in different directions. Omaha
Hi-Lo rewards reading shares, not just whether a hand is ahead.

## Drill 1: nut low draw facing a pot bet

**Variant:** Omaha Hi-Lo, pot-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">A♠</span> <span class="card black">2♠</span>
<span class="card red">K♦</span> <span class="card red">Q♦</span>.
**Board:** <span class="card black">4♠</span> <span class="card red">5♥</span>
<span class="card black">7♣</span> <span class="card black">T♠</span>. The big blind bets the
pot, 40. Call, fold, or raise?

### Predict

<details class="drill-reveal">
<summary>Show the questions to ask</summary>

1. How much of the pot can you win with the low, and how much with the flush draw?
2. What does the pot-sized bet do to the price for each half?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-omaha-nut-low-turn-price" data-tab="ev" data-setup="0" href="../../?example=drill-omaha-nut-low-turn-price&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="variant.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="variant.ev.table">call and raise rows</span>.

### The engine's answer

{{#include ../examples/generated/drill-omaha-nut-low-turn-price.md}}

**Read it this way:** the hand has a large low share and a small high share. Calling is
profitable; raising is better because the extra money goes in while you hold the nut low draw.
The table reports 0.0% fold equity, so the raise's edge is entirely the called branch, not
folds. The 2+3 rule matters: both hole cards must play, and A2 plays.

**Paper check:** the call price is `40 / (80 + 40) = 33.3%`; the table's equity is 57.6%, so the
call clears it by a wide margin. The call EV is 29.1; the raise to 160 is 47.2. The raise wins
more because the extra chips go in while the low draw is live and the opponent's range is
value-heavy; with 0.0% fold equity, do not attribute the edge to folds.

> **Fundamentals lens —** The nut low draw is worth continuing. Call at least.
>
> **Intermediate lens —** The low is the bigger half of your equity here; the flush draw is a
> bonus.
>
> **Advanced lens —** A raise can win the high half outright and charge a worse low draw.
>
> **Pro lens —** Against a player who never folds, the raise is thinner; the call becomes the
> safer line.

**Concept:** [Omaha Hi-Lo strategy: scoop, quarter, counterfeit](../part-5-format-strategy/omaha-strategy.md).

## Drill 2: nut low on a paired board

**Variant:** Omaha Hi-Lo, pot-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card red">A♥</span> <span class="card red">2♥</span>
<span class="card black">K♠</span> <span class="card black">Q♠</span>.
**Board:** <span class="card black">3♣</span> <span class="card red">4♦</span>
<span class="card red">5♥</span> <span class="card black">5♠</span>
<span class="card red">J♦</span>. The big blind bets 80. Call, fold, or raise?

### Predict

<details class="drill-reveal">
<summary>Show the questions to ask</summary>

1. Who wins the high half?
2. If the low is split, what share of the pot does a call actually win?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-omaha-low-only-paired-board" data-tab="ev" data-setup="0" href="../../?example=drill-omaha-low-only-paired-board&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">Equity</span> first and read the
   high and low shares.
3. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span> and press
   <span class="ui" data-control="variant.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="variant.ev.table">call with the raise rows</span>.

### The engine's answer

{{#include ../examples/generated/drill-omaha-low-only-paired-board.md}}

**Read it this way:** the hero wins only a quarter of the pot. The opponent takes the high half
and ties the low, so the call needs more than the 25% share it actually wins. Every raise loses
more. This is the quartering trap in its purest form.

**Paper check:** the call price is `80 / (200 + 80) = 28.6%`; the table's equity is 25.0%, so
the call is short by 3.6 points. The call EV is −10.0 and the intervals are 0.00 because the
hands and the board are fixed. The quarter is real; the price is not met.

> **Fundamentals lens —** The nut low is not the whole pot. If the high is lost and the low is
> shared, you win a quarter.
>
> **Intermediate lens —** Read the low share and the quartered column, not just the headline
> equity.
>
> **Advanced lens —** The paired board is a warning: it changes who can win the high half and
> makes quartering more likely.
>
> **Pro lens —** Against a range with weaker lows, the call improves; against this range, fold.

**Concept:** [Omaha Hi-Lo: the 2+3 rule, the low, and quartering](../part-2-games/omaha-hi-lo.md).

## Drill 3: quartering risk on the river

**Variant:** Omaha Hi-Lo, pot-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card red">A♦</span> <span class="card red">2♦</span>
<span class="card black">K♣</span> <span class="card black">Q♣</span>.
**Board:** <span class="card black">3♠</span> <span class="card red">4♥</span>
<span class="card black">5♣</span> <span class="card black">J♠</span>
<span class="card red">J♦</span>. The big blind bets 100. Call, fold, or raise?

### Predict

<details class="drill-reveal">
<summary>Show the question to ask</summary>

1. If both players hold the nut low, what fraction of the pot does each one win?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-omaha-quartering-river-call" data-tab="ev" data-setup="0" href="../../?example=drill-omaha-quartering-river-call&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">Equity</span> and read the
   quartered column.
3. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span> and press
   <span class="ui" data-control="variant.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="variant.ev.table">call with fold</span>.

### The engine's answer

{{#include ../examples/generated/drill-omaha-quartering-river-call.md}}

**Read it this way:** both players hold the nut low. The opponent's ace-high or pair wins the
high half, and the low is split. The hero's quarter is worth 25% of the pot, but the call price
requires more than that. Folding is correct.

**Paper check:** the call price is `100 / (220 + 100) = 31.3%`; the hero's share is 25.0%, so
the call loses 6.3 points of equity. The call EV is −20.0. The 0.00 interval is a deterministic
sample: both hands and the board are fixed.

> **Fundamentals lens —** A quarter is not half. Count the high half too.
>
> **Intermediate lens —** Required equity is compared with the share you actually win, not with
> the strength of your low.
>
> **Advanced lens —** The river jack pair makes the high half decisive; before it, the call was
> closer.
>
> **Pro lens —** If the opponent can bluff this river, the call improves; the profile decides.

**Concept:** [Omaha Hi-Lo strategy: scoop, quarter, counterfeit](../part-5-format-strategy/omaha-strategy.md).
