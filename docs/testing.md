# Testing and verification

## Vitest

`npm test` runs two Vitest projects:

- **node** — `src/**/*.test.ts` in a Node environment (reducers, laws, workers, audits);
- **dom** — `src/**/*.test.tsx` in jsdom with Testing Library (one suite per live component).

The setup file `src/wasm/setupTest.ts` initializes the committed WASM module synchronously and
forces the TypeScript engine by default; parity tests opt into WASM with `forceWasmEngine()`.
`src/test/setupDom.ts` adds jest-dom, cleans up renders, and stubs Worker/clipboard/confirm.

Coverage (`npm run test:coverage`) includes `src/engine/**`, `src/state/**`, `src/sim/**`,
`src/workers/**`, and `src/hooks/**`; `src/components/**` is measured report-only. Glob-keyed
thresholds are 85/80 for engine and simulator, 90/85 for state and workers, and 85/80 for hooks.
`scripts` also provide `npm run test:ui`, `npm run test:laws`, and `npm run test:spec`.

## State specification and conformance

[State management](state-management.md) defines 51 clauses (λ, simulator, π, UI/meta). The
registry in `src/spec/` is executable:

- `clauses.ts` maps each clause to statements, invariants, and test locators;
- `controls.ts` maps every live control/output family to its projection, actions/local cell,
  clauses, and test; `intent.ts` adds purpose, visibility, and justification for every
  interactive family; `localCells.ts` declares every non-reducer `useState`/`useRef` cell;
- `wiring.ts` parses live JSX/TSX to resolve handlers through local functions, props, hooks, and
  component propagation for the `U-DISPATCH` and `U-DISABLED` audits;
- `traceability.test.ts` checks doc headings ↔ clauses, manifest ↔ source attributes, manifest ↔
  `control: <id>` tests, action tuples ↔ declared dispatches/tests, one-state invariants,
  multiplicity, projections, declared local cells, and live-tree reachability;
- `docstrings.test.ts` checks `@spec`/`@control` tags and the purity scan;
- law suites cover reducer determinism, rejection-as-identity, folds, nonce, projection, chip and
  card conservation, merge commutativity/associativity, fake-worker interleavings, and the
  async reification harness (`src/state/reification.test.ts`).

Run `npm run test:spec` after changing state, a control, or a clause.

## What the suite covers

- **Replay and legality:** 2–10 players, blinds, button, heads-up order, street closure,
  short all-in raises, pot-limit maxima, fixed-limit raise caps, side-pot layers, chip
  conservation.
- **Variants:** Omaha 2+3 evaluation, A–5 8-or-better low, wheel, counterfeiting, no-low
  boards, paired lows; draw order, draw counts, exact discards/replacements, collisions, deck
  exhaustion, all-in skipping; hi/lo settlement, scoops, quartering, odd chips.
- **Ranges:** combinadic round-trips, class expansion, notation parsing, preset compilation,
  sparse range limits, dead-card filtering, blockers, trust updates.
- **Beliefs:** Hold'em/Omaha/draw features, conditioning direction, draw-count conditioning,
  sampled post-draw beliefs.
- **Equity/EV:** fixed-hand fixtures, side pots, required equity, high/low shares, candidate
  actions, variant EV.
- **WASM parity:** evaluators, RNG, equity, side pots, variant equity/EV, feature tables, draw
  features, post-draw sampler.
- **Workers:** protocol conversions, shard planning, seed derivation, merge functions, pooled
  intervals, progress/cancel.
- **Book scenarios:** compile/replay, card collisions, URL parsing, reducer load/nonce,
  generated-number determinism, book links/includes/images, display-only revealed cards, and
  the `bookMath.test.ts` arithmetic identities the math chapters quote.
- **Simulator:** seeded deals and draw replacements, street/phase transitions, all-in runouts,
  side-pot and hi/lo settlement, all-in draw turns, policy legality, style/difficulty
  differences, hidden-information fairness, sessions/rebuys, history persistence, and
  hidden/revealed review conversion.
- **State:** reducer actions, selectors, job reducer, shared job config builders.
- **Laws and conformance:** seeded reducer laws (determinism, rejection identity, fold, nonce,
  well-formedness), simulator card/chip/phase laws, merge order-independence, worker protocol
  interleavings and stale-message guards, the reification harness, and the λ/π traceability and
  docstring audits.
