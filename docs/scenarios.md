# Book scenarios and one-click examples

The book's worked examples are bundled scenarios. A URL such as `?example=omaha-quartering`
loads a validated definition into the analyzer. The app never serializes arbitrary analyzer
state into a URL; only known ids are accepted.

## Files

| File                               | Purpose                                         |
| ---------------------------------- | ----------------------------------------------- |
| `src/examples/types.ts`            | `ScenarioDefinition` v1 types                   |
| `src/examples/definitions/*.ts`    | The eight bundled scenarios                     |
| `src/examples/index.ts`            | Registry and id map                             |
| `src/examples/scenario.ts`         | Compiler, URL parsing, presentation overrides   |
| `src/examples/useExampleLoader.ts` | Mount-time load and picker loads                |
| `src/examples/checks.ts`           | Engine measurements and generated Markdown      |
| `src/examples/*.test.ts`           | Compiler, generated-number, and book-link tests |

## Schema (v1)

A scenario contains:

- `version: 1`, slug `id`, `title`, `blurb`;
- `variant` (`holdem`, `omaha-hilo`, `five-card-draw`);
- optional `betting`, `fixedLimit`, `trust`, `precision`;
- 2–10 `seats`: label, stack, built-in `profileId`, range notation, optional exact hole cards,
  optional display-only `revealedHoleCards` (used by simulated-hand review);
- `buttonSeatId`, `smallBlind`, `bigBlind`, optional `ante`;
- optional `board` (`flop`, `turn`, `river` as card strings);
- `actions`: street, seat, kind, amount/raiseTo, source (`carry`/`model`), optional draw
  details;
- optional `focus`: selected seat, 1-based action index, tab, grid mode, setup open.

v1 deliberately excludes manual per-combo pins and custom profile objects. Use built-in
profiles and notation. Add further fields behind a schema version bump.

`revealedHoleCards` is display-only: it is validated for card count and uniqueness, appears in
the seat strip, and is deliberately omitted from `toHandState`. It cannot be combined with
`holeCards` on the same seat. Simulated-hand reviews use it so revealing opponents for audit
does not collapse the range posterior. See [Hand simulator](simulator.md#review-in-the-range-checker).

## Compiler

`compileScenario(def)` returns `{ state, errors, warnings }`:

1. validate id, version, seats, button, blinds, trust, precision;
2. parse Hold'em/variant ranges with the same notation code as the UI;
3. parse exact cards and enforce uniqueness across board, hole cards, and draw replacements
   (discards are cards leaving a hand, already in its fixed-hand set);
4. build `AnalyzerState` with sequential action ids, default source behavior, and focus;
5. run `replayHand`; any replay error becomes a compile error;
6. return `state: null` when any error exists.

The loader only dispatches `LOAD_SCENARIO` when compilation succeeds. An unknown id shows a
non-blocking error banner and leaves the app usable.

## URL contract

- `?example=<id>` loads a scenario.
- `&tab=<range|composition|policy|equity|ev|pots>` and `&setup=<0|1>` are presentation
  overrides used by screenshots and optional deep links; book links use only `example`.
- The picker updates the URL with `history.replaceState`.
- Loading a scenario increments `scenarioNonce`; both apps cancel and clear equity/EV results
  on the new nonce.

The book's `Open in analyzer` links use `<a data-example="...">`; `book/theme/app-link.js`
rewrites them to the app root for Pages, preview, and `mdbook serve`.

## Adding an example

1. Add a definition to `src/examples/definitions/`.
2. Run `npx vitest run src/examples/scenario.test.ts` until it compiles and replays cleanly.
3. Add an `EXAMPLE_CHECKS` seed/trial entry in `src/examples/checks.ts` if needed.
4. Run `npm run book:numbers` to regenerate `book/src/examples/generated/<id>.md` and the JSON
   manifest.
5. Add the scenario to a worked-example chapter with an `Open in analyzer` link and an
   `{{#include generated/<id>.md}}`.
6. Run `npm test` and `npm run book:check`.

## Generated numbers

`measureScenario` uses the shared builders in `src/state/jobConfigs.ts`, conditions the
current ranges, and runs the synchronous TypeScript engines with a fixed seed/trial count.
The rendered Markdown includes street/pot/actions, equity (high/low for Omaha), EV candidates,
and a profile/trust sensitivity table for the river example. `checks.test.ts` recomputes the
tables and compares them with the committed files; a mismatch tells you to run
`npm run book:numbers`.

Numbers are estimates. The book labels them with seeds and confidence intervals. The browser
uses a random seed when the user presses Run, so its values can differ within the interval.
