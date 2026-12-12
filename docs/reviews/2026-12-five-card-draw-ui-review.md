# Five-card draw UI review — December 2026

## Scope and method

This is a focused review of the five-card draw interface in the Poker Range Analyzer, not a
review of the whole product. It covers game selection, setup, the draw round, the draw action
timeline, the Range and Composition tabs for draw, equity/EV readiness, the simulator draw
picker, and the draw chapters and manual.

- **Build:** `5fafb6e` (local production preview, Chromium, 1440×1000 and 390×844).
- **Reviewers:** a five-card draw specialist, a recreational draw player, and an
  accessibility/interface reviewer.
- **Evidence:** screenshots, DOM and accessibility-tree excerpts, and scripted route replays.
  Selected evidence is in [artifacts/2026-12/five-card-draw](artifacts/2026-12/five-card-draw).
- **Limit:** these are simulated expert personas, not interviews with real users. The
  accessibility review inspected the accessibility tree and keyboard order, not a physical
  screen reader.

## What works

- Switching to 5-card draw gives five hole-card slots, no board, fixed-limit defaults, and a
  draw-specific street sequence.
- Stand pat and Draw 1–5 record the public count; known-hand discards and replacement pickers
  are available; the Range tab supports draw pattern rows, presets, notation, and draw suit
  shapes.
- Equity and EV are correctly blocked before the draw, and the completed postdraw equity/EV
  results agree with the generated examples.
- Keyboard focus is visible, the inspector tabs have proper tab semantics, game/mode selectors
  use `aria-pressed`, and the composition rows carry text percentages.
- The simulator correctly caps draw tables at five seats and shows five hole cards with no
  board.

## Task scorecard

| Area                            | Verdict | Summary                                                                                    |
| ------------------------------- | ------- | ------------------------------------------------------------------------------------------ |
| Find and switch to draw; set up | Pass    | The game selector is clear; the fresh draw range is unexplained.                           |
| Reach and record the draw round | Partial | Recording works, but exact vs sampled is ambiguous and selections can be silently dropped. |
| Audit the recorded draw         | Fail    | The final five-card hand and exact replacements are not surfaced.                          |
| Read the Range tab              | Partial | Pattern rows work; draw users see Omaha-only copy and an irrelevant seat count.            |
| Read Composition                | Fail    | The promised draw-count distribution is absent; one warning is spurious.                   |
| Equity / EV readiness           | Partial | Blocking is correct, but the postdraw readiness copy contradicts the Next action panel.    |
| Simulator draw                  | Partial | Setup and seat cap are right; the in-hand draw picker was not reached in this review.      |
| Draw book and manual            | Fail    | Generated draw examples contain Hold'em boilerplate; two rule contradictions.              |
| Mobile                          | Partial | Layout stacks cleanly; several touch targets are undersized.                               |
| Keyboard / screen reader        | Partial | Reachable, but actor changes, discard state, and results are not announced.                |

## Findings

### P1 — blocks or misleads

**D-01 · The post-draw five-card hand and exact replacements are not surfaced.** After a
known-hand draw, the hero card panel still shows the starting hand, and the timeline shows
only the discarded card (for example `Draw 1 exact 2♦`). The replacement and the resulting
hand appear only indirectly in range rank shares. A draw player cannot audit the exchange.
Evidence: [postdraw-hand.png](artifacts/2026-12/five-card-draw/postdraw-hand.png),
`draw-missed-composition.png`.

**D-02 · The exact-draw control can record less than its label claims.** With discards
selected and no replacements chosen, “Draw N with exact cards” is enabled and records the
discards with sampled replacements. The separate “hidden replacements” button produces the
same action. If the selected discard count does not match the clicked Draw N button, the
selection is dropped without a warning. Evidence:
[discard-mismatch.png](artifacts/2026-12/five-card-draw/discard-mismatch.png),
`desktop-draw-exact-empty.png`.

**D-03 · Composition does not show the draw-count distribution the book promises.** The
Composition tab shows only value/medium/draw/air, kept/dropped, and warnings. The manual,
the composition chapter, and a draw drill all tell the user to read a draw-count
distribution. Evidence: [composition.png](artifacts/2026-12/five-card-draw/composition.png).

