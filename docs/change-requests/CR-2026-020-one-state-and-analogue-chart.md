# CR-2026-020 — One state throughout and analogue Chart

| Field                | Value                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Class                | Major                                                                                                                                                                                                                                |
| Priority             | P0 (range truthfulness, one-state correctness, specification honesty)                                                                                                                                                                |
| Owner                | Engineering + poker model                                                                                                                                                                                                            |
| Independent verifier | Read-only review agent / peer; cannot be the implementer; release/rollback reviewer required                                                                                                                                         |
| Status               | Implemented locally; independent verification pending                                                                                                                                                                                |
| Findings             | Chart was binary 100/0 while Computed was analogue; source switches discarded inputs; coverage had parallel results/fallbacks and wrong node/fixed-hand zeros; spec audits did not check state ownership, purpose, or handler wiring |

## Problem and evidence

Selecting the Chart basis produced binary 100/0 weights because chart notation defaults every
hand to 100% (11 of 14 Hold'em charts carry no suffix; all 28 variant charts are binary), while
the computed basis used a smoothstep model. The UI presented them as peer sources without
explaining the category difference.

The adversarial review found the same concept represented by several parallel fields and
caches: `seat.prior` plus stored `startingRange`/`variantRange`; source switches that rebuilt a
prior from position and discarded role, versus, chart, and manual inputs; `ActionRecord` fields
`source`/`presetId`/`manualRange`/`manualVariantRange`; a Hold'em synchronous coverage memo,
worker job cell, local fallback state, and 2.5 s wall-clock timer; coverage computed from the
timeline instead of the selected action node; a fixed hand placed in candidate blockers that
zeroed its own range; a duplicate coverage table column; and `role="grid"` without a keyboard
model.

The specification enforced registration and strings, not purpose, visibility, transitions, or
state ownership: `U-DISPATCH` and `U-LOCAL` had no audit body, 16 draft controls declared
dispatches they never made, cancel controls declared `JOB_CANCELLED` while calling an imperative
client, and the manifest drifted (six tabs vs seven, 38 vs 42 constructors, ghost projection
names, phantom `card-picker.trigger`, duplicate families).

## Decisions

- **One canonical state per concept (`L-ONE`).** A seat has one `PriorState` (`basis`, `action`,
  `vs?`, `chartId`, `weights`); weights are derived by `resolvePriorRange`, never stored. An
  action has one `ActionRangeState` union (`carry | model | chart{presetId} | manual{RangeValue}`).
  Coverage has one worker job cell for all games; the simulator hand carries one `RangeValue`.
- **Chart is analogue.** `deriveChartPrior` keeps the chart's exact support, preserves authored
  `:NN` weights, and applies a boundary taper with the same mix semantics as the computed model.
  There is no binary Chart path. Action-range Chart sources use the same derivation.
- **Basis switches are field transitions.** Changing basis never discards role, versus, chart id,
  or manual weights; painting sets basis `manual`; choosing a chart sets basis `chart`.
- **Coverage is one selected-node job.** Selected action node's posterior is used when an action
  is selected, falling back to the current range; dead cards are split into candidate and range
  blockers so a seat's fixed hand blocks candidates but not its own range; metric is validated
  and reset per variant; the table has unique per-variant columns and table semantics; empty
  states and controls are honest; no wall-clock fallback races the worker.
- **Specification audits the state and the UI.** Added `L-ONE` and `U-PURPOSE`; `U-DISPATCH`
  now resolves JSX handlers through local functions, props, hooks, and component propagation
  with a Babel parser; `U-LOCAL` matches `LOCAL_CELLS` against every live `useState`/`useRef`
  in both directions; added multiplicity and projection audits and a `U-DISABLED` source check.

## Change

- Prior: `PriorState` + `resolvePriorRange`/`resolvePriorMeta`; removed stored resolved ranges;
  analogue Chart derivation; spot schema v3 with v1/v2 migration; scenario basis preserved;
  simulator seats use `RangeValue`; added seat position-aware defaults; structural edits derive
  instead of rewriting.
- Actions: `ActionRangeState` union; `SET_ACTION_RANGE` replaces source/manual actions; all
  conditioning engines, entry forms, timelines, scenarios, spot format, simulator review, and
  tests read the union; `rangeSourceOf` derives labels.
- Coverage: `CoverageDeadCards` split; `selfCards` in job config/protocol; selected-node
  selector (`selectCoverageNode`/`selectCoverageLabel`); one coverage job path in Hold'em and
  variants; table/grid semantics, per-variant columns and metrics, captions, accessible labels,
  metric reset, and fixed-hand tests.
- Spec/manifest: `intent.ts`, `localCells.ts`, `wiring.ts`; `U-PURPOSE`, `L-ONE`, real
  `U-DISPATCH`/`U-LOCAL`, multiplicity, projection, and `U-DISABLED` audits; corrected manifest
  drift; merged duplicate families (`sim.next-hand`, `sim.setup.toggle`, removed `edit-seat`,
  `policy.profile`, phantom card-picker and grid wrapper, split card-choose families and grid
  manual cells); command transitions for clipboard/download/theme/worker cancel/links.
- UI fixes: EV badge/copy keyed to the acting seat; Equity `±95% CI (pp)` header; profile
  assignment only in Hand setup; `formatShare` cleanup; display-mode/coverage table captions.
- Docs/book/CHANGELOG updated; clause count 51; 42 analyzer constructors; seven tabs; 4×13
  coverage grid wording; simulator computed-only prior stated.

## Surfaces

`src/state/{prior,rangeDefaults,analyzerReducer,analyzerSelectors,spotFormat}.ts`,
`src/engine/hand/{types,actionRange}.ts`, `src/engine/range/priorModel.ts`,
`src/engine/belief/conditioning*.ts`, `src/engine/coverage/*`, `src/engine/runJobs.ts`,
`src/workers/protocol.ts`, `src/sim/{types,machine,session,review,policy}.ts`,
`src/components/analyzer/*`, `src/components/sim/*`, `src/components/{RangeGrid,CardPicker,
HeroHandPicker,HandNotationInput,ThemeMenu,AppHeader}.tsx`, `src/App.tsx`,
`src/spec/{types,clauses,controls,intent,localCells,wiring,traceability.test}.ts`,
`docs/*`, `book/src/*`, `CHANGELOG.md`, and this CR.

## Acceptance

- Chart and Computed both produce partial frequencies with the same mix semantics; switching
  basis or source never loses role, versus, chart id, or manual weights.
- One prior record per seat, one action range union, one coverage job result; no stored resolved
  weights or local fallback result copies.
- `npm run verify` passes; spec audits reject a new parallel state field, an undeclared local
  cell, a duplicate purpose, and a wrong tab multiplicity.
- Fixed-hand coverage is non-zero and correct; selected-node coverage matches the selected
  action; coverage table headers are unique; cancel works for all games.
- Book and docs match the rendered seven tabs, 4×13 card grid, analogue Chart, one-state model,
  and computed-only simulator priors.

## Verification

```bash
npm run typecheck
npx vitest run src/spec src/state src/engine src/components/analyzer/CoveragePanel.test.tsx \
  src/components/analyzer/RangeInspector.test.tsx src/components/analyzer/VariantRangePanel.test.tsx \
  src/components/HeroHandPicker.test.tsx src/components/sim
npm run verify
npm run sim:smoke
npm run screenshots
```

## Rollback

Revert the CR commit. Spot schema v3 is additive over v2/v1 readers only in the forward
direction; export spots as v2/v1 before reverting if older app versions must read them. No server
or persistent store is involved.

## Notes

- `deriveChartPrior` is the single seam to replace with a checked-in solver-style chart-mix
  dataset later.
- The prior model remains deterministic (`model v1`) and is a baseline, not GTO.
- CR-2026-019's temporary synchronous coverage fallback is removed; coverage fails visibly with
  the job error instead of racing a second result.
