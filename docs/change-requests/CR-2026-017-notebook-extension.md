# CR-2026-017 — Statistical notebook extension

| Field                | Value                                                          |
| -------------------- | -------------------------------------------------------------- |
| Class                | Normal                                                         |
| Priority             | P3 (teaching/documentation extension)                          |
| Owner                | Engineering + Documentation                                    |
| Independent verifier | Read-only review agent / peer; cannot be the implementer       |
| Status               | Implemented locally; independent verification pending          |
| Findings             | None from the December 2026 review; additive teaching artifact |

## Problem and evidence

The book has a mathematics spine and engine-generated tables but no computational teaching layer.
Readers cannot manipulate the sample space, watch an interval converge, or trace probability
through a Bayes update or EV tree. The user requested a Jupyter notebook collection as a book
extension: broad combination/edge analysis, teaching notebooks for the book's principles, EV and
statistical-significance charts, and Sankey diagrams for Bayesian and EV flows.

## Change

- Eight notebooks under `notebooks/`, with a pure-Python teaching model.
- Part XI in the book, eight chapters plus an index, selected figures in existing chapters.
- Seeded datasets, executed HTML, downloadable clean notebook sources, and a manifest.
- A Node-only artifact checker inside `book:check`; Python remains out of required CI.
- No app runtime, engine, schema, control, or spec changes.

## Surfaces

`notebooks/`, `book/src/notebooks/`, `book/src/images/notebooks/`, `book/src/SUMMARY.md`,
`book/src/introduction.md`, eight existing book chapters, `scripts/check-notebooks.mjs`,
`scripts/notebooks/parity-fixtures.mjs`, `src/notebooks/parityFixtures.ts`,
`src/notebooks/parityFixtures.test.ts`, `src/examples/bookLinks.test.ts`, `package.json`, ignore
files, docs, README, changelog.

## Acceptance

- Eight notebooks execute from clean sources with fixed seeds and declared figures/findings.
- Python parity/model tests pass.
- `npm run notebooks:check` produces no diff.
- `npm run verify` passes on a Node-only checkout and in CI.
- Book Part XI renders; figures resolve; HTML has no scripts/external stylesheets.
- Every notebook chapter and caption carries the notebook-model provenance line.
- Negative manifest tests fail as intended.

## Verification

```bash
python3 -m unittest discover -s notebooks/tests -t . -v
npm run notebooks:check
npm run verify
npm run book
npm run preview
```

Independent verifier must reproduce the tests, inspect the rendered Part XI in coal and light
themes, audit the model/limits boxes and captions, and confirm no notebook number is presented as
an analyzer result.

## Revision 2 — Part I lab thread

### Problem

The first implementation put the notebooks in a Part XI appendix and borrowed eight figures into
math/engine/tier chapters. Part I and the Refresher had no notebook route, the figures were mostly
caption-only, and the shelf chapters did not declare where they belonged in the book. Readers
could not see how the notebooks extend the diagnosis.

### Change

- Added `book/src/where-youre-losing/notebook-lab.md`, a reader-facing gateway after the Part I
  overview. It carries the broad edge/variance map, the two tracks, the leak-to-lab table, the
  Refresher labs, and how to run a lab.
- Added one `## Notebook lab` section with one existing figure to each Part I leak chapter.
- Added Refresher labs to `equity-pot-odds-ev.md` and `ranges-and-buckets.md`, and boundary notes
  to `hand-anatomy.md` and `positions-and-order.md`.
- Added `Book home` and `## Lab prompts` to all eight shelf chapters.
- Reframed Part XI as the reference shelf and added walkthroughs/backlinks to the existing figure
  embeds.
- Extended `scripts/check-notebooks.mjs` and `src/examples/bookLinks.test.ts` to enforce the lab
  thread.

### Surfaces

`book/src/where-youre-losing/notebook-lab.md`, `book/src/SUMMARY.md`, the Part I and Refresher
chapters, the eight `book/src/notebooks/*.md` chapters, the eight figure-bearing chapters,
`scripts/check-notebooks.mjs`, `src/examples/bookLinks.test.ts`, book and repository docs,
`README.md`, and `CHANGELOG.md`. No notebook source, data, figure, findings, HTML, manifest, app,
engine, schema, control, or spec changes.

### Acceptance

- The gateway is in SUMMARY and links all eight shelf chapters.
- Each Part I leak chapter and the two Refresher lab chapters contain a `## Notebook lab` section
  and a resolving notebook link.
- Each shelf chapter contains `Book home`, `## Lab prompts`, and a Part I lab-map backlink.
- No new figure or manifest artifact is added; the existing images are reused.
- `npm run verify` passes on a Node-only checkout; the negative checks fail when a lab link or
  required section is removed.

### Status

Implemented locally; independent verification still pending.

## Rollback

Revert the CR commit. The app and engine are untouched; removing `book/src/notebooks/`,
`book/src/images/notebooks/`, the Part XI SUMMARY entries, the figure inserts, and the notebook
scripts restores the previous book. No server-side data or persistent format is involved.

## Notes

- Committed hashes are tamper-evidence/staleness detection, not cross-machine reproducibility.
- Python is a local pre-release requirement; CI runs the Node-only manifest check.
- The app's own assumptions remain in `docs/limitations.md`; the notebook model is separate and
  labelled as such.
