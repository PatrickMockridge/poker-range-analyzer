# Development

## Requirements

- Node.js 22.12 or newer (the repo is developed on Node 24).
- npm.
- mdBook 0.5+ for building the companion book. It is not needed for `npm test`,
  `npm run typecheck`, or the app-only `npm run build`.
- Rust, `wasm32-unknown-unknown`, wasm-pack, and wasm-opt only when rebuilding the WASM
  package. The committed package is used by tests/build/deploy.
- Chromium (or `CHROME_BIN`) for screenshot capture. The default is `/snap/bin/chromium`.
- Python 3.12 plus `notebooks/requirements.txt` only for rebuilding the statistical notebooks
  (Part XI). This is a local pre-release tool, not a CI requirement.

## Scripts

| Command                           | What it does                                                 |
| --------------------------------- | ------------------------------------------------------------ |
| `npm run dev`                     | Vite dev server at http://localhost:5173                     |
| `npm run dev:book`                | Build the book, then start the dev server (serves `/book/`)  |
| `npm run book`                    | Build mdBook into `public/book`                              |
| `npm run book:serve`              | mdBook live preview on port 3001                             |
| `npm run book:numbers`            | Regenerate the example number tables and JSON manifest       |
| `npm run book:check`              | Example/book checks, artifact check, and notebook manifest   |
| `npm run notebooks:data`          | Rebuild the seeded Python datasets                           |
| `npm run notebooks:test`          | Python parity/model tests                                    |
| `npm run notebooks:fixtures`      | Regenerate the engine parity fixture                         |
| `npm run notebooks:build`         | Build data, execute notebooks, publish book artifacts        |
| `npm run notebooks:check`         | Build, test, and require no committed-artifact diff          |
| `npm run screenshots`             | Capture the eight app screenshots                            |
| `npm run sim:smoke`               | Headless Hold'em + draw simulator smoke (needs `build`)      |
| `npm run build`                   | Typecheck and build the app into `dist` (no mdBook)          |
| `npm run build:all`               | Build the book, then the app                                 |
| `npm run verify`                  | Typecheck, tests, spec, format, build, book, and book checks |
| `npm run preview`                 | Serve `dist`                                                 |
| `npm run deploy`                  | `build:all` plus `gh-pages`                                  |
| `npm test`                        | Vitest node + jsdom projects                                 |
| `npm run test:ui`                 | Component tests in jsdom                                     |
| `npm run test:laws`               | State/simulator/worker law and π-model tests                 |
| `npm run test:spec`               | λ/π clause, docstring, control, and action audits            |
| `npm run test:coverage`           | Vitest coverage with glob thresholds                         |
| `npm run typecheck`               | `tsc -b`                                                     |
| `npm run format` / `format:check` | Prettier                                                     |
| `npm run wasm`                    | Rebuild the committed wasm-pack package                      |
| `npm run bench`                   | TypeScript vs WASM benchmarks                                |

## Book workflow

The book source is `book/src`; the output is `public/book`. Vite serves `public/` in dev and
copies it into `dist/` at build time. A small plugin in `vite.config.ts` maps `/book` and
`/book/` to `book/index.html` so the header Book link works in dev and preview.

- Edit Markdown under `book/src`.
- Run `npm run book` to build; `npm run dev:book` to read at `/book/`.
- Use `npm run book:serve` for a live mdBook preview on port 3001. Example links in the book
  are rewritten by `book/theme/app-link.js` to `http://localhost:5173/` in that mode; keep the
  app dev server running if you want to click them.
- Generated example tables live in `book/src/examples/generated` and are committed. Edit the
  scenario or `src/examples/checks.ts`, then run `npm run book:numbers`; do not hand-edit the
  generated files.
- Part III manual text cites controls as
  `<span class="ui" data-control="analyzer.equity.run">Run equity</span>`. The book tests check
  the ids against `src/spec/controls.ts` and require every interactive family to be cited; add
  the chip when you add a control. Part II math chapters link to the app but do not need to
  cite every control.
- Screenshots live in `book/src/images/app` and are committed with `manifest.json`. Re-run
  `npm run screenshots` after UI changes; `npm run book:check` warns when the captured src tree
  differs from `HEAD:src`.

## WASM workflow

```bash
npm run wasm
npm test
npm run bench
```

Commit the regenerated `src/wasm/pkg` files. If Rust changes but the package is not committed,
the browser and tests keep using the old module. wasm-opt is disabled because the installed
binaryen rejects the bulk-memory instructions emitted by rustc 1.95; see
[Calculation engine](calculation-engine.md).

## Debugging

- **Equity/EV panel disabled:** read the replay error shown in the panel. Invalid action lines
  disable jobs.
- **WASM fallback:** the app silently uses the TypeScript engine if instantiation fails; check
  the console warning and the network request for the hashed `.wasm`.
- **Book `/book` 503:** `public/book/index.html` is missing; run `npm run book`.
- **Port conflicts:** Vite dev uses 5173, preview/screenshot capture uses 4173, the simulator
  smoke uses 4174, mdBook serve uses 3001, screenshot Chromium CDP uses 9333, and the simulator
  smoke CDP uses 9334. Stop a stale process or pass different ports.
- **Simulator stuck on “Waiting for the table”:** check `state.error` in the banner, confirm the
  acting seat is not the hero with auto-play off, and check the browser console. Run the
  simulator smoke script to exercise the controller end to end.
- **Generated numbers stale:** `npm test` fails with the file name; run
  `npm run book:numbers`.
- **Example does not load:** check the console error banner. The compiler reports the first
  invalid range/card/action; `src/examples/scenario.test.ts` has the same checks.
- **Spec audit fails:** run `npm run test:spec`; the failure lists the missing document heading,
  control row, source attribute, test tag, action constructor, or docstring. Add the control's
  `data-control-id`/`data-output-id`, its `src/spec/controls.ts` row, and a
  `describe('control: <id>')` test together.

## Load budget

Production loads are checked against these budgets before a release:

| Asset             | Budget              | Current |
| ----------------- | ------------------- | ------- |
| App JavaScript    | 200 KB gzipped      | ~169 KB |
| App CSS           | 20 KB gzipped       | ~8 KB   |
| Book landing page | 400 KB uncompressed | ~354 KB |

Measure the app with `npm run build`. Check the book under throttling with
`node scripts/review/drive.mjs --throttle` against `npm run preview`.

## Formatting and ignores

Prettier checks Markdown, TypeScript, CSS, and scripts. `public/book`, `book/src/images`, and
`book/src/examples/generated` are ignored because they are generated/binary. The root README
is intentionally short; extended material belongs in `docs/` or the book.
