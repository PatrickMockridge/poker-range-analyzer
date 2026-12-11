# Games

Three formats are implemented in `src/engine/variant/registry.ts`:

| id               | Label                     | Hole | Board | Default structure | Hi/Lo | Draw |
| ---------------- | ------------------------- | ---- | ----- | ----------------- | ----- | ---- |
| `holdem`         | Texas Hold'em             | 2    | 3/1/1 | no-limit          | no    | no   |
| `omaha-hilo`     | Omaha Hi-Lo (8-or-better) | 4    | 3/1/1 | pot-limit         | yes   | no   |
| `five-card-draw` | 5-Card Draw               | 5    | none  | fixed-limit       | no    | yes  |

All support 2–10 players and switchable betting structures. Poker explanations and strategy
live in the book:

- [Texas Hold'em rules](https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/texas-holdem.html)
- [Omaha Hi-Lo rules](https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/omaha-hi-lo.html)
- [5-card draw rules](https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/five-card-draw.html)
- [Comparison](https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/executive-summary.html)

## Texas Hold'em

- Two hole cards; best five of two hole + five board.
- Board dealt flop/turn/river.
- Evaluator: `src/engine/evaluator.ts`, packed five-card scores.
- Equity: `src/engine/equity/sidePotEquity.ts`.
- Starting ranges: dense 169-class weights and 1,326 per-combo beliefs.

## Omaha Hi-Lo

- Four hole cards.
- **Exactly two hole + exactly three board** for both high and low.
- Low: A–5, 8-or-better, five distinct ranks, ace low; wheel A2345 is best.
- No qualifying low: high takes the layer.
- Ties split within a half, so scooping, three-quarters, and quartering are represented.
- Evaluator: `src/engine/evaluatorOmaha.ts`; sparse ranges via `src/engine/variant/`.
- Equity: `src/engine/equity/variantEquity.ts`.
- Pot-limit raises use `current bet + pot before + to call`.

Settlement details:

- Each side-pot layer is split half/half when a low qualifies.
- Odd chips: high half gets the odd chip; remaining ties break clockwise from the button.
- Monte Carlo equity uses fractional shares.

## 5-card draw

- Five hole cards; no board.
- Streets: predraw betting → draw exchange → postdraw betting → showdown.
- Public draw count 0–5; exact discards/replacements can be recorded for known hands.
- Hidden replacements are sampled by the draw model.
- All-in players still take their draw turn; only folded seats skip the draw.
- The simulator caps draw tables at five seats because the engine has no reshuffle; deck exhaustion is surfaced.
- Evaluator: `src/engine/evaluator.ts`; draw features/model in `src/engine/belief/draw*.ts`.
- Equity/EV are postdraw-only.

## Betting rules

`src/engine/hand/betting.ts` and `src/engine/hand/replay.ts` enforce:

- no-limit, pot-limit, and fixed-limit;
- pot-limit maximum `currentBet + potBefore + toCall`;
- fixed-limit small bet on preflop/predraw and flop, big bet on turn/river/postdraw,
  default raise cap 4;
- short all-in raises do not reopen betting;
- heads-up button posts the small blind and acts first preflop;
- draw order, exact draw card collisions, and all-in draw turns.

The simulator reuses these rules through `src/sim/machine.ts`; see [Hand simulator](simulator.md).

The conventions are documented in [Limitations](limitations.md) and the book's
[assumptions page](https://patrickmockridge.github.io/poker-range-analyzer/book/reference/assumptions-and-limits.html).
