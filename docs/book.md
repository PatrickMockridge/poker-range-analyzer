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
  src/where-youre-losing/  Part I leak-driven opening
  src/math/                Part II mathematics spine
  src/using-the-app/       Part III task manual
  src/part-1-foundations/  optional Refresher
  src/part-2-games/        Part VI format primer
  src/part-3-engine/       Part IV model implementation
  src/part-4-strategy/     Part V strategy
  src/part-5-format-strategy/  Part VII format strategy
  src/part-6-tiers/        Part X progression
  src/examples/            Part VIII worked-example chapters + generated/
  src/drills/              Part IX one-decision drills
  src/notebooks/           Part XI notebook chapters + generated/html/files
  src/reference/
  src/images/app/          committed screenshots + manifest.json
  src/images/notebooks/    committed notebook figures
```

`book.toml` builds into `../public/book`, uses the `coal` theme, sets the nested Pages
`site-url`, and includes the custom CSS/JS. `SUMMARY.md` lists every chapter; a chapter that is
not listed does not appear in the sidebar/search.

## Chapters

- Every chapter is Markdown with optional HTML spans for cards (`<span class="card red">A♥</span>`)
  and figures.
- Part I is the diagnosis: four leak chapters (overpairs, draw overplay, semi-bluff
  frequency/sizing, wet-board big pots) with a leak → chapter/drill map and a short
  "arithmetic of the leak" section. The reader-facing
  `book/src/where-youre-losing/notebook-lab.md` follows the overview, and each leak chapter
  carries one `Notebook lab` box with an existing notebook figure and a backlink.
- Part II is the mathematics spine: counting, probability and price, expectation and decision
  trees, Bayes, ranges as distributions, Monte Carlo, settlement, and model risk. Each chapter
  opens with a poker decision, derives its formulas, works one numeric example, and ends with
  "In the analyzer", practice questions, and the four lenses. Formulas use fenced text and
  Unicode, not MathJax; the book has no runtime math dependency.
- Part III is the task manual. Its chapters follow a fixed shape: task, a one-click deep link,
  numbered "Do this" steps with control chips, what the app did, a small "Try it", common
  mistakes, and related concepts. Each manual chapter links back to its math chapter.
- Part IV is the implementation: how the app builds beliefs, profiles, composition, equity, and
  EV, with derivations left to Part II.
- Strategy/example chapters end with four lens blockquotes: Fundamentals, Intermediate,
  Advanced, Pro. The labels are questions, not reader levels.
- The four `part-1-foundations/` chapters are the optional Refresher; they are listed after
  the numbered parts and are written as "skip unless you need it". The two math refreshers link
  forward to Part II instead of duplicating the derivations.
- The `part-2-games/` chapters are a "what changes" primer for Omaha Hi-Lo and draw, with the
  sample-space and split arithmetic that differs by format.
- Worked examples use a paper-first template: decision, prior counted in combinations,
  likelihood, posterior, equity, EV branches reconciled with the generated table, sensitivity,
  decision, lenses, and an `Open in analyzer` link.
- Drills use: spot, a folded `Predict` prompt, exact app steps, a generated answer, a one-line
  paper check, tier lenses, and a concept link.
- Displayed part numbers changed when Part I, Part II, and the later parts were added. Existing
  folder names and built URLs were deliberately kept stable.
- The book is poker-facing. Implementation details belong in `docs/`, with links where useful.

## Control citations

A manual step names the control in prose and wraps it in a visible chip:

```html
<span class="ui" data-control="analyzer.equity.run">Run equity</span>
```

`data-output` may cite an output region. `src/examples/bookLinks.test.ts` checks that every
cited id exists in `src/spec/controls.ts`, that a citation uses `class="ui"`, and that all 156
interactive control families are cited at least once in `src/using-the-app/`. Generated
snippets and `SUMMARY.md` are excluded. The failure message lists the missing ids. The count is
derived from the manifest, so it moves automatically when a control family is added; this
number is documentation, not a test constant.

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
  must have a pending hero decision and an EV table. `src/examples/bookMath.test.ts` checks the
  arithmetic identities the book quotes: equity shares sum to 1, chips sum to the pot, required
  equity is `call/(pot+call)`, aggressive EV decomposes into fold and called branches, call EV
  agrees with the equity run within sampling noise, and the pinned numbers match.
- `scripts/check-book.mjs` derives the expected generated set from `example-numbers.json`; the
  count is not hardcoded.
- Do not hand-edit generated tables. Change the scenario or renderer and regenerate.

The generated tables show the street/pot/actions, seed/trials, equity, hi/lo shares where
applicable, and EV candidates. For Hold'em, the EV table also carries the fields the arithmetic
test needs (`kind`, `callAmount`, `allFoldProbability`, `foldPayoff`); non-aggressive rows render
`—` for the fold/called branches. Every worked example carries a profile/trust sensitivity
block; the four fixed-hand examples carry a fixed-hand note instead of a flat grid. The turn
semi-bluff and river second-pair fragments also carry a five-seed sweep. The footer distinguishes
Hold'em expected fold equity from variant sampled fold equity. Prose should avoid inventing
numbers that are not in the tables; label estimates as Monte Carlo.

## Statistical notebooks

Part XI is the reference shelf, generated from eight clean Jupyter sources in `notebooks/`. The
reader-facing entry is `book/src/where-youre-losing/notebook-lab.md`; the shelf is
`book/src/notebooks/index.md`. The pure-Python teaching model, parity fixtures, seeded datasets,
and pipeline are documented in [Statistical notebooks](notebooks.md).

- Source notebooks: `notebooks/*.ipynb` (clean; no committed outputs).
- Data: `notebooks/data/*.json`, built by `npm run notebooks:data`.
- Figures: `book/src/images/notebooks/*.png`.
- Findings tables: `book/src/notebooks/generated/<id>.md`; include them, never hand-edit.
- Executed HTML: `book/src/notebooks/html/<id>.html`.
- Downloadable clean sources: `book/src/notebooks/files/*.ipynb`.
- Manifest: `notebooks/manifest.json`, written by `npm run notebooks:build`.
- Authored chapters: `book/src/notebooks/index.md` and one page per notebook, listed in
  `SUMMARY.md`. Each page carries the notebook-model provenance line, a `Book home` block, a
  `## Lab prompts` section, figures with alt text, the generated findings, and links to the
  executed HTML and source.
- Checker: `scripts/check-notebooks.mjs` runs in `book:check`. It is Node-only; CI does not run
  Python. It also requires each shelf chapter's `Book home` and `Lab prompts` blocks. Rebuild
  notebook artifacts locally with `npm run notebooks:build` or `npm run notebooks:check`.

Generated findings fragments contain tables and text only: no images and no app deep links,
because `bookLinks` resolves images relative to the fragment file while mdBook resolves included
content relative to the chapter. Figures live in the authored chapter pages.

The notebooks are a separate teaching model. Every figure caption and findings footer says
"notebook model; not an analyzer run." Do not present a Python number as an app result.

## Screenshots

- `npm run screenshots` captures eight PNGs into `book/src/images/app/` and writes
  `manifest.json`.
- It requires `dist/index.html` (`npm run build:all`) and Chromium (`CHROME_BIN` override).
- It uses scenario ids plus `&tab=`/`&setup=` presentation overrides; the equity/EV shots run
  the job before capturing.
- Capture forces the Midnight theme before navigation (localStorage + dark media emulation) so
  the committed images do not depend on the capture machine's OS preference.
- `scripts/check-book.mjs` verifies the images and warns when `src` changed after capture.
- Part III references all eight; the introduction is a short tour and no longer embeds them.
  The count remains eight, so the capture script and manifest are unchanged.
- Palette validation for the four app themes is recorded in
  [Testing](testing.md#theme-and-accessibility-audits).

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
