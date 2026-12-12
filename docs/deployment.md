# Deployment

The app and book are published together on GitHub Pages:

- App: https://patrickmockridge.github.io/poker-range-analyzer/
- Book: https://patrickmockridge.github.io/poker-range-analyzer/book/

The source lives on `main`; the published artifact is on the `gh-pages` branch.

## How the site is assembled

```bash
npm run book        # mdBook -> public/book
npm run build       # Vite -> dist (copies public/book -> dist/book)
npm run build:all   # both, in that order
npm run deploy      # build:all, then gh-pages -d dist
```

- mdBook's `build-dir` is `../public/book` (relative to `book/`).
- Vite's `publicDir` is `public`; its contents are copied verbatim into `dist/`.
- `public/.nojekyll` is copied into `dist/.nojekyll` so Pages does not process the Vite
  assets as Jekyll.
- `dist/book/index.html`, `dist/book/searchindex.js`, and the mdBook assets are present before
  publishing.
- Vite `base` is `./`; the app and book use relative asset paths and work under the nested
  Pages path.
- The deploy script uses `scripts/git-gh-pages.sh` to inject a token from `gh auth token` for
  the `gh-pages` push.

`gh-pages -d dist` replaces the whole `gh-pages` branch. The book must be inside `dist` before
publishing; publishing it as a separate directory would be wiped. Do not add `--add` unless
the deployment model changes.

## Local verification

```bash
npm run build:all
npm run preview
```

Load:

- http://localhost:4173/ — app
- http://localhost:4173/book/ — book
- http://localhost:4173/?example=holdem-aa-vs-kk — one-click example

`npm run dev:book` serves the book at `/book/` during development; `npm run book:serve` is an
mdBook-only preview on port 3001.

## Pre-deploy checks

```bash
npm run verify
```

`verify` runs typecheck, the full test suite, the spec audit, formatting, the production build,
the book build, and the book/docs checks. The individual commands remain available:

```bash
npm run typecheck
npm test
npm run format:check
npm run build:all
npm run book:check
```

`book:check` verifies the generated example tables (the expected set is derived from
`example-numbers.json`), eight screenshots, their dimensions/hashes, the statistical notebook
manifest/figures/HTML, and `public/book/index.html`. The screenshot script refreshes the images:

```bash
npm run screenshots
```

If Part XI changed, rebuild the notebook artifacts on the pinned Python stack before deploying;
CI only checks the committed hashes:

```bash
npm run notebooks:check
```

See [Statistical notebooks](notebooks.md). Python is not required by `npm run verify` or CI.

It requires `dist/index.html` (run `npm run build:all` first) and Chromium. Capturing uses a
fixed viewport and scenario ids; equity/EV screenshots run the job before capturing, so their
numbers are illustrative and may change. The manifest records the `src` tree hash; the check
warns if the UI changed after capture.

## Deploy

```bash
npm run deploy
```

Then poll the Pages build:

```bash
gh api repos/PatrickMockridge/poker-range-analyzer/pages/builds/latest --jq '.status'
```

Wait for `built`, then smoke the live app, `/book/`, a chapter, and an `Open in analyzer`
link. If Pages serves a stale asset, add a cache-busting query or wait for the CDN.

## Rollback

Before every deploy, record the release commit, the proposed tag, and the current `gh-pages`
SHA:

```bash
git rev-parse HEAD
git rev-parse origin/gh-pages
```

**Preferred: redeploy the previous tag.**

```bash
git checkout <previous-tag>
npm ci
npm run build:all
npm run deploy
```

**Fast path: restore the saved artifact.** Only when the saved `gh-pages` SHA is known good:

```bash
git push --force origin <known-good-gh-pages-sha>:refs/heads/gh-pages
```

Then poll the Pages build and smoke the live app, `/book/`, a chapter, and an example link.
Never roll back the app and book separately; the deploy replaces the whole `gh-pages` branch.
Open an incident CR, record the failed release, and run a post-implementation review before
reattempting. Target restore time is under 15 minutes for the fast path; no server-side user
data is involved.

## Requirements

- Deploy requires mdBook 0.5+ (it builds the book).
- The app build does not require Rust; the used WASM package is committed.
- Rebuilding the WASM package (`npm run wasm`) requires Rust/wasm-pack, but is not part of
  deploy.

## Troubleshooting

- **`/book/` 503 in dev/preview:** `public/book` or `dist/book` is missing; run `npm run book`
  or `build:all`.
- **Book link opens the app:** the Vite plugin maps `/book`/`/book/` to
  `book/index.html`; if it is missing, Vite's SPA fallback serves the app.
- **Pages build fails:** check the `gh-pages` branch contents and the Pages build log. The
  deploy wrapper needs a valid `gh` token.
- **Book assets 404 under the nested path:** verify the app's `base` is still `./` and that
  mdBook's assets are relative; do not hardcode `/book/` asset paths in the app.
