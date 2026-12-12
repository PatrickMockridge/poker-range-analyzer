# Statistical notebooks

Eight Jupyter notebooks extend the strategy book with a pure-Python Hold'em teaching model. The
broad-analysis notebooks (01–03) count the combination space, map range edge and variance, and
separate sampling noise from decision significance. The teaching notebooks (04–08) derive pot
odds and EV trees, range advantage, Bayesian updating, fold equity and sizing, and
variance/bankroll arithmetic.

The notebooks are **not** the analyzer. They share the app's card/class encoding, river bucket
rule, and profile tables, and a parity suite checks the shared boundaries against the TypeScript
engine. Their Monte Carlo numbers are their own and are labelled "notebook model · not an
analyzer run" everywhere they appear.

## Setup

From this directory (`notebooks/`):

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python pipelines/build_data.py   # seeded datasets in data/
.venv/bin/jupyter lab .
```

The broad datasets are committed, so you can open the notebooks without rebuilding them. Run
`build_data.py` after changing the model, the boards, or the trial counts.

## Build the book artifacts

```bash
.venv/bin/python pipelines/build.py
npm run verify
```

`build.py` executes clean copies of the notebooks, writes the dark figures and executed HTML into
`book/src/notebooks/`, copies the clean sources for download, and writes
`notebooks/manifest.json`. The Node-only checker (`scripts/check-notebooks.mjs`, wired into
`npm run book:check`) validates the committed hashes, SUMMARY coverage, figure references, alt
text, and the absence of external scripts. CI does not run Python; rebuild locally before
committing notebook changes.

## Tests

```bash
python3 -m unittest discover -s notebooks/tests -t . -v
npm run notebooks:fixtures   # only when the TypeScript engine changes
```

The parity fixtures are generated from the real engine by
`scripts/notebooks/parity-fixtures.mjs`. `src/notebooks/parityFixtures.test.ts` fails in Vitest if
the committed fixture is stale. The Python tests cover the evaluator, combination mapping, range
notation, feature tables, profiles, exact equity, EV identities, Bayes, statistics, data schemas,
and Sankey flow conservation.

## Scope and limits

- Hold'em only; Omaha and five-card draw are out of scope.
- Monte Carlo equity; exact enumeration only on complete boards and small fixed/range matchups.
- One street; opponents fold or call; no re-raises, future streets, implied odds, ICM, or
  equilibrium.
- Fold probability is bucket-based and size-independent, matching the app's documented limitation.
- Multiway equity uses equal contributions, not side pots.
- The six profiles are behavioural assumptions, not GTO and not measured players.

Every notebook has a model-limits section (`What this does not show`, or the equivalent
realization-limits section in notebook 05). The reader-facing entry is
`book/src/where-youre-losing/notebook-lab.md`; the full shelf is
`book/src/notebooks/index.md`; the deployment-facing authoring notes are in `docs/notebooks.md`.
