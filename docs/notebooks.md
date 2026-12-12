# Statistical notebooks

The book's Part XI is generated from eight Jupyter notebooks in `notebooks/`. They are a
computational teaching extension, not a second app. This document records the model boundaries,
the build pipeline, and the verification rules.

## What ships

- `notebooks/*.ipynb` — clean sources (no committed outputs) for notebooks 01–08.
- `notebooks/lib/` — the pure-Python teaching model: cards, evaluator, ranges, equity, features
  and profiles, one-street EV, beliefs, statistics, Sankey, theme, and canonical JSON.
- `notebooks/pipelines/build_data.py` — seeded datasets in `notebooks/data/`.
- `notebooks/pipelines/build.py` — executes the notebooks and publishes figures, findings, HTML,
  and source copies into `book/src/notebooks/`.
- `notebooks/tests/` — parity and model tests, including the engine fixture.
- `notebooks/manifest.json` — hashes of sources, library, data, fixture, figures, findings, HTML,
  and source copies.
- `scripts/check-notebooks.mjs` — Node-only artifact check, run by `npm run book:check`.
- `scripts/notebooks/parity-fixtures.mjs` and `src/notebooks/parityFixtures.ts` — the engine-side
  fixture generator; `src/notebooks/parityFixtures.test.ts` fails if the committed fixture is
  stale.

## Commands

```bash
npm run notebooks:data     # rebuild notebooks/data from the Python model
npm run notebooks:test     # Python parity/model tests
npm run notebooks:fixtures # regenerate the engine parity fixture (engine changes only)
npm run notebooks:build    # data + execute notebooks + publish book artifacts + manifest
npm run notebooks:check    # build, test, then fail if committed artifacts changed
npm run verify             # Node-only gate; includes the notebook manifest check
```

`notebooks:build`/`check` need Python 3.12 and `notebooks/requirements.txt`. They are pre-release
checks, like screenshots; Python is deliberately not required by CI. The Node-only checker is
inside `book:check`, so CI detects stale or hand-edited notebook artifacts without a Python
toolchain.

## Book integration

The notebooks are a thread through the book, not only a Part XI appendix:

- `book/src/where-youre-losing/notebook-lab.md` is the reader-facing gateway. It explains the
  broad map, the two tracks, the leak-to-lab table, and how to run a lab.
- Each Part I leak chapter (`overpairs-and-bluff-catching.md`, `draws-and-semi-bluffs.md`,
  `wet-boards-and-big-pots.md`) has one `## Notebook lab` section with one existing figure and a
  link to the relevant shelf chapter.
- `book/src/part-1-foundations/equity-pot-odds-ev.md` and `ranges-and-buckets.md` have Refresher
  labs; `hand-anatomy.md` and `positions-and-order.md` carry boundary notes where the notebook
  model does not apply.
- Every `book/src/notebooks/*.md` shelf chapter carries a `Book home` block linking back to the
  Part I lab map and a `## Lab prompts` section with local parameter changes.
- `scripts/check-notebooks.mjs` enforces the `Book home` and `Lab prompts` blocks and the Part I
  backlink. `src/examples/bookLinks.test.ts` checks that the gateway links all eight notebooks and
  that Part I/Refresher notebook links resolve.

A figure may be referenced from more than one authored chapter; the manifest hashes the image
once. Book-integration edits do not change notebook sources, data, figures, findings, HTML, or the
manifest, so `notebooks:build`/`check` is not required for them.

## Model boundaries

The Python model is a teaching implementation with a deliberately narrow scope:

- Hold'em only; 1,326 weighted combinations and 169 classes; exact card removal.
- Monte Carlo equity with tie shares and a 95% normal interval; exact enumeration only on
  complete boards and small fixed/range matchups. Flop and turn runouts are sampled; exact flop
  and turn enumeration is out of scope.
- One street; hero action; opponents fold or call. No re-raises, future streets, implied odds,
  ICM, side pots, or equilibrium.
- Fold probability is bucket-based and size-independent. The six profile tables are ported from
  `src/engine/belief/policy.ts`; raise mass is renormalized into fold/call exactly as the app
  normalizes `facingFreq`.
