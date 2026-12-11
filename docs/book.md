# Book authoring

The companion book is built with mdBook from `book/src`. It is published at
https://patrickmockridge.github.io/poker-range-analyzer/book/ and linked from the app header
(Book button, new tab) and the README.

## Layout

```
book/
  book.toml
  theme/poker.css          card/tier/screenshot styling
  theme/app-link.js        rewrites data-example/data-app links
  src/SUMMARY.md
  src/introduction.md
  src/using-the-app/       Part I task manual
  src/part-1-foundations/
  src/part-2-games/
  src/part-3-engine/
  src/part-4-strategy/
  src/part-5-format-strategy/
  src/part-6-tiers/
  src/examples/            worked-example chapters + generated/
  src/drills/              Part IX one-decision drills
  src/reference/
  src/images/app/          committed screenshots + manifest.json
```

`book.toml` builds into `../public/book`, uses the `coal` theme, sets the nested Pages
`site-url`, and includes the custom CSS/JS. `SUMMARY.md` lists every chapter; a chapter that is
not listed does not appear in the sidebar/search.

## Chapters

- Every chapter is Markdown with optional HTML spans for cards (`<span class="card red">A♥</span>`)
  and figures.
- Part I is the task manual. Its chapters follow a fixed shape: task, a one-click deep link,
  numbered "Do this" steps with control chips, what the app did, a small "Try it", common
  mistakes, and related concepts.
- Strategy/example chapters end with four tier blockquotes: Beginner, Intermediate, Advanced,
  Pro.
- Worked examples use a consistent template: situation, setup table, action-line table,
  range/composition analysis, generated numbers, decision, tier lenses, and an
  `Open in analyzer` link.
- Drills use: spot, a folded `Predict` prompt, exact app steps, a generated answer, tier
  lenses, and a concept link.
- Displayed part numbers changed when Part I and Part IX were added. Existing folder names and
  built URLs were deliberately kept stable.
- The book is poker-facing. Implementation details belong in `docs/`, with links where useful.

## Control citations

A manual step names the control in prose and wraps it in a visible chip:

```html
<span class="ui" data-control="analyzer.equity.run">Run equity</span>
```

`data-output` may cite an output region. `src/examples/bookLinks.test.ts` checks that every
cited id exists in `src/spec/controls.ts`, that a citation uses `class="ui"`, and that all 150
interactive control families are cited at least once in `src/using-the-app/`. Generated
snippets and `SUMMARY.md` are excluded. The failure message lists the missing ids.

## App links

Use:

```html
<a
  class="open-in-analyzer"
  data-example="holdem-aa-vs-kk"
  data-tab="equity"
  data-setup="0"
  href="../../?example=holdem-aa-vs-kk&amp;tab=equity&amp;setup=0"
  >Open this hand in the analyzer ↗</a
>
```

`book/theme/app-link.js` rewrites `data-example` links to the app root based on the current
`/book/` path and appends `data-tab`/`data-setup` when present. The static `href` must mirror the
attributes for the no-JS case. For `mdbook serve` it uses `http://localhost:5173/`; `?app=`
overrides. A general app link uses `<a data-app href="../">Open the analyzer</a>`; simulator
links add `data-mode="sim"`. Book links must use a known scenario id; the deep-link test checks
valid tab/setup/mode values, href parity, and that no link carries a seed.

## Generated numbers

The worked examples and drills include engine-generated tables:

```markdown
{{#include generated/holdem-turn-semi-bluff.md}}
```

- Source: `src/examples/checks.ts` (scenario definitions, fixed seeds/trials, renderer).
- Generator: `scripts/book/numbers.mjs` via `npm run book:numbers`.
- Outputs: one `book/src/examples/generated/<id>.md` per scenario (20 today) and
  `book/src/reference/example-numbers.json`.
- Tests: `src/examples/checks.test.ts` recomputes and compares the committed text; every drill
  must have a pending hero decision and an EV table.
- `scripts/check-book.mjs` derives the expected generated set from `example-numbers.json`; the
  count is not hardcoded.
- Do not hand-edit generated tables. Change the scenario or renderer and regenerate.

The generated tables show the street/pot/actions, seed/trials, equity, hi/lo shares where
applicable, EV candidates, and the river profile/trust sensitivity table. Prose should avoid
inventing numbers that are not in the tables; label estimates as Monte Carlo.

## Screenshots

- `npm run screenshots` captures eight PNGs into `book/src/images/app/` and writes
  `manifest.json`.
- It requires `dist/index.html` (`npm run build:all`) and Chromium (`CHROME_BIN` override).
- It uses scenario ids plus `&tab=`/`&setup=` presentation overrides; the equity/EV shots run
  the job before capturing.
- `scripts/check-book.mjs` verifies the images and warns when `src` changed after capture.
- Part I references all eight; the introduction is a short tour and no longer embeds them.
  The count remains eight, so the capture script and manifest are unchanged.

## Links from docs

`docs/` links to the deployed book for poker explanations, using absolute URLs such as:

```
https://patrickmockridge.github.io/poker-range-analyzer/book/part-2-games/omaha-hi-lo.html
```

`scripts/check-docs.mjs` maps those URLs back to `book/src/*.md` and verifies the source
exists. Deploy book changes before publishing docs that link to them.

## Build and publish

```bash
npm run book        # build public/book
npm run dev:book    # build, then Vite dev (book at /book/)
npm run book:serve  # mdBook live preview on 3001
npm run build:all   # complete site
npm run deploy
```

See [Deployment](deployment.md) for the Pages mechanics.
