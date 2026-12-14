# Assumptions and limits

The analyzer is a model. A model is useful when its assumptions are explicit. This page lists
the assumptions and limits that matter most for the book's conclusions.

## Ranges

- A starting range is a prior. The default is a chart-calibrated, frequency-weighted computation
  from position, role, and stack depth. A chart basis derives a frequency-weighted tapered range
  from the chart's exact support; a manual range or a scenario range can also supply the prior.
  The computed model is a transparent baseline, not a solver.
- Coverage is a projection of one range onto the next card. The range is the selected action
  node's posterior when an action is selected, otherwise the current range. All three games use
  one background coverage job. Hold'em is exact; Omaha and draw stride-sample the active range and
  report the sample size. Draw has no public board, so its coverage is a replacement-card
  improvement view. A seat's known fixed hand blocks candidate cards but is not removed from its
  own range.
- The posterior is conditioned on the recorded actions and the selected profiles.
- Each seat is conditioned on its own actions and the public cards. Beliefs are updated
  independently, not as a strategic equilibrium.
- Manual overrides are node-local. Editing earlier state can make a downstream override
  unreachable; the analyzer flags it rather than silently rewriting it.
- Folded players' unseen cards are ignored for removal. Only known cards (board, hero,
  exposed hands, exact draws) are removed.
- Sparse variant ranges are limited to 250,000 active combinations.

## Profiles

- The six built-in profiles are behavioral assumptions, not GTO outputs.
- The bucket frequencies are editable; the profile is a model of a player, not a fact.
- Fold probability comes from the profile bucket, not from the bet size. A larger bet does not
  fold more in the current model.
- Size mixes shape the likelihood of a specific size, but the EV model's fold probability is
  bucket-based.
- Omaha variant profiles map the richer high/low/two-way taxonomy onto the same four policy
  buckets. This is an approximation.
- Draw profiles use made/draw/air features and the observed draw-count distribution; the
  hidden replacements are sampled.

## Conditioning

- The model update is
  `posterior = prior × (1 − trust + trust × P(action | hand))`.
- This is **smoothed Bayes with omitted normalization**. The likelihood is not divided by the
  evidence. Normalized shares, composition, and sampling are scale-invariant; the displayed
  effective combo mass is not. An action that is unlikely for every hand reduces the range mass.
- Trust is a linear blend toward no update, not a temperature `L^β`. It is a user assumption,
  not a measure of model accuracy.
- Actions are conditioned sequentially against the other live players' current beliefs.
- The blocker score is computed for the acting player's candidate against the other live
  players' beliefs. Conditioning uses the range-wide `vsOpponent` table; `vsValue` is computed
  but unused in conditioning.
- Conditioning is computed synchronously on the main thread. The heavy feature tables and
  samplers run in WASM, but a very slow device may still see a brief hitch on draw-precise
  settings.

## Equity

- Equity is a showdown estimate. It does not include fold equity or future betting.
- Most runs are Monte Carlo. The reported 95% interval describes sampling noise, not model
  error.
- **The analyzer's Equity tab calls the side-pot equity engine, which is always Monte Carlo.**
  The standalone engine has an exact heads-up path (two players, at least three board cards,
  estimated evaluations at most 2,000,000), used by the outs tool and the benchmarks, but not by
  the tab.
- A 0.00pp interval can mean a deterministic sample: fixed hands on a complete board, or a fixed
  postdraw hand. It does not mean exact enumeration.
- Equity is computed against the current posterior range, not against the starting range.
- Omaha Hi-Lo settles high and low halves separately, including quartering.
- Side pots are settled per layer. A short stack can win the main pot and not the side pot.
- Odd chips follow one documented convention: the high half gets the odd chip; remaining ties
  break clockwise from the button. Room rules vary.
- Folded players' known cards are treated as dead when supplied.
- Draw equity is postdraw-only. Pre-draw equity would require simulating the draw and the
  second betting round.

## EV

- EV is a one-street showdown estimate. Opponents may fold or call; they do not raise.
- Future betting, implied odds, and multi-street planning are excluded.
- Fold probability is bucket-based, not size-based. The size comparison changes the pot math
  but not the opponent's response frequency in this version.
- For Hold'em, the **Fold equity** column is the model's expected all-fold probability. For
  variants, it is the sampled all-fold frequency. The EV identity uses the sampled all-fold
  probability; reconstructing the table from the displayed expected Fold equity can differ by a
  small amount.
- A call or check has no fold/called branch. The generated table renders those cells as —.
- Required equity for a call is `call / (pot before call + call)`.
- The EV is in chips from the decision point. It is not tournament equity.
- Omaha EV adds high and low shares; the total EV is a weighted combination.
- Draw EV is postdraw-only.
- The model does not include rake, ICM, straddles, or a BB ante.

## Multiway and side pots

- Every live player is sampled from their current range.
- Pot layers are built from contributions, folded dead money, and uncalled returns.
- A short all-in raise does not reopen the betting for players who have already acted.
- The one-street EV model does not include a re-raise by any player.
- The pooled confidence interval for sharded worker runs is an approximation.

## Rules conventions

- The analyzer supports 2–10 players; five-card draw is capped at five seats, matching the
  simulator.
- Blinds are 10/20 by default; the analyzer supports arbitrary positive blinds and an
  optional ante.
- Fixed-limit uses the small bet on preflop/predraw and flop, the big bet on
  turn/river/postdraw, and a default raise cap of four total bets.
- Pot-limit raises use `current bet + pot before the raise + amount to call`.
- Heads-up, the button posts the small blind and acts first preflop (or predraw in
  five-card draw). After the first betting round, the first live player to the left of the
  button acts first.
- Omaha Hi-Lo uses the A–5 low, 8-or-better, five distinct ranks, exactly 2 hole + 3 board.
- 5-card draw has no board; the draw count is public; all-in players still draw, and only
  folded players skip the draw round.
- The analyzer's fixed-limit raise-cap and odd-chip rules are one documented convention; room
  variations and heads-up exceptions are simplified.

## Engineering

- The numeric engine is Rust compiled to WebAssembly (`rust/poker-core`), with the committed
  package in `src/wasm/pkg`.
- The TypeScript engine is the oracle and fallback. Parity tests compare evaluators, RNG,
  equity, side pots, variant equity/EV, features, and the draw sampler.
- Equity and EV jobs run in a worker pool. Shards are deterministic, and results are merged
  with trial-weighted means and pooled confidence intervals.
- Conditioned beliefs are computed on the main thread; the heavy kernels run in WASM.
- The WASM package is fetched on load (about 100 KB gzipped). If instantiation fails, the app
  uses the TypeScript engine.
- `npm run build` does not build the book; `npm run build:all` or `npm run deploy` does.
- The book's generated fragments include a profile/trust sensitivity block for every worked
  example and a five-seed sweep for two of them. The sensitivity block is an assumption grid,
  not a probability distribution over opponents.
- Composition is computed deterministically from belief weights; it has no sampling interval.
  Equity is sampled and does have one.

## Using the book responsibly

The book teaches a way of thinking, not a set of guaranteed winning plays. The numbers are
estimates under stated assumptions. The assumptions can be wrong. The opponent can adjust. The
game can change. The edge comes from updating the model, not from treating it as an oracle.

If a conclusion in this book depends on a specific profile or trust level, the text says so.
If a conclusion survives a range of assumptions, that is a stronger claim. The sensitivity
tables in the worked examples are there to make that distinction visible.
