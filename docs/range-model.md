# Range model

A range is a weighted set of hands. The analyzer distinguishes the **starting range** (the
prior) from the **posterior** (the range after an action). For the strategy explanation, see
the book's [Ranges, sizing, and the four buckets](https://patrickmockridge.github.io/poker-range-analyzer/book/part-1-foundations/ranges-and-buckets.html)
and [How ranges become beliefs](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/ranges-to-beliefs.html).

## Hold'em

- 1,326 two-card combinations, grouped into 169 classes.
- `RangeWeights` is a 169-element `Uint8Array` with weights 0–100.
- `src/engine/range.ts` handles grid mapping, class labels, clone/set/get, and weighted combo
  counts.
- `src/engine/notation.ts` parses and serializes Hold'em notation (`AA`, `AKs`, `A2s+`,
  `55-22`, `:50`).

## Omaha and 5-card draw

- Omaha has C(52,4) = 270,725 combinations; draw has C(52,5) = 2,598,960.
- `VariantRange` stores pattern entries (canonical rank pattern + optional suit shape +
  weight), legacy class entries, and exact combo pins.
- `expandVariantRange` converts entries to a sparse belief: `comboIds: Uint32Array`,
  `weights: Float32Array`. Overlapping patterns give a combo the highest matching weight;
  zero-weight patterns stay in the editable range but contribute no combos.
- `expandPattern` (`src/engine/variant/classes.ts`) expands a pattern through its rank
  multisets and suit shapes to the union of class combos; the parser stores patterns rather
  than expanding the editor into hundreds of concrete classes.
- Combinadic encoding lives in `src/engine/variant/combinadics.ts`.
- The active-combination limit is 250,000; larger ranges are rejected.
- Notation: `src/engine/variant/notation.ts`; presets: `src/engine/variant/presets.ts`.
- The class model (rank multiset + suit-shape partition) is in `src/engine/variant/classes.ts`.

The full user-facing notation reference is in the book:
[Range notation reference](https://patrickmockridge.github.io/poker-range-analyzer/book/reference/range-notation.html).

## Features and buckets

`src/engine/belief/features.ts` builds a cached Hold'em feature table for the visible board:
made category, pair/trips rank, kickers, draw shape and quality, and blockers. Hold'em
composition maps combinations to value, medium, draw/semi-bluff, and air/bluff.

Omaha computes features only for active sparse combos: constrained high hand, A–5 low, high
and low draw quality, and blockers (`omahaFeatures.ts`). Composition exposes high
value/medium/draw/air, low made/draw/none, and two-way hands.

Draw computes made category, pair/trips rank, flush/four-flush, straight-draw shape, and draw
quality (`drawFeatures.ts`). Composition exposes made/draw/air and the observed draw-count
distribution.

## Conditioning

`src/engine/belief/conditioning.ts` (Hold'em), `conditioningVariant.ts` (Omaha), and
`conditioningDraw.ts` (draw) apply the action source:

- **carry:** no reweighting;
- **model:** reweight by profile likelihood;
- **preset/chart:** replace with a frequency-weighted chart support (same taper as the Chart prior, scaled by the seat's stack-in-BB);
- **manual:** use a pinned posterior.

The model update is:

```
posteriorWeight(hand) = priorWeight(hand) × (1 − trust + trust × P(action | hand))
```

The absolute likelihood scale is preserved. Dead cards are removed before sampling. Each node
stores prior, posterior, likelihood, composition before/after, kept/dropped classes, and
warnings. Manual overrides are node-local.

## Computed priors

The default starting range is computed, not painted. `src/engine/range/priorModel.ts` builds a
chart-derived class order (`0.85 × chart inclusion + 0.15 × preflop percentile`), then position,
preflop role, and stack depth set a threshold and a smooth mix band. Strong classes are 100,
boundary classes receive partial weights, and weak classes are 0. Each source chart calibrates
the threshold so the computed breadth matches the existing chart at 100 BB. Stack depth shifts the
threshold and band slightly. The model is deterministic and labelled `model v1` in the UI; it is
a transparent baseline, not a solver.

Every seat stores one `PriorState` (`basis` in `model`, `chart`, `manual`, or `scenario`, plus
`action`, optional `vs`, `chartId`, and one `RangeValue` used only for manual/scenario).
Resolved weights are derived by `resolvePriorRange`; they are never stored next to the state.
The Chart basis is not a binary copy of notation: `deriveChartPrior` keeps the chart's exact
support, preserves authored `:NN` weights, and applies the same boundary taper as the model
(strongest classes full, weakest supported classes partial). Action-range Chart sources use the
same chart derivation. There is no binary Chart path. Changing basis preserves role, versus,
chart id, and manual weights in the single record; changing button, stack, blinds, or variant
re-derives the range without rewriting those inputs. Adding a seat receives a default computed
prior for its position. This is clause `L-PRIOR` and `L-ONE`.

## Coverage

`src/engine/coverage/` projects one range onto the next card through a single worker job for all
three games. The range is the selected action node's posterior when an action is selected, and
falls back to the current range otherwise. Hold'em evaluates all 1326 combos against each unseen
card with the existing feature table and reports improve, two pair+, pair+, strong draw, and air
shares. Omaha uses the Omaha feature model with deterministic stride sampling and reports high
two pair+, high pair+, two-way, low made, and high/low draw shares. Draw has no public board; its
coverage is the share of the range improved by each replacement card. Dead cards are split into
candidate blockers and range blockers, so the selected seat's known fixed hand is excluded from
candidate cards but does not zero its own range cells. The Coverage tab is a pure projection of
that one job result; sampled runs state their sample size.

## Profiles

`src/engine/belief/policy.ts` defines six profiles (`balanced`, `tight`, `lag`, `passive`,
`station`, `bluffy`) with per-bucket bet/fold/call/raise frequencies and size mixes. Bucket
order is [value, medium, draw, air]. Effective bet frequency boosts air by blockers and draws
by draw quality.

Profiles are assumptions, not GTO. The UI exposes all frequencies and the trust slider. For
the strategy discussion, see
[Profiles, trust, and the posterior](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/profiles-and-trust.html).

## Presets

- Hold'em: 14 ten-handed positional presets in `src/engine/presets.ts`
  (`UTG_open`, `BTN_open`, `BB_defend_vs_BTN`, `BB_3bet_vs_BTN`, ...).
- Omaha and draw: 28 namespaced presets in `src/engine/variant/presets.ts`
  (`omaha_*`, `draw_*`), covering the same positions and open/defend/3-bet actions.

Presets are playable baselines, not solved ranges. They supply the exact support and authored
weights for both the computed prior calibration and the frequency-weighted Chart source, and
remain available as an explicit starting-range choice.

## Blockers

Hold'em blockers are computed per combo in `features.ts`; Omaha and draw blockers are computed
in `variantBlockers.ts` / the draw feature model. Blockers affect:

- the air bet likelihood (`0.5 + blockerScore`);
- the interpretation of a posterior range;
- the EV of bluff candidates.

Blockers are arithmetic, not magic. The book's
[Bluffing](https://patrickmockridge.github.io/poker-range-analyzer/book/part-4-strategy/bluffing.html)
chapter shows the strategic use.