**D-04 · The draw-round actor changes without an announcement, and focus stays on the
previous count button.** After a draw is recorded, the draw round can switch from the
opponent to the hero while `document.activeElement` remains the previous “Draw N” button. A
second Enter records an unintended draw for the new actor. There is no live-region message.
Evidence: `desktop-draw-phase.png`, `steps-focus-after-draw.json`.

**D-05 · Discard selection has no accessible state, and mismatches are silently dropped.**
Discard chips use a visual `selected` class but no `aria-pressed` or `aria-checked`, no group
label, and a compact name such as “Ah”. Selecting one card and then clicking Draw 3 records a
count-only draw; the selection disappears without feedback. Evidence:
[discard-mismatch.png](artifacts/2026-12/five-card-draw/discard-mismatch.png),
`desktop-discard-partial.txt`.

**D-06 · The replacement card picker does not manage focus.** Opening a replacement picker
leaves focus on `BODY`; the dialog has no `aria-modal`, no initial focus, no Escape handling,
and the 52 card buttons have no arrow-key navigation. Evidence:
`desktop-replacement-dialog-visible.png`, `steps-dialog-rect.json`.

**D-07 · No live region announces action-line, draw-round, phase, or result changes.** The
only `aria-live` region in the app is the theme announcement. After a draw, phase change, or
equity/EV result, a screen-reader user gets no confirmation. Evidence:
`steps-aria-audit2.json`.

**D-08 · Generated draw example fragments contain Hold'em boilerplate.** The generated
`draw-pat-flush-value` and `draw-missed-flush-bluff` fragments end with “Hold'em fold equity
is the model's expected all-fold probability…” and contain no draw count, discards, or
replacement context. Evidence: `book/src/examples/generated/draw-*.md`.

**D-09 · The draw book contradicts itself on two rules.** `part-2-games/five-card-draw.md`
says all-in players still draw; `reference/assumptions-and-limits.md` says they are skipped
and treated as standing pat. `part-5-format-strategy/draw-strategy.md` says the button acts
last predraw; `reference/assumptions-and-limits.md` says the button posts the small blind and
acts first heads-up, which is what the live example shows. Evidence:
`draw-composition.png`.

### P2 — friction and inconsistency

**D-10 · Spurious “Post-draw sampling produced no hands” warning.** The warning appears on a
valid known-hand stand-pat example whose final hand is pinned. Evidence:
[composition.png](artifacts/2026-12/five-card-draw/composition.png).

**D-11 · Pair classification differs between app surfaces and the book.** The Composition tab
maps a pair of queens or better to Value and jacks or lower to Medium; the EV response model
maps any pair to Medium; the worked-draw chapter says “a pair to Medium” without distinguishing
the two scales. The same bucket labels therefore mean different things across the app and the
book. Evidence: `draw-composition.png`.

**D-12 · EV readiness contradicts the Next action panel at the start of postdraw.** Next action
names `Opponent (BB) · postdraw`, but EV says “Record actions until it is a live player's
turn” and Run EV is disabled. This is a disabled state, not a silent click; the contradiction
is the problem. Evidence: `ev-opponent-state.txt`.

**D-13 · Equity has no readiness cue while a postdraw action is pending.** Equity can be run
at `Opponent (BB) · postdraw` and returns a number without saying that the betting round is
unfinished. Evidence: `15-equity-run.png`.

**D-14 · The Range tab can describe the last actor while Next action names a different
player.** After the opponent's check, the Range panel is headed “Opponent 1 · range after
action” while Next action is “You · postdraw.” The selected seat is not obvious enough.
Evidence: `19-postdraw-betting.png`.

**D-15 · Draw jargon and source badges are unexplained at the point of use.** “Posterior,”
“prior,” “combos,” “Carried,” “Model,” and “Dropped more of / Kept more of” appear without a
local explanation. Draw rows are labelled “Carried” even though the draw count changes the
posterior. Evidence: `13-composition-tab.png`, `19-postdraw-betting.png`.