- Beliefs use the app's `(1 - t) + tL` trust blend and no normalization. The notebook shows
  standard Bayes as a contrast, never as the app's operator.
- Multiway equity in notebook 05 uses equal contributions, not side pots.
- The profiles are assumptions, not GTO. No solver/GTO, real-player, or "the analyzer says"
  claims are allowed for Python numbers.

Every notebook, figure caption, and generated findings fragment carries
`Notebook model · seed(s) · trials · parity-checked · not an analyzer run`.

## Parity

The Python model is checked against the real engine at the boundaries the notebooks depend on:

- all 1,326 combo-to-class mappings, 169 labels, and combo counts;
- all `C(52,5)` evaluator scores via a canonical hash and per-category counts, plus a deterministic
  7-card sample and targeted wheel/steel-wheel/two-trips/three-pairs/quads-kicker/board-plays
  cases;
- board percentiles, buckets, and size buckets for eight river boards;
- six profile tables and normalized facing frequencies;
- range notation weights, card-removal counts, and malformed-token errors;
- exact complete-board heads-up equity for small fixed/range matchups.

Monte Carlo parity is statistical agreement plus interval overlap, not byte-identical RNG streams.
The notebook model does not port the app's sfc32 RNG. EV branch identities are checked against
`book/src/reference/example-numbers.json` using the sampled all-fold frequency, mirroring the
book's reconciliation; the notebook does not claim engine EV parity.

## Determinism and hashes

The build pins the Python/Jupyter stack in `requirements.txt`, clears notebook outputs before
execution, strips volatile metadata, uses fixed seeds, rounds JSON floats, and strips scripts and
external stylesheets from the exported HTML. Matplotlib figures use DejaVu Sans, fixed sizes, and
cleared `Software` metadata.

Committed hashes are **tamper-evidence and staleness detection, not a promise of cross-machine
byte reproducibility**. `nbconvert`, matplotlib, fonts, and the OS can legitimately change bytes.
Rebuild on the pinned environment before committing. `notebooks:check` builds, runs the tests, and
then requires `git diff --exit-code` over the committed data, manifest, chapters, generated
artifacts, and figures.

The checker fails on:

- a source, library, data, fixture, figure, findings, HTML, or source-copy hash mismatch;
- a notebook source edited without a rebuild;
- a missing or unexpected artifact in the managed directories;
- a chapter missing from `SUMMARY.md` or lacking the provenance line/include;
- a missing figure/include reference, or a figure without alt text;
- an HTML script block or external stylesheet;
- a built `public/book` copy that differs from the committed artifact;
- total artifacts over 30 MB or one HTML over 5 MB.

The engine tree hash in the manifest produces a warning when the engine has moved since the
parity fixture was generated; `src/notebooks/parityFixtures.test.ts` is the hard freshness gate.

## Adding or changing a notebook

1. Add the entry (id, title, file, chapter, figures, summary) to `notebooks/registry.json`.
2. Write the clean source notebook; end it with `NotebookOutput.finalize()` and produce exactly
   the declared figure names and a findings fragment.
3. Add `book/src/notebooks/<slug>.md` with the provenance line, figures (non-empty alt text),
   `{{#include generated/<slug>.md}}`, limits, links, and lenses; add it to `SUMMARY.md`.
4. Run `npm run notebooks:build` and `npm run notebooks:test`.
5. Run `npm run verify` and review the rendered chapter and executed HTML.

Generated fragments contain tables and text only: no images and no app deep links. `bookLinks`
resolves images relative to the fragment file while mdBook resolves included content relative to
the chapter, so a fragment in a subdirectory cannot satisfy both. Figures belong in the authored
chapter page.

## Change control

This extension is CR-2026-017 (Normal): docs/tooling/generated output, no app runtime, engine,
schema, control, or spec effect. The independent verifier re-runs the Python tests and
`notebooks:check`, audits labels and captions, and records evidence. Notebook artifacts are inside
the required CI gate through `book:check`; Python itself is not.

## Related

- [Book authoring](book.md)
- [Testing](testing.md)
- [Development](development.md)
- [Limitations](limitations.md)
- [Change control](change-control.md)
