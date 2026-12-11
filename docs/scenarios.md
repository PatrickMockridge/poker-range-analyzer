# Book scenarios and one-click examples

The book's worked examples and practice drills are bundled scenarios. A URL such as
`?example=omaha-quartering` loads a validated definition into the analyzer. The app never
serializes arbitrary analyzer state into a URL; only known ids are accepted. There are eight
worked examples and twelve drills; drill ids start with `drill-`.

## Files

| File                               | Purpose                                         |
| ---------------------------------- | ----------------------------------------------- |
| `src/examples/types.ts`            | `ScenarioDefinition` v1 types                   |
| `src/examples/definitions/*.ts`    | The eight worked examples and twelve drills     |
| `src/examples/index.ts`            | Registry and id map                             |
| `src/examples/bookChapters.ts`     | Scenario id → book chapter for "Open in book"   |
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
  overrides used by screenshots and book deep links. Book links may set them with
  `data-tab`/`data-setup`.
- The picker updates the URL with `history.replaceState`.
- Loading a scenario increments `scenarioNonce`; both apps cancel and clear equity/EV results
  on the new nonce.

The book's `Open in analyzer` links use `<a data-example="...">`; `book/theme/app-link.js`
rewrites them to the app root for Pages, preview, and `mdbook serve`, appending tab/setup
when the link declares them. A `data-mode="sim"` link opens `?mode=sim`. Seeded simulator
parameters are not part of the contract.

## Drill scenarios

A drill is an ordinary scenario with three extra conventions:

- the id starts with `drill-` and `isDrillScenario(id)` is true;
- the action line stops with the hero to act, so `measureScenario` emits an EV table;
- the book presents it with a predict prompt, exact app steps, and a generated answer.

`checks.test.ts` enforces the pending-decision and EV requirements for every drill. Drills are
grouped by game in Part IX; every drill is linked from the book at least once.

The header picker groups the flat scenario list into **Worked examples** and **Drills** with
`isDrillScenario`. When a known scenario is loaded, `Open in book` uses
`SCENARIO_BOOK_CHAPTER` to link to the chapter that explains it.
`bookLinks.test.ts` asserts that every scenario has a mapping and that the mapped chapter
contains the scenario's `data-example` anchor.

## Adding an example

1. Add a definition to `src/examples/definitions/`.
2. Run `npx vitest run src/examples/scenario.test.ts` until it compiles and replays cleanly.
3. Add an `EXAMPLE_CHECKS` seed/trial entry in `src/examples/checks.ts` if needed.
4. Run `npm run book:numbers` to regenerate `book/src/examples/generated/<id>.md` and the JSON
   manifest.
5. Add the scenario to a worked-example chapter or a drill chapter with an `Open in analyzer`
   link and an `{{#include generated/<id>.md}}`.
6. Run `npm test` and `npm run book:check`.

The generated manifest also carries the fields the book's arithmetic tests use: each EV row has
`kind`; call rows carry `callAmount`; aggressive rows carry `allFoldProbability` and
`foldPayoff`. Worked examples carry a `sensitivity` block (`ev` for a decision, `fixed` for a
fixed complete-board hand, `equity` for a future unfixed equity example) and, for the turn
semi-bluff and river second-pair, a five-row `seedSweep`. Do not add these by hand; extend
`src/examples/checks.ts` and run `npm run book:numbers`.

## Generated numbers

`measureScenario` uses the shared builders in `src/state/jobConfigs.ts`, conditions the
current ranges, and runs the synchronous TypeScript engines with a fixed seed/trial count.
The rendered Markdown includes street/pot/actions, equity (high/low for Omaha), EV candidates,
a profile/trust sensitivity block for every worked example, a fixed-hand note where the hands
are known, and a five-seed sweep for two scenarios. `checks.test.ts` recomputes the tables for
every scenario and compares them with the committed files; a mismatch tells you to run
`npm run book:numbers`. `scripts/check-book.mjs` derives the expected generated-file set from
`example-numbers.json` rather than a hardcoded count.

Numbers are estimates. The book labels them with seeds and confidence intervals. The browser
uses a random seed when the user presses Run, so its values can differ within the interval.
