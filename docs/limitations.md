# Limitations

## Model assumptions

- **Computed priors are a heuristic baseline, not GTO.** The computed opening range uses a
  chart-calibrated class order, threshold, and mix band. It is deterministic and transparent, but
  it is not a solver output. The Chart basis derives a tapered frequency-weighted range from a
  chart's support; Manual editing is the escape hatch for an explicit range.
- **Profiles are assumptions, not GTO.** The six built-in profiles are behavioral archetypes.
  The trust slider and manual range pinning are the escape hatches.
- **Independent beliefs.** Each seat is conditioned on its own actions and public cards; the
  beliefs are not a strategic equilibrium.
- **One-street EV.** Opponents fold or call; there are no re-raises, future streets, implied
  odds, or multi-street planning.
- **Bucket-based fold probability.** Bet size changes the pot math but not the opponent's fold
  probability in this version.
- **No ICM, straddles, or BB ante.** EV is chip EV.
- **Folded players' unseen cards are ignored** for removal. Only known cards are removed.
- **Manual overrides are node-local.** Editing earlier state can make downstream overrides
  unreachable; the app flags it rather than silently rewriting.

## Coverage

- Hold'em coverage is exact over the 1326 combos and the unseen cards for the next street.
- Omaha coverage stride-samples the active range (default 2,000 combos) and reports the sample
  size; it is a projection over that sample, not over every possible hand.
- Draw coverage is a replacement-card improvement view. There is no public board in 5-card draw,
  so the 52-card grid answers "which replacement card improves this range?", not "which board
  card comes next?".
- Coverage excludes board cards, known fixed/revealed hands, and discards/replacements from
  candidate cards. The selected seat's own fixed hand is treated as its range, not as a range
  blocker. Folded players' unseen cards are ignored, consistent with the rest of the model.
- The strong/pair/draw/air shares use the existing made-hand categories; a "strong draw" is a
  flush draw, open-ended straight draw, or double gutshot. Top-pair and overpair are folded into
  the pair share.

## Equity and EV

- Monte Carlo results have sampling error; the 95% interval describes that error, not model
  error.
- Sharded runs merge per-shard statistics; the pooled interval is an approximation.
- Exact heads-up equity is not sharded.
- Draw equity and EV are postdraw-only; pre-draw would require simulating the draw and the
  second betting round.
- Omaha variant profiles map the richer high/low/two-way taxonomy onto the same four policy
  buckets; this is an approximation.
- Omaha bucket percentiles and draw post-draw beliefs are sampled.
- Variant ranges are capped at 250,000 active combinations. A full Omaha range is 270,725 and a
  full draw range is 2,598,960, so neither fits under the cap; the pattern editor's suit-shape
  rows may also cover only part of the space.
- Fixed-limit raise-cap and odd-chip rules are one documented convention; room variations and
  heads-up exceptions are simplified.

## Simulator

- **Engine-driven, not GTO.** NPCs use the six behavioral profiles, conditioned ranges, and
  the one-street equity/EV kernels. Difficulty changes information and noise, not a solver.
- **Simulator starting ranges are computed model priors.** Each hand starts seats from the
  default `PriorState` model basis (never a hand-painted or saved chart override).
- **One-street decisions.** Advanced/pro estimate fold equity; they do not plan future
  streets, re-raises, or ICM.
- **Five-card draw is 5-max in the simulator** because the engine treats discards as dead and
  does not reshuffle. Larger draw tables need an engine change.
- **All-in runouts** settle from the pre-dealt board. The review action line stops at the final
  action, while the board shows the full runout.
- **Cash-game sessions** auto-rebuy a busted seat to its starting stack; there is no tournament
  elimination or table breaking.
- **Hidden/revealed review.** `revealedHoleCards` is display-only and never becomes a belief
  pin. Exact hidden draw exchanges stay hidden even when the final five cards are revealed.
- **Synchronous decisions.** Pro decisions use small trial budgets on the main thread; a very
  slow device may see a short hitch.
- **History** is stored in this browser only. Incognito skips new saves; there is no server
  sync.

See [Hand simulator](simulator.md) for the policy design and review mapping.

## UI and performance

- Conditioned beliefs are computed synchronously on the main thread. The heavy kernels run in
  WASM, but a very slow device may see a frame hitch on draw-precise settings.
- The WASM package is fetched on load (~100 KB gzipped); if instantiation fails, the app uses
  the TypeScript engine.
- Changing earlier state can invalidate downstream manual overrides; the UI flags them.
- The book example loader accepts only bundled scenario ids; arbitrary state is not
  serialized into URLs. Simulated-hand reviews are loaded through the same compiled scenario
  path and are also not serialized into URLs.

## Statistical notebooks

Part XI is a separate pure-Python teaching model, not the app. It is Hold'em only, one-street,
river-grid for EV, and uses equal-contribution multiway equity without side pots. It has no
re-raises, future streets, ICM, or equilibrium. Its profile tables are ported from the app, but
its Monte Carlo numbers, bucket-level Bayes flow, and figures are labelled "notebook model · not
an analyzer run." See [Statistical notebooks](notebooks.md).

## Rules conventions

- Supports 2–10 players.
- Fixed-limit defaults: small bet = big blind, big bet = 2× big blind, raise cap 4.
- Pot-limit raises use `currentBet + potBefore + toCall`.
- Short all-in raises do not reopen betting.
- Heads-up button posts the small blind and acts first preflop.
- Omaha Hi-Lo: A–5 low, 8-or-better, five distinct ranks, exactly 2 hole + 3 board.
- Draw: all-in players still take their draw turn; folded seats are skipped. Deck exhaustion is
  surfaced. The simulator caps draw tables at five seats because there is no reshuffle.

For the poker-facing discussion, see the book's
[Assumptions and limits](https://patrickmockridge.github.io/poker-range-analyzer/book/reference/assumptions-and-limits.html)
page and [Advanced to pro](https://patrickmockridge.github.io/poker-range-analyzer/book/part-6-tiers/advanced-pro.html).
