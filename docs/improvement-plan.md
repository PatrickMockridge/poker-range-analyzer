# Improvement plan — Poker Range Analyzer (December 2026)

## Context

The third-party review at
[`reviews/2026-12-five-card-draw-ui-review.md`](reviews/2026-12-five-card-draw-ui-review.md)
tested the five-card draw workflow end to end on build `5fafb6e` with three simulated personas
(a draw specialist, a recreational player, and an accessibility/interface reviewer).

The review found a sound rules model, correct equity/EV blocking, and a usable draw setup, but
four trust problems: the recorded draw cannot be audited, the exact-draw control can record
something other than its label, the promised draw-count distribution is absent, and the book
contradicts the app (and itself) on draw rules. Accessibility state is mostly visual-only,
variant copy leaks between games, and several mobile controls are undersized.

This is a repair plan, not a rebuild. It orders the work so that **the app stops misreporting
what happened before anything else is polished**.

## Evidence base and limits

- Findings are the review's `D-01`–`D-25`. Selected screenshots and dumps are in
  `docs/reviews/artifacts/2026-12/five-card-draw/`.
- The review covered five-card draw. Findings that live in shared components (accessibility,
  mobile targets, readiness, performance, notation) are treated as app-wide where the defect
  is not draw-specific.
- A full demographic review of Hold'em and Omaha was **not** completed. This plan does not
  claim Hold'em/Omaha-specific coverage beyond what the shared surfaces revealed. New findings
  can be added under the same priority rules without changing the structure.

## Verdict snapshot

| Area                   | State                                                                 |
| ---------------------- | --------------------------------------------------------------------- |
| Rules, equity, EV math | Sound; keep                                                           |
| Draw action recording  | Works, but not auditable (P0)                                         |
| Exact-draw control     | Can record less than its label (P0)                                   |
| Composition            | Missing the promised draw-count distribution (P1)                     |
| Accessibility          | Reachable, but state changes are not announced (P1)                   |
| Variant copy           | Omaha text leaks into draw surfaces (P1)                              |
| Book/app consistency   | Two rule contradictions and Hold'em boilerplate in draw examples (P0) |
| Mobile and load        | Usable, but undersized targets and a blank no-JS screen (P1/P2)       |

## Priority definitions

- **P0 — trust.** The app records or displays something other than what happened, or the book
  teaches a rule the app contradicts. Fix first.
- **P1 — comprehension and access.** The task can be completed, but a user group is blocked,
  misled, or cannot verify the result.
- **P2 — polish and resilience.** Friction, consistency, and regression prevention.

Effort is **S** (≤1 day), **M** (2–4 days), **L** (5+ days) for one developer familiar with
the codebase.

## Coverage map

| Action                                                | Findings               | Effort |
| ----------------------------------------------------- | ---------------------- | ------ |
| P0-1 Draw audit trail and exact-draw truthfulness     | D-01, D-02             | L      |
| P0-2 Book rule consistency and variant-aware examples | D-08, D-09, D-11       | M      |
| P1-1 Draw-count distribution and warning              | D-03, D-10             | M      |
| P1-2 Draw-round announcements and focus               | D-04, D-05, D-07       | M      |
| P1-3 Replacement picker and control names             | D-06, D-20             | M      |
| P1-4 Readiness and selected-seat coherence            | D-12, D-13, D-14, D-25 | M      |
| P1-5 Variant-correct copy and controls                | D-15, D-16, D-17, D-18 | M      |
| P1-6 Mobile targets and draw-flow layout              | D-19, D-22, D-23, D-24 | S–M    |
| P1-7 No-JS message and load budget                    | D-21                   | M      |
| P2-1 Regression harness for the reviewed flows        | new                    | S–M    |

All 25 review findings are covered.

## P0 — Trust

### P0-1 · Make every draw action auditable (D-01, D-02)

**Surface.** `src/components/analyzer/VariantActionEntry.tsx` (draw branch, ~206–354),
`src/components/analyzer/VariantActionTimeline.tsx`, the hero/known-hand card panel, and the
draw action model.

**Change.**

1. Persist replacement provenance on every draw action: whether replacements were exact or
   sampled, and the resulting five cards (or enough data to reconstruct them).
