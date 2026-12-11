# Poker Range Analyzer

A client-side poker tool built around one idea: **a range is a belief, and every action
updates it.** Replay a hand action by action and see what each bet, check, call, raise,
draw, or fold implies about every player's range — including value, medium hands,
semi-bluffs/draws, and air with blockers — then run side-pot-aware equity, fold equity,
and EV.

Supports **2–10 players** in three games:

| Game          | Hole cards | Board           | Default betting | Split pot                   |
| ------------- | ---------- | --------------- | --------------- | --------------------------- |
| Texas Hold'em | 2          | flop/turn/river | No-limit        | No                          |
| Omaha Hi-Lo   | 4          | flop/turn/river | Pot-limit       | High + A–5 low, 8-or-better |
| 5-card draw   | 5          | none            | Fixed-limit     | No                          |

Each hand can use no-limit, pot-limit, or fixed-limit betting. Replay enforces pot-limit
maxima and fixed-limit bet sizes and raise caps.

## Run it

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build && npm run preview
```

The production build in `dist/` is static and uses a relative base, so it can be served
from any path.

## Game rules modeled

### Texas Hold'em

Two hole cards, a five-card community board dealt 3/1/1, best five-card hand. The
original analyzer behavior and 169-class range grid are unchanged.

### Omaha Hi-Lo

Four hole cards and a five-card board dealt 3/1/1. **Exactly two hole cards and exactly
three board cards** make the hand. The pot splits between:

- the best high hand;
- the best A–5 low hand that is **8-or-better**, with five distinct ranks.

If no qualifying low exists, high takes the whole layer. Ties split within each half, so
scooping, three-quarters, and **quartering** (for example, tying low while another player
wins high) are all represented. Side pots settle per layer; a short all-in player can win
one half of the main pot and nothing from a side pot. Integer showdown previews give the
odd chip to the high half and break remaining ties clockwise from the button; Monte Carlo
equity uses fractional shares.

### 5-card draw

Five hole cards, no community board. The streets are **pre-draw betting → draw exchange →
post-draw betting → showdown**.

- Each live, non-all-in player records a public draw count: stand pat or draw 1–5.
- For your hand (or any known hand), exact discards and replacements can be entered.
  Known discards are dead; replacements must be collision-free.
- All-in players are skipped in the draw and treated as standing pat.
- Hidden discards/replacements are sampled by the draw model. The public draw count
  conditions the range first; the sampled post-draw hands then condition later actions.
- Ten players × five cards leaves two cards, so a draw can exhaust the deck; the replay
  and engine surface this instead of running away with rejected trials.

## How the analyzer works

### 1. Hand replay

Set the game, players, stacks, blinds/ante, button, and betting structure. Record folds,
checks, bets, calls, raises, and draws with amounts; add flop/turn/river cards or draw
counts. The action list is replayed from scratch on every edit to derive turn order, legal
actions, round closure, all-ins, pot layers, and returns.

Basic action legality is enforced (out of turn, check facing a bet, raise below the
minimum, call above the stack, acting after folding/all-in, betting during the draw).
Short all-in raises do not reopen betting. Pot-limit raises use
`currentBet + potBefore + toCall`. Fixed-limit rounds use the small bet on
preflop/predraw and flop, the big bet on turn/river/postdraw, and a configurable raise cap
(default four total bets).

### 2. Ranges become action-conditioned beliefs

Each seat starts with a range. Hold'em uses the familiar **13×13 grid of 169 classes** and
dense 1,326 per-combo beliefs. Omaha and 5-card draw use a **sparse N-card range**:

- C(52,4) = 270,725 Omaha combos; C(52,5) = 2,598,960 draw combos.
- Beliefs are stored only for active combos using a combinadic codec, so memory stays
  bounded even with ten players.
- A class is a rank multiset plus a suit-shape partition, e.g. `AAKK · 2,2` or
  `AAK72 · 4,1`. The Range tab lists classes with weight sliders and accepts notation.

Every action has a **source**:

- **Carry** — no reweighting. The default for the first betting round.
- **Model** — reweight the current belief by how likely each hand is to take that action
  under the selected betting profile.
- **Chart** — replace the range with a positional preset.
- **Pinned (manual)** — paste notation or pin the posterior classes for that action.

The model update keeps absolute likelihood scale, so an action removes range mass:

```
posteriorWeight(hand) = priorWeight(hand) × (1 − trust + trust × P(action | hand))
```

With `trust = 100%` the action applies fully; with `trust = 0%` the prior is untouched.
The Composition tab shows the before/after mix. Manual overrides remain node-local.

### 3. Hand features and buckets

For Hold'em, a cached feature table evaluates every two-card combo on the visible board.
Omaha computes features only for active sparse combos: constrained high hand, A–5 low,
high and low draw quality, and blockers. Draw computes made category, pair/trips rank,
flush/four-flush, straight-draw shape, and draw quality.

The four policy buckets remain **value**, **medium**, **draw / semi-bluff**, and
**air / bluff**. Omaha exposes a richer composition (high value/medium/draw/air, low
made/draw/none, two-way hands) while mapping those states onto the same four editable
policy buckets. Draw exposes made/draw/air plus the observed draw-count distribution.

### 4. Betting profiles and the draw model

A profile sets, per bucket, how often the player bets when checked to and how often they
fold/call/raise facing a bet. Size mixes shape the likelihood of a specific bet size. Air
with blockers and strong draws are more likely to be bet — that is how semi-bluff and
bluff portions appear without example-specific rules.

Built-ins: Balanced, Tight, Loose-aggressive, Passive, Calling station, Bluffy. The
Profile tab edits frequencies and the trust slider. **These are assumptions, not GTO
outputs.**

The draw model adds:

- `P(draw k | hand features)` for the public draw count, with a small floor and a
  draw-tendency adjustment;
- a canonical keep strategy (pat hands stand pat, trips/two pair/pair and draws keep
  their core, the rest keep the highest cards);
- sampled hidden replacements after the keep.

Post-draw beliefs are therefore **Monte Carlo samples** of the modelled draw process, not
an exact enumeration. Exact hero/known-hand draws are pinned instead.

### 5. Equity and side pots

Every live player is sampled from their current posterior. Hold'em evaluates best-five
from two hole + five board. Omaha evaluates exactly two hole + three board for both high
and the 8-or-better low, then settles each layer half/half. Draw evaluates five-card hands,
with no board.

Without an all-in, this is ordinary range equity for the current pot. With all-ins,
contributions settle into layers: main pot, side pots, folded dead money, and uncalled
returns. Executions show per-player equity, high/low shares, scoop and quartering
frequencies, chips, 95% CI, and trials.

Post-draw draw equity samples the final five-card beliefs. Pre-draw draw equity is not
shown; it needs a joint draw simulation before the second betting round.

### 6. Fold equity and EV

At a live decision, the EV tab samples hands from every live range, samples each
opponent's fold/call response from their profile, rebuilds side pots for the response
subset, runs out the board, and averages the acting player's net chips. Omaha shares
include high and low halves. Candidates include fold, check, call, and several bet/raise
sizes plus all-in; fixed-limit offers only the fixed size, and pot-limit clamps to the
legal maximum.

Reports include EV, 95% CI, fold equity, fold EV, called EV, required equity for calls,
and high/low showdown shares. Required equity for a call is
`call / (pot before call + call)`, where the pot before the call includes the opponent's
bet.

The model is one-street: **no future betting and no re-raises**. For 5-card draw, EV is
available **after the draw only**; pre-draw EV would need the draw plus a second betting
round, so the tab explains that instead of showing a misleading number.

## Range notation

Hold'em keeps the existing two-card notation (`AA`, `AKs`, `A2s+`, `55-22`, `:50`).

Omaha uses four rank slots with `*` wildcards, optional suit tags, and a weight:

```
AA**        pair of aces plus any two cards
A2**        an ace, a deuce, plus any two
AA-99**     pair intervals
AKQJ/ds     double-suited (2+2)
AKQJ/rainbow, AKK*/211, 4/31 tags
AsKsQsJs    exact four-card pin
```

5-card draw uses five slots:

```
AAK**            pair of aces, a king, plus any two
AKQJ9/flush      five-card flush by ranks
A234*/4flush     four-flush
AAKQ*/221        two-suited shape
AsKsQsJs9s       exact five-card pin
```

Ranges that expand past the active-combo budget are rejected with an error rather than
silently exhausting memory.

## UI walkthrough

1. **Hand setup** — game, betting structure, players, stacks, blinds, button, starting
   ranges, profiles. Changing the game clears incompatible actions, hole cards, and ranges
   after confirmation.
2. **Your hole cards** — 2, 4, or 5 slots depending on the game. Known cards are removed
   from every opponent range.
3. **Board** — Hold'em/Omaha flop/turn/river. Draw has no board.
4. **Action line** — click any action to inspect what it implied. Draw rows show the
   public count and any exact cards. Each row shows the source and a composition bar.
5. **Next action / draw round** — only legal controls for the player to act. The draw
   round records 0–5 and, for a known hand, exact discards and replacements.
6. **Inspector tabs**
   - **Range** — Hold'em grid or the variant class list/notation/presets; posterior rank
     classes; source switching and manual pinning.
   - **Composition** — high/low or made/draw/air bars, kept/dropped classes, warnings.
   - **Profile** — per-seat profile and frequencies, trust.
   - **Equity** — variant-aware side-pot equity, including hi/lo shares and quartering.
   - **EV** — candidate EV, fold equity, required equity, high/low shares.
   - **Pots** — contributions, settled layers, uncalled returns, dead chips.

Plain terms: a **range** is the set of hands a player can hold with a weight. A
**posterior** is the range after the recorded action under the selected profile. A
**profile** says how often that player takes each action with each hand type — an
assumption, not a solver.

## Presets

Hold'em keeps its original 14 ten-handed positional charts; their IDs and labels are
unchanged. Omaha Hi-Lo and 5-card draw add namespaced presets (`omaha_UTG_open`,
`draw_BTN_open`, blind defend and 3-bet charts, etc.) covering the same ten-handed
positions with `UTG+1`/`MP+1` labels. Their notation is a playable baseline assumption,
not a solved range.

## Calculation engine (Rust/WASM)

The numeric engine is implemented in Rust and compiled to WebAssembly
(`rust/poker-core`, package committed at `src/wasm/pkg`). It covers the evaluators
(Hold'em, Omaha high/low, draw), the bit-exact sfc32/splitmix32 RNG, dense and sparse
sampling, Hold'em/side-pot/variant equity, candidate EV, Hold'em/Omaha/draw feature
tables, and the draw post-draw sampler. React, replay, legal actions, pot construction,
and range/preset text handling remain TypeScript.

- **TypeScript stays as the oracle and fallback.** If the WASM module cannot load, the
  app runs the original TypeScript engine. Parity tests compare both implementations:
  evaluators, RNG streams, equity/EV results with identical seeds, feature tables,
  conditioning features, and the draw posterior are asserted exactly (or within `1e-12`).
- **Sharded worker pool.** Each equity/EV hook uses up to
  `min(4, hardwareConcurrency - 1)` module workers. Jobs are split into deterministic,
  core-count-independent shards with derived seeds; results are merged with
  trial-weighted means and pooled confidence intervals in `src/workers/mergeResults.ts`.
- **No per-trial boundary cost.** WASM sessions are constructed once per shard and expose
  `step`/`done`/`finish`; only small result packets cross the boundary. Each worker owns
  its own WASM instance, so GitHub Pages needs no COOP/COEP headers.
- **Measured single-core speedups** (`npm run bench`, Node 22): `evaluate7`
  0.283 ms → 0.140 ms per 1,000 hands; 10-player preflop 5k trials 65 ms → 10 ms;
  6-player flop 5k trials 30.5 ms → 4.7 ms; Omaha Hi-Lo 3-player 400 trials
  27.6 ms → 8.5 ms. The browser pool adds further wall-clock parallelism.

Rebuild the committed package after changing Rust:

```bash
npm run wasm   # requires rustc, wasm32-unknown-unknown, wasm-pack, wasm-opt
```

`npm test`, `npm run build`, and `npm run deploy` use the committed package and do not
require Rust. `npm run bench` compares the TypeScript and WASM engines.

## Project layout

```
rust/poker-core/       Rust numeric engine (cdylib): cards, evaluators, RNG, sampling,
                       pot settlement, equity/EV sessions, feature tables, draw model