**D-16 · The notation reference promises controls the draw editor does not have.** The
reference says the Range tab has Import, Export/copy, and Merge; the draw editor offers only
a prefilled textarea and “Replace starting range.” Evidence: `fresh-draw-range.png`.

**D-17 · The fresh draw range is an unexplained “Custom” baseline.** The default range is
made-hand-heavy, contains no four-flush or straight-draw rows, and the preset selector reads
“Custom / choose a baseline…” without naming what the baseline is. Evidence:
[fresh range](artifacts/2026-12/five-card-draw/range-tab.png).

**D-18 · The draw analyzer reports “N of 10 players” while the simulator caps draw at five.**
The setup with the draw game selected shows “2 of 10 players”; the simulator says five-card
draw is capped at five seats. The difference is not explained. Evidence:
[range tab](artifacts/2026-12/five-card-draw/range-tab.png).

**D-19 · Touch targets are undersized.** At 390×844, hero-card remove buttons are 18×18,
seat remove 22×22, draw-count buttons 28px high, discard chips 32px, and game/tab buttons
34px. Evidence:
[mobile draw round](artifacts/2026-12/five-card-draw/mobile-draw-round.png).

**D-20 · Several controls lack unique accessible names.** Every hero/replacement remove
button is “Remove card”; bet and raise number inputs have no accessible name. Evidence:
`desktop-default.txt`, `desktop-draw-dom4.txt`.

**D-21 · The app is blank without JavaScript; the book is not.** `--no-js` on the app yields
an empty body; the book renders. The app has no `<noscript>` explanation. At 50 kbps the
354KB book failed a 15s load; the app ships a 597KB JS bundle. Evidence: `app-nojs.txt`,
`book-throttle.txt`.

### P3 — polish

- **D-22 · Mobile first screen buries the draw flow.** Setup occupies the first viewport;
  hole cards and draw controls are far below.
- **D-23 · Discard toggles use compact codes** while the card panel uses suit glyphs.
- **D-24 · Inspector tab focus order** jumps from the bottom of the left column back to the
  top-right tab strip.
- **D-25 · The header phase chip says “draw closed”** while Next action says postdraw.

## Corrections and non-findings

- The recreational report described “Run EV silently does nothing” on the opponent's turn.
  Replaying the state shows Run EV is **disabled**, not silently ignored. The real finding is
  the postdraw readiness contradiction (D-12).
- The draw specialist reported that inspecting another seat hides the draw entry. The
  screenshot shows the draw-round panel still present below the action line; the entry was
  off-screen, not removed. This is not a finding.
- The accessibility report's exact-button observation and the specialist's exact/hidden
  ambiguity are the same bug, recorded as D-02.

## Draw-specific fixes for the improvement plan

1. **Surface the exchange.** Show the exact replacements in the timeline and the resulting
   five-card hand in the hero/known-hand panel; distinguish `discards` from `exact final hand`.
2. **Make exact vs sampled truthful.** Disable “exact” until every replacement is chosen, or
   make “exact” a mode that cannot commit a partial exchange; give mismatched selections an
   alert instead of dropping them.
3. **Add the draw-count distribution.** Show the model-implied 0–5 mix in Composition and
   separate it from the observed public count; correct the book's “observed distribution”
   wording.
4. **Fix draw accessibility.** Announce actor/phase/result changes, move focus after a draw,
   expose discard selection with `aria-pressed` and a group label, manage focus in the
   replacement picker, and give every control a unique name.
5. **Fix the draw book.** Make generated draw fragments variant-aware, resolve the all-in and
   heads-up button contradictions, align the pair bucket mapping, and correct the notation
   reference's export/merge claim.
6. **Resolve the draw table-size story.** Either cap the analyzer at five seats or explain
   why the analyzer allows ten while the simulator caps at five.
7. **Remove the Omaha copy** from the draw Range tab and explain the fresh draw baseline.

## What was not tested

- Real draw players; the reviewers are simulated personas.
- A physical screen reader; the review used the accessibility tree and keyboard order.
- The simulator's in-hand draw picker (the review reached draw setup and dealing, not the
  picker itself).
- Real phones, Safari, Firefox, and assistive technology on those platforms.
- Exhaustive contrast measurement across all themes.