2. Timeline row shows the exchange — discarded card(s) → received card(s) — and the provenance.
   Remove the unconditional `exact` badge; it currently appears whenever `discards` exists,
   including sampled draws (`VariantActionTimeline.tsx:142`).
3. Once a known-hand draw is committed, the hero/known-hand panel shows the resulting five
   cards. Offer a before/after view rather than replacing the starting hand silently.
4. Disable “Draw N with exact cards” until `replacements.length === N`. The current
   `exactReady = replacements.length === 0 || replacements.length === discards.length`
   (`VariantActionEntry.tsx:211`) enables a label that promises exact cards with none chosen.
   If zero chosen replacements is a valid intent, give it its own explicit control (“sample
   replacements”), not the exact label.
5. If selected discards do not match the clicked Draw N, show an inline, announced alert and
   record nothing. Do not silently drop the selection.

**Acceptance.**

- A known-hand Draw 1 with a chosen replacement shows the discarded card, the received card,
  and the resulting five-card hand.
- The exact control is disabled unless every replacement is chosen.
- No code path records a draw as `exact` when replacements were sampled.
- A discard/count mismatch produces a visible message and no action row.
- Tests cover: exact with zero replacements, partial replacements, full replacements, mismatch,
  and a sampled draw's badge.

### P0-2 · Make the book agree with itself and the app (D-08, D-09, D-11)

**Surface.** The generator behind `npm run book:numbers` (`scripts/book/numbers.mjs` and
`src/examples/`), `book/src/examples/generated/draw-*.md`,
`book/src/part-2-games/five-card-draw.md`, `book/src/reference/assumptions-and-limits.md`,
`book/src/part-5-format-strategy/draw-strategy.md`, the worked-draw chapter, and the app's draw
bucket mapping.

**Change.**

1. Make generated draw fragments variant-aware. They currently end with “Hold'em fold equity
   is the model's expected all-fold probability…” and carry no draw count, discards, or
   replacement context. Regenerate after the fix.
2. Choose one all-in-draw rule and state it once. The replay engine has all-in players draw —
   only folded players skip the draw round — and the game chapter agrees. The assumptions
   chapter says they are skipped. Correct the assumptions chapter to match the engine.
3. Choose one heads-up button rule. The engine and live example have the button post the small
   blind and act first predraw heads-up; `draw-strategy.md` says the button acts last predraw.
   Correct the strategy chapter with the heads-up exception.
4. Align the pair buckets. The app has two scales. The Composition tab maps a pair of queens or
   better to Value and jacks or lower to Medium; the EV response model maps any pair to Medium.
   The worked-draw chapter describes the response bucket but reads as if there were one shared
   scale. Document both scales, add a mapping table, and test each.

**Acceptance.**

- No generated draw fragment contains “Hold'em”.
- Draw fragments include draw count/discards and draw-specific fold-equity language.
- Both chapters state the same all-in and heads-up rules.
- One table maps app bucket → book term; a test pins the mapping.
- `npm run book:check` passes.

## P1 — Comprehension and access

### P1-1 · Show the draw-count distribution and stop the spurious warning (D-03, D-10)

**Surface.** `src/components/analyzer/VariantCompositionPanel.tsx` (draw branch),
`src/engine/belief/drawModel.ts` (`drawCountDistribution` already exists),
`src/engine/belief/conditioningDraw.ts`.

**Change.** Render the model-implied `P(draw k)` for `k = 0..5` in Composition, labelled by
count and percentage, and show the observed public count separately. The review promises this
distribution in `book/src/using-the-app/read-range-and-composition.md` and
`book/src/part-3-engine/composition.md`; the UI currently shows only value/medium/draw/air.
Suppress the “Post-draw sampling produced no hands” warning when the final hand is pinned and
sampling is unnecessary (`conditioningDraw.ts:393`); when sampling genuinely fails, explain
what the user can do.

**Acceptance.** A draw node shows six labelled bars that sum to 100%; observed counts are
visually distinct from model shares; the pinned stand-pat example shows no warning; a component
test covers both the distribution and the warning path.

### P1-2 · Announce and move focus on draw transitions (D-04, D-05, D-07)

**Surface.** `VariantActionEntry.tsx`, `VariantActionTimeline.tsx`, the app shell, and the
discard chips.