- **UI controls:** every live slider, button, selector, display, and output family renders from
  a canonical fixture, asserts its projection, and dispatches the declared action/local
  transition (169 grid cells, 52 card buttons, 16 frequency sliders, draw counts 0–5, and the
  variant pattern builder rows). Every slider also has a `U-RESPONSE` witness: the test moves
  the slider and asserts a rendered chart, grid, or readout change, not just a callback.

## Parity tests

`src/engine/wasm/*.test.ts` compare the TypeScript oracle and the WASM session adapters.
Assertions are exact or within `1e-12` for the same seed/config. Any Rust change must keep
these green before the committed package is updated.

## Generated book numbers

`src/examples/checks.test.ts` recomputes every scenario table with fixed seeds/trials and
compares the rendered Markdown and JSON manifest with the committed files. It also asserts that
every drill has a pending hero decision and a non-empty EV table, that all eight worked examples
have a sensitivity block (four `ev`, four `fixed`), that two scenarios have five seed-sweep rows,
and that non-aggressive rows render `—` for the fold/called branches. A mismatch means the
engine, scenario, or rendering changed; run:

```bash
npm run book:numbers
```

The generator uses Vite's SSR loader (`scripts/book/numbers.mjs`), so no extra TypeScript
runner is needed. Tests use the TypeScript engine (forceTsEngine), and the generator runs
without a loaded WASM core, so both use the same oracle.

`src/examples/bookMath.test.ts` reads the committed `example-numbers.json` and asserts the
arithmetic the book derives: equity shares sum to 1, chips sum to the pot, `requiredEquity =
call/(pot+call)`, aggressive EV equals `q·foldPayoff + (1−q)·calledEv` with the sampled all-fold
frequency, call EV agrees with the independent equity run within sampling noise, CIs are
non-negative (and near-zero for fixed complete-board hands), sensitivity is present where
required, and the pinned worked-example numbers match.

## Book checks

`src/examples/bookLinks.test.ts` scans `book/src/**/*.md`:

- every `data-example`/`?example=` id is a known scenario;
- every scenario is linked from the book;
- every `{{#include}}` target exists;
- every image reference exists;
- `SUMMARY.md` lists every chapter (except generated snippets), including the nine `math/`
  chapters and the formula sheet;
- every control citation uses a known `src/spec/controls.ts` id and `class="ui"`;
- all 166 interactive control families are cited in `book/src/using-the-app/`;
- deep links carry a valid tab/setup/mode and mirror them in the static href, with no seed.

`scripts/check-book.mjs` verifies the nine screenshots, their dimensions/hashes, the generated
tables (expected set derived from `example-numbers.json`), and `public/book/index.html`. It warns
when the screenshot manifest's `appTree` differs from `git rev-parse HEAD:src` or `src` is
dirty. `scripts/check-docs.mjs` verifies README/docs relative links and maps every deployed book
URL back to a `book/src` chapter.

## Statistical notebooks

Part XI has a separate verification ladder. Python is **not** in required CI; the committed
artifacts are.

- `python3 -m unittest discover -s notebooks/tests -t .` runs the pure-Python parity and model
  tests. `test_parity.py` checks the evaluator (including all `C(52,5)` scores by hash),
  combo/class mapping, ranges, feature tables, profiles, and exact equity against committed
  engine fixtures. `test_model.py` checks EV branch identities against `example-numbers.json`,
  the toy Bayes numbers, statistics, data schemas, and Sankey conservation.
- `scripts/notebooks/parity-fixtures.mjs` regenerates `notebooks/tests/fixtures/engine-parity.json`
  from the real engine. `src/notebooks/parityFixtures.test.ts` runs in Vitest and fails if the
  fixture is stale, so an engine change cannot silently invalidate the Python model.
- `scripts/check-notebooks.mjs` is Node-only and runs inside `book:check` and therefore
  `npm run verify`/CI. It verifies the manifest hashes for sources, library, data, fixture,
  figures, findings, HTML, and source copies; SUMMARY coverage; generated includes and figure
  references; alt text; no external scripts/stylesheets; artifact sizes; and the built
  `public/book` copies when present. It fails if a notebook source or data file changed without a
  rebuild, and it requires each shelf chapter's `Book home` block, `Lab prompts` section, and
  Part I lab-map backlink. `src/examples/bookLinks.test.ts` checks that the Part I gateway links
  all eight notebooks and that Part I/Refresher notebook links resolve.
