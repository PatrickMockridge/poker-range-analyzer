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

### Workflow

- Added an optional random seed.
- Added versioned JSON spot export/import.
- Preset labels now reflect the loaded BTN/BB ranges.
- Added a PR verification workflow and a rollback runbook.

### Known limits

- Draw equity and EV remain postdraw-only; predraw pricing is documented as out of scope.
- The 250,000 active-combination cap remains below a full Omaha or draw range.
- The range-advantage definition is documented as a CDF; the app still shows bucket shares.