**Change.** Add one live region that announces the committed action, the new actor, the street,
and key results. After a commit, move focus to the new actor's heading or first control; today
focus stays on the previous “Draw N” button and a second Enter records an unintended draw. Give
discard chips `aria-pressed` (or `aria-checked`), a group label, and full card names rather
than compact codes. Tie the mismatch alert to P0-1.

**Acceptance.** A keyboard-only pass records the opponent's draw then the hero's draw with no
stray action; focus lands on the new actor; the accessibility tree exposes discard pressed
state; the live region contains the action within one interaction.

### P1-3 · Fix the replacement picker and control names (D-06, D-20)

**Surface.** The replacement picker, hero/seat remove buttons, and bet/raise inputs.

**Change.** Give the picker `role="dialog"`, `aria-modal`, a labelled heading, initial focus,
Escape handling, a focus trap, and focus return. Add arrow-key navigation across the 52 cards.
Give every remove button a unique name (“Remove ace of spades”) and give the bet/raise number
inputs accessible names. Today focus remains on `BODY`, all remove buttons are “Remove card”,
and the bet inputs are unnamed.

**Acceptance.** Opening the picker moves focus inside; Escape closes and returns focus; arrow
keys move within the grid; the accessibility tree has no duplicate “Remove card” names and no
unnamed inputs.

### P1-4 · Make readiness and selected-seat context agree (D-12, D-13, D-14, D-25)

**Surface.** `src/components/analyzer/VariantEvPanel.tsx` (`heroId = replay.toAct`),
`VariantEquityPanel.tsx`, `VariantRangePanel.tsx`, and the header phase chip.

**Change.** Derive one `nextActor` value and use it for Next action, EV readiness, equity
readiness, and the Range panel heading. At the start of a street `replay.toAct` is null while
Next action synthesises an actor, which produces “Next action: Opponent (BB) · postdraw” next
to “Record actions until it is a live player's turn.” While an action is pending, EV and
Equity should say whose action is pending rather than returning a bare number. Label the Range
panel with the seat it describes, and derive the header chip from the same street state.

**Acceptance.** At the start of postdraw, Next action, EV copy, Equity copy, Range heading, and
the phase chip all name the same actor and street; tests assert the consistency.

### P1-5 · Remove variant leaks and make controls truthful (D-15, D-16, D-17, D-18)

**Surface.** `src/components/analyzer/VariantRangePanel.tsx` (Omaha strings at ~325 and ~533),
the glossary and inline help, the fresh draw baseline, the seat count, and
`book/src/reference/range-notation.md`.

**Change.**

1. Gate the “Omaha Hi-Lo scores high and low…” copy by variant. Draw users currently see
   Omaha-only explanation.
2. Define posterior, prior, combos, “Carried”, and “Model” at the point of use, or link the
   glossary inline. The “Carried” badge on draw rows is also misleading because the draw count
   changes the posterior.
3. Name and explain the fresh draw baseline; it currently reads “Custom / choose a baseline…”
   and contains no four-flush or straight-draw rows.
4. Resolve the seat story: the analyzer says “2 of 10 players” while the simulator caps draw at
   five (`src/engine/variant/registry.ts`). Either cap draw at five or explain the difference
   in both places.
5. Make the notation reference match the draw editor. It promises Import, Export/copy, and
   Merge; the draw editor offers only a prefilled textarea and “Replace starting range.”

**Acceptance.** No Omaha strings appear in the draw DOM; jargon has an inline definition or
link; the baseline has a descriptive name and draw rows; the seat limit is consistent across
analyzer, simulator, and book; the notation doc and the draw editor offer the same operations.

### P1-6 · Fix mobile targets and draw-flow layout (D-19, D-22, D-23, D-24)

**Surface.** Mobile layout at 390×844, card/seat remove controls, draw-count buttons, discard
chips, tab strip, and inspector focus order.

**Change.** Raise interactive targets to at least 44×44 CSS pixels — current measurements
include 18×18 hero remove, 22×22 seat remove, 28px draw buttons, 32px discard chips, and 34px
game/tab buttons. Move the draw controls above the setup fold or add a compact sticky summary
of the current hand and draw state. Use suit glyphs consistently instead of compact discard
codes. Make DOM/focus order match visual order in the inspector.

