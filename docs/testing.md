# Testing and verification

## Vitest

`npm test` runs all `src/**/*.test.ts` files in a Node environment. The setup file
`src/wasm/setupTest.ts` initializes the committed WASM module synchronously and forces the
TypeScript engine by default; parity tests opt into WASM with `forceWasmEngine()`.

Coverage (`npm run test:coverage`) includes `src/engine/**`, excludes tests/bench/testing
helpers, and enforces thresholds of 85% statements/lines/functions and 80% branches. App-layer
code (state, examples, components, workers) is tested but not counted toward those engine
thresholds.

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
  generated-number determinism, book links/includes/images, display-only revealed cards.
- **Simulator:** seeded deals and draw replacements, street/phase transitions, all-in runouts,
  side-pot and hi/lo settlement, all-in draw turns, policy legality, style/difficulty
  differences, hidden-information fairness, sessions/rebuys, history persistence, and
  hidden/revealed review conversion.
- **State:** reducer actions, selectors, shared job config builders.

## Parity tests

`src/engine/wasm/*.test.ts` compare the TypeScript oracle and the WASM session adapters.
Assertions are exact or within `1e-12` for the same seed/config. Any Rust change must keep
these green before the committed package is updated.

## Generated book numbers

`src/examples/checks.test.ts` recomputes every worked-example table with fixed seeds/trials
and compares the rendered Markdown and JSON manifest with the committed files. A mismatch
means the engine, scenario, or rendering changed; run:

```bash
npm run book:numbers
```

The generator uses Vite's SSR loader (`scripts/book/numbers.mjs`), so no extra TypeScript
runner is needed. Tests use the TypeScript engine (forceTsEngine), and the generator runs
without a loaded WASM core, so both use the same oracle.

## Book checks

`src/examples/bookLinks.test.ts` scans `book/src/**/*.md`:

- every `data-example`/`?example=` id is a known scenario;
- every scenario is linked from the book;
- every `{{#include}}` target exists;
- every image reference exists;
- `SUMMARY.md` lists every chapter (except generated snippets).

`scripts/check-book.mjs` verifies the eight screenshots, their dimensions/hashes, the eight
generated tables, and `public/book/index.html`. It warns when the screenshot manifest's
`appTree` differs from `git rev-parse HEAD:src` or `src` is dirty. `scripts/check-docs.mjs`
verifies README/docs relative links and maps every deployed book URL back to a `book/src`
chapter.

## Browser smoke

A typical verification pass:

1. `npm run build:all && npm run preview` (app at `/`, book at `/book/`).
2. Load `/?example=holdem-aa-vs-kk`; check the header picker and Book link; run equity.
3. Load `?example=omaha-quartering`; run hi/lo equity; check high/low/quartered.
4. Load `?example=draw-missed-flush-bluff&tab=ev`; run EV.
5. Load `?example=does-not-exist`; check the error banner and that the app remains usable.
6. Open `/book/`; check navigation, search, a worked example's Open-in-analyzer link, and the
   generated tables.
7. Check the console for runtime errors.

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
