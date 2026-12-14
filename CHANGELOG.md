# Changelog

## Unreleased

### Correctness

- Variant equity and EV treat known folded cards as dead.
- All-in players are offered their draw turn in the correct seat.
- Hold'em EV follows the next actor instead of seat 0 only.

### Book

- Corrected the “sevens full” example title and the Omaha nut-low fold-equity explanation.
- Rewrote the thin-value sizing lesson to state the fixed-response caveat.
- Added six-profile sensitivity grids and clarified that the sensitivity table is a book table.

### User interface

- One canonical state per concept (`L-ONE`): one `PriorState` per seat with derived weights,
  one `ActionRangeState` union per action, one coverage job cell for all games, and one
  `RangeValue` per simulator seat.
- Chart is analogue, like Computed: it keeps the authored chart support and `:NN` weights and
  applies the same boundary taper, for starting priors and action Chart sources. Source switches
  preserve role, versus, chart id, and manual weights.
- Coverage uses the selected action node's posterior, splits candidate blockers from range
  blockers so a fixed hand no longer zeroes its own range, validates and resets the metric per
  variant, uses table semantics with unique per-variant columns, and removes the separate
  Hold'em sync path and wall-clock fallback.
- Added `L-ONE` and `U-PURPOSE`; made `U-DISPATCH`, `U-LOCAL`, `U-DISABLED`, multiplicity, and
  projection audits real (source attribute + Babel AST handler wiring, `LOCAL_CELLS` scan, intent
  table). Corrected manifest drift, removed phantom/duplicate control families, and merged
  simulator setup/next-hand families.
- EV badge and copy are keyed to the acting seat; Equity confidence headers read `±95% CI (pp)`;
  profile assignment lives only in Hand setup; spot schema v3 adds `PriorState` and action range
  unions with v1/v2 migration.
- The opening range is now computed by default: a chart-calibrated, frequency-weighted prior
  from position, preflop role, and stack depth, with mixed boundary frequencies.
- Added Computed / Chart / Manual starting-range sources, a preflop-role selector, a
  full/mixed/off summary, and a Frequency / Share grid display that distinguishes inclusion
  weight from share of range.
- Added the Coverage tab for all three games: exact next-card coverage for Hold'em, sampled
  board coverage for Omaha, and replacement-card improvement coverage for draw, with a table
  view and honest sample counts.
- Added the `L-PRIOR` and `U-COVERAGE` specification clauses.
- Every slider now has a live visual response: the paint-weight slider previews the selected
  grid cell, profile trust and frequencies drive a response chart, variant pattern weights drive
  a starting rank-share chart, and simulator bet/raise sliders drive sizing bars.
- Added the `U-RESPONSE` specification clause so a slider without a declared, tested response
  fails the spec audit.
- Removed the unreachable legacy range-panel component and its dead slider.

### Workflow

- Added an optional random seed.
- Added versioned JSON spot export/import.
- Preset labels now reflect the loaded BTN/BB ranges.
- Added a PR verification workflow and a rollback runbook.

### Notebooks

- Added eight statistical notebooks as Part XI of the book, with a pure-Python teaching model,
  seeded datasets, dark EV/confidence/Sankey figures, executed HTML, and downloadable sources.
- Added a reader-facing Part I notebook lab map and one notebook lab in each leak chapter and
  the two relevant Refresher chapters.
- Added `Book home` and `Lab prompts` sections to all eight shelf chapters, plus walkthroughs and
  backlinks for the existing figure embeds.
- Added a Node-only notebook manifest check to `book:check`; Python/Jupyter remain local
  pre-release tools and are not required by CI.

### Known limits

- Draw equity and EV remain postdraw-only; predraw pricing is documented as out of scope.
- The 250,000 active-combination cap remains below a full Omaha or draw range.
- The range-advantage definition is documented as a CDF; the app still shows bucket shares.