**Acceptance.** Measured targets are ≥44px; the draw round is reachable without crossing all of
setup; discard labels match the card panel's notation; keyboard order follows the visual
layout.

### P1-7 · Explain the no-JS case and set a load budget (D-21)

**Surface.** `index.html`, the app bundle, and the book build.

**Change.** Add a `<noscript>` block explaining that the analyzer needs JavaScript and linking
the book. Set a JS/CSS and book-page budget, measure it, and reduce the 597KB JS bundle and the
354KB book page where practical. The app currently renders an empty body without JS; the book
renders.

**Acceptance.** `--no-js` shows an explanation and a working book link; the budgets are recorded
in the docs; a throttled load check runs in the review harness.

## P2 — Prevent regressions

### P2-1 · Turn the review harness into regression checks

**Surface.** `scripts/review/drive.mjs` and the existing Vitest suites.

**Change.** Keep the working draw-flow step fixtures as repeatable evidence scripts, and add
component tests for each P0/P1 acceptance above (exact/mismatch, distribution, readiness,
focus/announcements, names). The review's screenshots remain the baseline for manual
comparison.

**Acceptance.** `npm test` covers the draw exact/mismatch, distribution, readiness, and
accessibility-state contracts; `node scripts/review/drive.mjs` can reproduce the reviewed
draw flow on demand.

## Sequencing

1. **Milestone 1 — trust (P0-1, P0-2).** Exit when a draw record is auditable and the book and
   app state the same rules.
2. **Milestone 2 — comprehension and access (P1-1 to P1-4).** Exit when a keyboard-only user
   can complete and verify a draw, Composition shows the promised distribution, and readiness
   copy is coherent.
3. **Milestone 3 — variant, mobile, resilience (P1-5 to P1-7, P2-1).** Exit when draw surfaces
   contain no other-game copy, mobile targets pass, and the reviewed flows are covered by
   tests.

Each milestone ships as one reviewable change set. Do not start Milestone 2 before Milestone 1
because the audit trail changes the data that the accessibility and composition work displays.

## Decisions to lock before implementation

1. **Exact-draw interaction.** Recommended: disable “exact” until all replacements are chosen,
   and give the zero-replacement path its own “sample replacements” control. Alternative:
   an explicit exact mode that cannot commit a partial exchange. Do not keep the current
   ambiguous button.
2. **Draw seat cap.** Recommended: cap the analyzer at five seats for five-card draw, matching
   the simulator. Alternative: keep ten and explain the analyzer/simulator difference in both
   UIs and the book.
3. **Pair bucket mapping.** Recommended: document both app scales — Composition (queens or
   better = Value, jacks or lower = Medium) and the EV response model (any pair = Medium) — and
   pin both with tests. Alternative: unify the scales, which changes the belief model or the
   worked example's arithmetic.
4. **All-in draws and heads-up button order.** Recommended: follow the engine — all-in players
   still draw; heads-up the button posts the small blind and acts first predraw, then acts last
   from the draw round onward — and correct the book chapters. This avoids a model change.
5. **Distribution placement.** Recommended: Composition only, with the observed public count
   alongside it. The Range tab stays range-centric.

## Verification for the implementation pass

- `npm run typecheck`
- `npm test` including the new draw and accessibility tests
- `npm run book:check`
- `npx prettier --check docs/improvement-plan.md docs/README.md`
- Manual script: load “Pat flush, villain drawing three,” record the opponent draw, verify the
  exchange and resulting hand, check the Composition distribution, then check EV/Equity
  readiness at the start of postdraw.
- Keyboard-only script: complete the same draw without a mouse; confirm announcements and
  focus movement.
- Mobile screenshot at 390×844; measure the targets listed in P1-6.
- Capture before/after evidence with `node scripts/review/drive.mjs`.

## Out of scope

- Implementing any fix in this pass. This document is the plan.
- Re-running the abandoned multi-agent demographic review.
- Hold'em- and Omaha-specific findings beyond defects visible in shared components.
- Changing equity/EV mathematics, the belief model, or the simulator's rules.
- Deployment or committing anything.

## Related documents

- [Five-card draw UI review — December 2026](reviews/2026-12-five-card-draw-ui-review.md)
- [Developer documentation](README.md)
