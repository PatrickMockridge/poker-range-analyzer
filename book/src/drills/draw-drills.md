# 5-card draw drills

Three one-decision spots after the draw. The public draw count is information: it changes what
the opponent's range can contain and how often a bet should be called.

## Drill 1: two pair against a two-card draw

**Variant:** 5-card draw, fixed-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">J♠</span> <span class="card black">J♥</span>
<span class="card black">7♣</span> <span class="card black">7♦</span>
<span class="card black">2♠</span>. You stand pat. The big blind draws two and checks.
Bet or check?

### Predict

<details class="drill-reveal">
<summary>Show the two questions to ask</summary>

1. What does a two-card draw suggest about the opponent's range?
2. How often will that range fold to a bet, and what calls?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-draw-pat-two-pair-value" data-tab="ev" data-setup="0" href="../../?example=drill-draw-pat-two-pair-value&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="variant.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="variant.ev.table">check with bet</span>.

### The engine's answer

{{#include ../examples/generated/drill-draw-pat-two-pair-value.md}}

**Read it this way:** the bet is better than checking, but the margin comes from fold equity.
When the opponent calls, the bet is worse than checking, because two pair is often beaten by a
hand that draws two and calls. The fix against a caller is to bet less often, not bigger—the
fixed-limit size is fixed.

> **Fundamentals lens —** Two pair is strong after the draw. Bet for value.
>
> **Intermediate lens —** A two-card draw is often a big pair or a strong draw. The called EV
> tells you what happens when it connects.
>
> **Advanced lens —** This is a thin value bet, not a slam dunk. The fold equity is doing much
> of the work.
>
> **Pro lens —** Against a station who never folds a pair, checking may be better; rerun with
> that profile.

**Concept:** [5-card draw strategy: pat hands, draws, and the draw round](../part-5-format-strategy/draw-strategy.md).

## Drill 2: pair against a three-card draw

**Variant:** 5-card draw, fixed-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">9♠</span> <span class="card black">9♥</span>
<span class="card black">K♣</span> <span class="card black">5♦</span>
<span class="card black">2♠</span>. The big blind draws three and checks. Bet or check?

### Predict

<details class="drill-reveal">
<summary>Show the question to ask</summary>

1. A three-card draw is usually a pair or a draw. How often does it call a bet?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-draw-pair-vs-three-card-draw" data-tab="ev" data-setup="0" href="../../?example=drill-draw-pair-vs-three-card-draw&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">Composition</span> and read the
   draw-count note.
3. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span> and press
   <span class="ui" data-control="variant.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="variant.ev.table">check with bet</span>.

### The engine's answer

{{#include ../examples/generated/drill-draw-pair-vs-three-card-draw.md}}

**Read it this way:** the bet is slightly better than checking, again because the opponent folds
often. The pair is only moderately ahead when called. The three-card draw count is the clue: the
range contains many unimproved hands.

> **Fundamentals lens —** A pair is worth a bet after the draw.
>
> **Intermediate lens —** Check the draw count; three cards means more air in the range.
>
> **Advanced lens —** Thin value depends on the fold frequency. The profile supplies it.
>
> **Pro lens —** If the opponent only draws three with strong hands, the bet loses its edge.

**Concept:** [5-card draw strategy: pat hands, draws, and the draw round](../part-5-format-strategy/draw-strategy.md).

## Drill 3: bluff-catching a two-card draw

**Variant:** 5-card draw, fixed-limit. **Spot:** BTN vs BB, 1,000 stacks, blinds 10/20.
**Your hand:** <span class="card black">9♠</span> <span class="card black">9♥</span>
<span class="card black">A♣</span> <span class="card black">K♦</span>
<span class="card black">2♠</span>. You stand pat. The big blind draws two and bets.
Call, fold, or raise?

### Predict

<details class="drill-reveal">
<summary>Show the two questions to ask</summary>

1. What is the price, and what share of the pot does a call win against this range?
2. Can a raise win often enough to beat calling?

</details>

### Do it in the app

1. <a class="open-in-analyzer" data-example="drill-draw-bluffcatch-two-card-draw" data-tab="ev" data-setup="0" href="../../?example=drill-draw-bluffcatch-two-card-draw&amp;tab=ev&amp;setup=0">Open this drill in the analyzer ↗</a>
2. Open <span class="ui" data-control="analyzer.inspector.tab">EV</span>.
3. Press <span class="ui" data-control="variant.ev.run">Run EV</span>.
4. Compare <span class="ui out" data-output="variant.ev.table">fold, call, and raise</span>.

### The engine's answer

{{#include ../examples/generated/drill-draw-bluffcatch-two-card-draw.md}}

**Read it this way:** the call is almost exactly break-even at this seed: the required equity is
25% and the hand wins about 24.5%. Raising is better here because the opponent folds often. The
interval on the call is wider than the margin, so the honest summary is "call is a coin flip,
fold is fine, raise if the opponent can fold."

> **Fundamentals lens —** You have a pair. Calling is close; folding is not a blunder.
>
> **Intermediate lens —** Compare equity with required equity; a 0.5-point gap is inside the
> noise.
>
> **Advanced lens —** The raise is a bluff with a pair, not a value raise. Fold equity is the
> reason it wins.
>
> **Pro lens —** The decision depends on the opponent's betting frequency, which the profile
> approximates. Change the profile and rerun before trusting the ranking.

**Concept:** [5-card draw strategy: pat hands, draws, and the draw round](../part-5-format-strategy/draw-strategy.md).