src/wasm/              committed wasm-pack output + browser/Node loaders
src/engine/wasm/       session adapters (step/done/finish) and parity tests
src/engine/hand/       hand state, positions, replay, betting structures, settlement,
                       known cards, pot layers
src/engine/belief/     Hold'em combo beliefs/features, Omaha features and composition,
                       draw features/model, variant conditioning
src/engine/equity/     Hold'em side-pot equity, sparse variant equity
src/engine/ev/         pot projection, candidate EV, variant candidate EV
src/engine/variant/    registry, combinadics, classes, sparse ranges, notation, presets
src/engine/            cards, evaluators (incl. Omaha high/low), ranges, notation,
                       legacy Hold'em equity, draws, pot odds, job runners
src/workers/           worker protocol, shard plan/merge, pooled client, thin worker
src/state/             analyzer reducer/selectors
src/components/analyzer/ setup, timelines, action/draw entry, inspector, variant range
                       editor, composition, profile, equity, EV, pots
src/components/        shared grid, cards, notation
```

Equity and EV jobs run in Web Workers with progress, cancellation, a reproducible base
seed, and deterministic shard seeds.

## Verification

- `npm test` — **370 tests** covering:
  - Hold'em replay/order/legality for 2–10 players, street closure, short all-in raises,
    chip conservation;
  - fixed-limit raise caps and pot-limit maxima;
  - draw order, draw counts, exact discards/replacements, deck and card collisions;
  - Omaha constrained high (2 hole + 3 board), A–5 8-or-better low, wheel,
    counterfeiting, no-low boards, paired lows;
  - hi/lo settlement splits, scoops, quartering, odd chips, side pots;
  - combinadic round-trips for 4- and 5-card spaces, class expansion, notation parsing,
    preset compilation, sparse range caps;
  - sparse belief sampling, dead-card filtering, trust updates, blockers;
  - Omaha and draw features, directional conditioning, draw-count conditioning, sampled
    post-draw beliefs;
  - variant equity/EV fixtures, hi/lo shares, required equity, fixed hands and ranges;
  - WASM/TypeScript parity for evaluators, RNG, equity, side pots, Omaha/draw equity,
    EVs, feature tables, draw features, and the post-draw sampler;
  - shard planning, seed derivation, result merging, and pooled confidence intervals;
  - worker protocol conversions, job progress/cancel, reducer variant state.
- Browser checks: Omaha full flow (4 hole cards, PL sizing, posterior, hi/lo equity,
  quartering stats, EV), 5-card draw flow (draw counts, exact hero draw, post-draw
  equity/EV), game switching, preset persistence, Hold'em fixed-limit, and production
  build/worker loading with the sharded WASM pool.
- `npm run build` emits the app, worker chunk, and hashed wasm asset for static
  deployment.

## Deployment

Published at **https://patrickmockridge.github.io/poker-range-analyzer/** from the
`gh-pages` branch.

```bash
npm run deploy
```

The script builds `dist/` and pushes it to `gh-pages` with `gh-pages`. `public/.nojekyll`
is copied into the build so GitHub serves the Vite assets untouched.

## Limitations

- Profiles are assumptions, not GTO. The trust slider and manual pinning are the escape
  hatches.
- Omaha variant profiles map the richer high/low/two-way taxonomy onto the same four
  policy buckets; this is an approximation.
- Omaha bucket percentiles and draw post-draw beliefs are sampled. Trial/sample counts and
  95% intervals are shown.
- Sharded runs merge per-shard statistics; the pooled 95% interval is an approximation.
  Exact heads-up equity jobs run on one worker and are not sharded.
- Conditioned beliefs are still computed synchronously on the main thread; the heavy
  feature-table, Omaha/draw feature, and post-draw sampling kernels run in WASM, but a
  very slow device may still see a frame hitch on draw-precise settings.
- The WASM package is fetched on load (~100 KB gzipped); if instantiation fails the app
  silently uses the TypeScript engine.
- Draw post-draw beliefs and unknown replacements are Monte Carlo samples; the discard
  policy is a model assumption. Exact known draws are pinned.
- Pre-draw draw EV and pre-draw draw equity are disabled; both need a draw simulation and
  the second betting round.
- Each seat is conditioned on its own actions and public cards; beliefs are updated
  independently, not as a strategic equilibrium.
- EV is one-street with no future betting and fold/call responses only. Re-raises,
  implied odds, and multi-street planning are excluded.
- Fold probability comes from the profile bucket; bet size changes the pot math but not
  the response frequency in this version.
- Fixed-limit raise-cap and odd-chip rules are one documented convention; room variations
  and heads-up exceptions are simplified. No ICM, straddles, or BB ante.
- Folded players' unseen cards are ignored for removal.
- Manual overrides are node-local; editing earlier state can make downstream overrides
  unreachable, which is flagged rather than silently rewritten.
- Variant equity/EV are Monte Carlo; trial counts and CIs are always shown.
