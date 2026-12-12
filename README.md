# Poker Range Analyzer

A client-side poker tool built around one idea: **a range is a belief, and every action
updates it.** Replay a hand action by action and see what each bet, check, call, raise, draw,
or fold implies about every player's range — then run side-pot-aware equity, fold equity, and
EV.

- **Live app:** https://patrickmockridge.github.io/poker-range-analyzer/
- **Strategy book:** https://patrickmockridge.github.io/poker-range-analyzer/book/
- **Developer docs:** [docs/README.md](docs/README.md)

The same app includes a **hand simulator** (`?mode=sim` or the header switch): play or
auto-play against engine-driven opponents with four difficulty levels and six styles, then
load any completed hand into the range checker hidden (default) or with opponents revealed.

The companion book has a statistical-notebook extension: eight runnable Jupyter notebooks with a
pure-Python teaching model, EV and confidence charts, and Sankey diagrams for Bayesian and EV
flows. [Part I's notebook lab](book/src/where-youre-losing/notebook-lab.md) is the reader-facing
map from each leak to a notebook, figure, and parameter to change; Part XI is the full shelf.
They are labelled as notebook simulations, not app runs. See
[docs/notebooks.md](docs/notebooks.md).

The companion book is built with mdBook for players with table time, not for absolute
beginners. Part I diagnoses the four leaks that cap an intermediate win rate — getting bluffed
off overpairs, overplaying draws, betting too often with draws, and losing big pots on wet
boards. Part II is the mathematics spine: counting, probability and price, expectation and
decision trees, Bayes, ranges as distributions, Monte Carlo, settlement, and model risk, each
derived and paired with the app screen that computes it. Part III is the task-based app manual:
set up a hand, build and paint ranges, record the action line, read beliefs and composition,
run equity and EV, read the pots, and play and review a simulated hand. The remaining parts
cover the implementation, strategy, what changes in Omaha Hi-Lo and draw, eight paper-first
worked examples with engine-generated numbers, twelve one-decision drills, and progression; a
Refresher at the back collects the rules and arithmetic, and a formula sheet collects the
results. The app header links to the book at `/book`; example links open the exact scenario,
tab, and setup state, and the picker groups worked examples and drills.

## Games

| Game          | Hole cards | Board           | Default betting | Split pot                   |
| ------------- | ---------- | --------------- | --------------- | --------------------------- |
| Texas Hold'em | 2          | flop/turn/river | No-limit        | No                          |
| Omaha Hi-Lo   | 4          | flop/turn/river | Pot-limit       | High + A–5 low, 8-or-better |
| 5-card draw   | 5          | none            | Fixed-limit     | No                          |

Supports 2–10 players. Any hand can use no-limit, pot-limit, or fixed-limit betting. Replay
enforces pot-limit maxima, fixed-limit bet sizes and raise caps, short all-in raises, side
pots, and draw-round order.

![The analyzer with a loaded Hold'em example](book/src/images/app/01-hand-setup.png)

## Quick start

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev        # app at http://localhost:5173
npm test
npm run typecheck
npm run build      # app only; no Rust or mdBook required
```

Book development (requires mdBook 0.5+):

```bash
npm run book       # build the book into public/book
npm run dev:book   # build the book, then start the app; /book is served by Vite
npm run book:serve # live mdBook preview on port 3001
```

`npm run build:all` builds the book and the app for a complete static site. `npm run deploy`
publishes both to GitHub Pages.

## How it works, in brief

- **Hand replay** derives turn order, legal actions, pot layers, all-ins, and returns from the
  action line.
- **Ranges become beliefs** through Carry, Model, Chart, or manual pinning. Model updates use
  per-bucket profile likelihoods and a trust slider.
- **Composition** shows value, medium, draw, and air before and after each action; Omaha splits
  high and low; draw shows the public draw-count distribution.
- **Equity** samples every live player's posterior, settles side pots and hi/lo halves, and
  reports 95% intervals.
- **EV** compares fold, check, call, and bet/raise sizes with fold equity and required equity
  on one street.
- **Simulator** deals seeded hands, drives NPCs from the same conditioning/profile/equity
  engine with beginner–pro difficulty tiers, and converts completed hands into review
  scenarios. Opponent cards are hidden by default; revealed cards are display-only.
- The numeric engine is Rust/WASM with a TypeScript oracle/fallback and a sharded worker pool.

## Documentation

| Document                                         | Contents                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| [Developer docs](docs/README.md)                 | Index of architecture, games, ranges, engine, testing, deployment |
| [Architecture](docs/architecture.md)             | State, replay, beliefs, workers, WASM, component map              |
| [State management](docs/state-management.md)     | λ/π formal model, reification theorem, clause registry, audit     |
| [Games](docs/games.md)                           | Implementation notes for the three formats, with book links       |
| [Hand simulator](docs/simulator.md)              | AI policy, difficulty/style, review mapping, sessions, limits     |
| [Range model](docs/range-model.md)               | Classes, combos, notation, features, profiles, presets            |
| [Calculation engine](docs/calculation-engine.md) | Rust/WASM sessions, parity, sharding, benchmarks                  |
| [Scenario loader](docs/scenarios.md)             | Book example schema, URL contract, validation                     |
| [Development](docs/development.md)               | Scripts, book workflow, WASM rebuild, debugging                   |
| [Testing](docs/testing.md)                       | Vitest layout, coverage, parity, generated numbers, browser smoke |
| [Deployment](docs/deployment.md)                 | `build:all`, `dist/book`, GitHub Pages, base path                 |
| [Book authoring](docs/book.md)                   | Book source, generated includes, screenshots, links               |
| [Limitations](docs/limitations.md)               | Model assumptions and known gaps                                  |

## Project layout

```
rust/poker-core/       Rust numeric engine (cdylib): evaluators, RNG, sampling, settlement,
                       equity/EV sessions, feature tables, draw model
src/wasm/              committed wasm-pack output + browser/Node loaders
src/engine/            cards, evaluators, ranges, notation, replay, beliefs, equity, EV, draws
src/workers/           worker protocol, shard planning/merge, pooled client
src/state/             analyzer reducer/selectors, job reducer, shared configs, range defaults
src/spec/              executable λ/π clause registry, control manifest, conformance audits
src/examples/          book scenarios, compiler, generated-number checks
src/sim/               simulator deal/machine/policy/session, hand review conversion
src/components/        analyzer UI, simulator table/controls, shared header
book/                  mdBook source and theme
docs/                  developer documentation
```

## Verification

```bash
npm run typecheck
npm test
npm run test:coverage
npm run test:spec   # λ/π clause, docstring, control, and action audits
npm run format:check
npm run build
npm run sim:smoke    # headless simulator + review smoke; run after build
npm run book:check   # links, example ids, generated numbers, screenshots
```

The test suite covers replay and legality for 2–10 players, side pots and hi/lo settlement,
draw mechanics, sparse ranges and notation, conditioning, variant equity/EV, WASM/TypeScript
parity, shard merging, the book example compiler, generated number tables, and book links. It
also includes seeded reducer/simulator laws, worker π-protocol interleavings, the async
reification harness, and one behavior suite per live UI control family.
Current baseline: 901 tests across 122 files. See [docs/testing.md](docs/testing.md) and
[State management](docs/state-management.md).

## Deployment

Published at https://patrickmockridge.github.io/poker-range-analyzer/ with the book at
`/book/`.

```bash
npm run deploy
```

The deploy script builds the book and the app, then publishes `dist/` to the `gh-pages` branch.
The book is copied into `dist/book` before publishing, so the branch replacement does not drop
it. See [docs/deployment.md](docs/deployment.md).

## Limitations

Profiles are assumptions, not GTO. EV is one street with no re-raises or future betting. Draw
equity and EV are postdraw-only. Simulator opponents use the same model rather than a solver;
draw tables are capped at five seats in the simulator. Model outputs are Monte Carlo estimates
with confidence intervals. See [docs/limitations.md](docs/limitations.md) and the book's
[Assumptions and limits](https://patrickmockridge.github.io/poker-range-analyzer/book/reference/assumptions-and-limits.html)
page.