- `npm run notebooks:check` is the local pre-release gate: rebuild data and notebooks, run the
  Python tests, then require no diff in the committed artifacts. Run it on the pinned Python
  stack from `notebooks/requirements.txt` before committing notebook changes.

Committed hashes are tamper-evidence, not cross-machine byte reproducibility. See
[Statistical notebooks](notebooks.md) for the model scope and failure modes.

## Theme and accessibility audits

- `src/styles/theme.test.ts` parses the four `[data-theme]` blocks in `src/styles/app.css` and
  checks required-token completeness, that every consumed `var(--token)` is defined, that raw
  hex stays inside token declarations, and WCAG contrast for text, controls, cards, suits,
  range steps, seats, and composition colors.
- `src/theme/theme.test.ts` covers system resolution, storage defaults/corruption, and parity
  between the inline boot script in `index.html` and the theme module.
- `src/components/ThemeMenu.test.tsx` covers the Appearance trigger, option selection,
  persistence, and keyboard movement.
- Seat and composition palettes are validated per surface with the dataviz palette validator
  during implementation. Dark sets are checked against `#161614`, `#10241b`, and `#0a0a0a`;
  Ivory against `#fbf9f3`. The app always labels seat and composition series, so identity is
  never color-alone.

## Browser smoke

A typical verification pass:

1. `npm run build:all && npm run preview` (app at `/`, book at `/book/`).
2. Open Appearance; select Midnight, Ivory, Club, and High contrast in turn. Check text,
   cards, suits, felt, focus rings, and console errors. Set Match system and confirm live
   switching and persistence across reload with no flash.
3. Keyboard the Appearance menu: open, arrow, select, Escape, focus returns.
4. Load `/?example=holdem-aa-vs-kk`; check the grouped picker (Worked examples / Drills) and
   the Open in book link; run equity. Switch the persistent Game selector to Omaha Hi-Lo and
   back to Hold'em; confirm the selector stays visible with the setup panel collapsed and that a
   populated hand prompts before clearing.
5. Load `?example=omaha-quartering`; run hi/lo equity; check high/low/quartered.
6. Select a seat's starting range on the Omaha Range tab: drag a pattern slider to 0 and back
   (the row must stay in place), add a pattern, and remove one; check exact-hand chips.
7. Load `?example=draw-missed-flush-bluff&tab=ev`; run EV.
8. Load `?example=does-not-exist`; check the error banner and that the app remains usable.
9. Open `/book/`; check Parts I–X, the Refresher, and Reference in the sidebar. Open a Part I
   leak chapter and follow a deep link; open a Part II math chapter and check that its formulas
   and decision tree render as text.
10. From Part III, follow a manual step and confirm the tab/setup land where the step says.
11. Open a drill; confirm `?example=<drill-id>&tab=ev&setup=0` loads and the answer matches the
    generated include. Check the simulator link opens `?mode=sim`.
12. Click all seven inspector tabs; confirm the question changes and arrow keys move tabs.
13. Run equity and EV; confirm the headline agrees with the leader/best row and flags a close
    EV margin.
14. Confirm existing chapter URLs still work (`part-1-foundations/...`, `examples/...`).
15. Check the console for runtime errors and the network panel for external font requests.

The screenshot script is itself a headless smoke test: it loads eight scenarios, switches
tabs, runs equity/EV for two shots, and fails if a scenario or panel does not render.

`npm run sim:smoke` builds on the same preview + headless Chromium pattern. It deals a seeded
two-seat Hold'em hand, auto-plays it, reviews it hidden and revealed, starts a short-stack draw
hand to force the draw round, reviews it, and checks that both hands appear in history. It
fails on missing actions, leaked cards in hidden review, or console errors. Run it after
`npm run build`.

## Deploy verification

After `npm run deploy`, wait for the GitHub Pages build to finish (`gh api
repos/PatrickMockridge/poker-range-analyzer/pages/builds/latest`), then load the live app,
`/book/`, a chapter, and a one-click example.
