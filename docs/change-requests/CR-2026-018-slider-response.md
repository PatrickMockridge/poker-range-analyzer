# CR-2026-018 — Live slider responses and U-RESPONSE

| Field                | Value                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Class                | Normal                                                                                                                             |
| Priority             | P2 (UI truthfulness and specification enforcement)                                                                                 |
| Owner                | Engineering + UI                                                                                                                   |
| Independent verifier | Read-only review agent / peer; cannot be the implementer                                                                           |
| Status               | Implemented locally; independent verification pending                                                                              |
| Findings             | Paint-weight slider had no grid response; trust/frequency, variant pattern-weight, and simulator sliders had readout-only feedback |

## Problem and evidence

The paint-weight slider changed its readout and button highlight but did not change the 13×13
range grid until a later cell paint. The trust and sixteen frequency sliders changed only their
own readouts; the charts they drive were on other tabs. The variant pattern-weight slider updated
a row label and combo count but had no chart in the starting branch. The simulator bet/raise
sliders updated a confirm label only. The control specification proved registration and test
tags, but could not detect a slider whose rendered response never changes.

## Change

- Paint weight: selecting a cell previews the brush weight in the cell, swatch, and selected-cell
  readout. Clicking or dragging still commits the paint; the slider remains one `SET_BRUSH`
  transition.
- Policy: added a live response chart. Bars are raw profile frequencies; markers are the weight
  retained at the current trust (`1 − trust + trust × frequency`). Every trust and frequency
  slider updates it in place.
- Variant: added a starting-range rank-share chart driven by `sparseRankShares(expanded)`, with
  a per-pattern weight-bar fallback above 20k expanded combos so a large range does not pay a
  rank-share pass on every slider move. The pattern-weight slider updates either chart; the
  posterior branch keeps its own chart with a `data-mode`.
- Simulator: added pot/stack sizing charts for bet and raise; the draft sliders and quick-size
  buttons update them.
- Removed the unreachable legacy `PlayerPanel` slider.
- Added the `U-RESPONSE` clause and audit: every slider declares registered response targets,
  has at least one output/display target, and its witness test queries every target after moving
  the slider. A slider with more than one declared transition fails.

## Surfaces

`src/components/analyzer/RangeInspector.tsx`, `src/components/RangeGrid.tsx`,
`src/components/analyzer/PolicyEditor.tsx`, `src/components/analyzer/VariantRangePanel.tsx`,
`src/components/sim/SimHeroControls.tsx`, `src/styles/app.css`, `src/spec/types.ts`,
`src/spec/controls.ts`, `src/spec/clauses.ts`, `src/spec/traceability.test.ts`, component tests,
`src/components/PlayerPanel.tsx` (deleted), `docs/state-management.md`, `docs/testing.md`, the
three app-manual chapters, `CHANGELOG.md`, screenshots, and this CR.

## Acceptance

- Each of the six live slider families changes a rendered chart/grid/readout in the same
  interaction; stateful tests assert it.
- The paint slider previews but does not dispatch paint on every input event.
- `U-RESPONSE` fails when a slider lacks a response target or a witness query.
- No new reducer actions, math/model changes, chart library, or palette.
- `npm run verify` passes; screenshots remain exactly eight.

## Verification

```bash
npx vitest run src/spec
npx vitest run src/components/analyzer/RangeInspector.test.tsx \
  src/components/analyzer/PolicyEditor.test.tsx \
  src/components/analyzer/VariantRangePanel.test.tsx \
  src/components/RangeGrid.test.tsx \
  src/components/sim/SimHeroControls.test.tsx
npm run verify
npm run sim:smoke
npm run screenshots
```

Independent verifier must move each slider in the running app, confirm the declared response
changes, inspect the policy and sizing charts in coal and light themes, and confirm the paint
slider commits only on a cell gesture.

## Rollback

Revert the CR commit. No data, schema, server, or persistent format is involved. Removing the
chart components, restoring `PlayerPanel.tsx` if desired, and reverting the spec rows restores
the previous UI.

## Notes

- `U-RESPONSE` is structural: the audit proves declared/queried targets; the stateful tests are
  the behavioral witness.
- Facing fold/call/raise frequencies are normalized by the reducer, so one slider may adjust the
  other two; the response chart uses the normalized props.
- The legacy panel is deleted because it was unreachable and its slider had no live response.
