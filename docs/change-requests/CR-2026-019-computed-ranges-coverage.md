# CR-2026-019 — Computed ranges and coverage

| Field                | Value                                                                                                                         |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Class                | Major                                                                                                                         |
| Priority             | P1 (range-model truthfulness and the app's stated purpose)                                                                    |
| Owner                | Engineering + poker model                                                                                                     |
| Independent verifier | Read-only review agent / peer; cannot be the implementer; release/rollback reviewer required                                  |
| Status               | Implemented locally; independent verification pending                                                                         |
| Findings             | Opening ranges were hand-authored binary charts; added seats ignored position; the update ignored position; no board coverage |

## Problem and evidence

The app described itself as a range analyser but its entry point was a hand-authored prior. A
fresh BTN_open grid had 98 non-empty classes, all at weight 100, zero partial classes, and 642
combos. The posterior update produced weighted ranges only after an action, and its support was
restricted to the prior. Added Hold'em seats ignored position, and the policy likelihood ignored
position and stack. There was no per-card board coverage view.

## Decisions

- **Computed, chart-calibrated prior.** A chart-derived class order (`0.85 × chart inclusion +
0.15 × preflop percentile`) plus a position/role/stack threshold and mix band. Charts calibrate
  breadth and remain the Chart source. This is a transparent baseline, not a solver.
- **Computed by default, painting as override.** Computed / Chart / Manual are explicit prior
  sources; painting or importing switches to Manual.
- **Coverage in all three games.** Hold'em exact; Omaha sampled in a worker; draw is a
  replacement-card improvement view because there is no public board.
- **Persist provenance, not just weights.** Every seat carries a `PriorSpec`; structural edits
  re-resolve computed priors and preserve manual/chart/scenario priors.

## Change

- Added `src/engine/range/priorModel.ts` and the `PriorSpec` resolver in
  `src/state/rangeDefaults.ts`; the reducer re-resolves computed seats on seat/button/stack/blind/
  variant changes and on variant preset application.
- Added `L-PRIOR` and `U-COVERAGE`; registered the new controls/outputs and updated the book,
  docs, screenshots, and changelog.
- Added the Computed/Chart/Manual source controls, preflop-role selector, model summary, and
  Frequency/Share grid display.
- Added `src/engine/coverage/` for Hold'em, Omaha, and draw; added the `coverage` worker job,
  protocol config, `runCoverageJob`, and the Coverage tab.
- Bumped the spot schema to v2 with per-seat `prior`; v1 loads as manual.

## Surfaces

`src/engine/range/priorModel.ts`, `src/state/prior.ts`, `src/state/rangeDefaults.ts`,
`src/state/analyzerReducer.ts`, `src/state/spotFormat.ts`, `src/examples/scenario.ts`,
`src/sim/machine.ts`, `src/engine/coverage/*`, `src/workers/*`, `src/engine/runJobs.ts`,
`src/hooks/useEquityWorker.ts`, `src/components/analyzer/{RangeInspector,CoveragePanel,
HandSetupPanel,VariantRangePanel,VariantInspector,VariantApp}.tsx`, `src/components/RangeGrid.tsx`,
`src/App.tsx`, `src/styles/app.css`, `src/spec/*`, tests, docs, book, screenshots, and this CR.

## Acceptance

- A fresh app shows a mixed computed prior (partial classes present), with role/stack/threshold/
  band/combos/share visible.
- Changing button, stack, blinds, seat count, or variant re-resolves computed priors; manual and
  chart priors keep their weights; added seats are position-aware.
- The grid distinguishes inclusion weight from share of range.
- Coverage renders for Hold'em, Omaha, and draw; sampled results state used/total combos; draw
  states there is no public board; every card has a text/table view.
- `npm run verify`, `npm run sim:smoke`, and the screenshot check pass; the book renders.

## Verification

```bash
npx vitest run src/engine/range/priorModel.test.ts \
  src/state/computedPrior.laws.test.ts src/state/analyzerReducer.test.ts \
  src/state/rangeDefaults.test.ts src/state/spotFormat.test.ts src/engine/presets.test.ts
npx vitest run src/engine/coverage src/components/analyzer/CoveragePanel.test.tsx \
  src/components/analyzer/RangeInspector.test.tsx src/components/RangeGrid.test.tsx \
  src/components/analyzer/VariantRangePanel.test.tsx
npm run verify
npm run sim:smoke
npm run screenshots
```

The independent verifier must open a fresh app and confirm the mixed computed range, change the
role/stack/button and observe re-resolution, paint a manual override and switch back, and exercise
all three Coverage views. Confirm the sampled badges and the 9-screenshot manifest.

## Rollback

Revert the CR commit. The spot schema is additive: v2 files are readable by this version only.
To roll back safely, export spots as v1 or keep the old app available; reverting the app restores
the chart defaults and removes the Coverage tab. No server or persistent store is involved.

## Notes

- The prior model is deterministic and labelled `model v1`; it is a baseline, not GTO.
- Hold'em coverage is exact. Omaha/draw default to a 2,000-combo stride sample and report it.
  The Coverage tab also has a 500-combo synchronous fallback if the worker does not answer, so
  the view remains usable when workers are unavailable.
- The screenshot count changed from 8 to 9; `scripts/check-book.mjs` and the manifest were updated
  in the same change.
