# Build and edit a range

A range is the set of hands a player can hold, with a weight for each. This chapter covers the
two ways to edit one: painting the grid and typing notation. It also covers the source switch
that decides whether the model, the previous range, a chart, or a manual pin produces the range
at an action.

## Before you start

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="range" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=range&amp;setup=0">Open the turn semi-bluff on the Range tab ↗</a>

## Do this

### Read the grid before you paint

1. Choose <span class="ui" data-control="analyzer.range.grid-mode">Prior</span> to see the
   range before the selected action, or <span class="ui" data-control="analyzer.range.grid-mode">Posterior</span>
   to see it after.
2. The <span class="ui" data-control="range.grid.manual-cell">grid</span> shows one weighted cell
   per starting hand class. The notation below it lists the combos behind the class.
3. Choose the starting-range source with
   <span class="ui" data-control="analyzer.range.prior-kind">Computed / Chart / Manual</span>.
   **Computed** derives a frequency-weighted range from the seat's position, preflop role, and
   stack; **Chart** derives a frequency-weighted range from one of the ten-handed baselines'
   exact support with a boundary taper; **Manual** lets you paint or import.
   With Computed selected, set the role with
   <span class="ui" data-control="analyzer.range.prior-role">Preflop role</span>.
4. Switch the grid between inclusion weight and share of range with
   <span class="ui" data-control="analyzer.range.display-mode">Frequency / Share</span>. A cell
   reading 100% means the class is always included; its share tells you how much of the range it
   is.
5. Choose **Chart** as the source, then pick a starting baseline with
   <span class="ui" data-control="analyzer.range.preset">Chart</span>. The chart selector appears
   only in Chart mode; selecting a preset never silently changes the source.

### Paint weights

1. Pick a brush weight with <span class="ui" data-control="analyzer.range.brush">0 / 25 / 50 / 75 / 100</span>,
   or drag <span class="ui" data-control="analyzer.range.brush-slider">Custom weight</span> for
   an in-between value. The swatch shows the color the brush will paint.
2. Select a <span class="ui" data-control="range.grid.cell">grid cell</span> and the cell
   previews the brush weight immediately; the selected-cell readout shows its stored weight and
   the preview. Click or drag to commit that weight. Right-click or press Backspace to erase.
   The 169 cells share one family; the same gesture works on every cell.

### Choose the source for an action

1. Select an action in the timeline, then use
   <span class="ui" data-control="analyzer.range.source">Source</span>:
   **Model** reweights by the profile, **Carry** keeps the previous range, **Chart** applies a
   preset, and **Pinned range** keeps a manual edit.
2. When the source is Chart, choose the chart with
   <span class="ui" data-control="analyzer.range.chart">Chart</span>. Chart widths are
   frequency-weighted from the chart support with a boundary taper, not binary 100/0.

### Import and export notation

1. Type or paste range text into <span class="ui" data-control="notation.text">the notation box</span>.
   The notation follows the [range notation reference](../reference/range-notation.md).
2. Press <span class="ui" data-control="notation.import">Import</span> to replace the range.
3. Press <span class="ui" data-control="notation.copy">Export / copy</span> to copy the current
   range back out.
4. Tick <span class="ui" data-control="notation.merge">Merge</span> to add the typed hands to the
   existing range instead of replacing it.

### The variant analyzers

Omaha and draw use pattern rows instead of the 13×13 grid. A pattern is a rank multiset with
optional wildcards and an optional suit shape, such as `AA**`, `AKK*`, or `AKQJ/ds`. The
starting range is the prior. Every row carries a relative weight from 0 (off) to 100 (full);
weights are not shares, so 50 means half the normal density. The app reweights these same hands
by the recorded action and the Profile trust to make the posterior. Omaha Hi-Lo scores high and
low from the same hands; there is no separate low range.

1. Choose the starting-range source with
   <span class="ui" data-control="variant.range.prior-kind">Computed / Chart / Manual</span>.
   **Computed** derives a frequency-weighted pattern range from the seat's position, role, and
   stack; with Computed selected, set the role with
   <span class="ui" data-control="variant.range.prior-role">Preflop role</span>. Choose **Chart**
   as the source to reveal the preset selector
   <span class="ui" data-control="variant.range.preset">Preset</span>, or use the advanced
   notation editor: type into
   <span class="ui" data-control="variant.range.notation">Notation</span> and press
   <span class="ui" data-control="variant.range.apply-notation">Replace starting range</span>.
2. Add a hand pattern by choosing the ranks with
   <span class="ui" data-control="variant.range.pattern-ranks">rank slots</span> (Any is a
   wildcard), choosing an optional
   <span class="ui" data-control="variant.range.pattern-shape">suit shape</span>, and pressing
   <span class="ui" data-control="variant.range.add-pattern">Add pattern</span>. The builder
   reports the pattern's combo count and disables Add when no hands match or the pattern is too
   broad.
3. Set a pattern's density with
   <span class="ui" data-control="variant.range.pattern-weight">pattern weight</span>. The slider
   updates the row in place and the starting chart above the rows: 0 turns the pattern off but
   keeps the row, so you can restore it. The chart shows the weighted rank shares (or pattern
   weights for a very large range), not just the row label. Remove a row or an exact-hand pin
   with
   <span class="ui" data-control="variant.range.remove-pattern">remove</span>.
4. Choose <span class="ui" data-control="variant.range.source">Source</span> (Model, Carry, Chart,
   or Manual) and, for a chart, <span class="ui" data-control="variant.range.chart">Chart</span>.
5. Pin the visible posterior with <span class="ui" data-control="variant.range.pin">Pin posterior range</span>,
   remove the pin with <span class="ui" data-control="variant.range.clear-pin">Clear pin</span>,
   or write a manual range in <span class="ui" data-control="variant.range.manual-notation">Manual notation</span>
   and commit it with <span class="ui" data-control="variant.range.apply-manual">Set manual range</span>.

<figure class="screenshot">
  <img src="../images/app/03-range-tab.png" alt="The Hold'em Range tab showing the weighted grid, notation editor, and action source controls." />
  <figcaption>The Range tab. Prior and Posterior show the range before and after the selected action; the grid, notation editor, and source controls all describe the same range.</figcaption>
</figure>

## What the app did

**Computed** is the default source. The app builds a chart-derived class order, uses the seat's
position, preflop role, and stack-in-big-blinds to set a threshold and a mix band, and writes a
frequency for every class. Classes above the band are 100, classes inside it are partial, and
classes below it are 0. The summary reports the threshold, band, and full/mixed/off counts; the
combo line reports the weighted combos and the share of all 1326 combos. Changing the role,
button, stack, or blinds re-derives the computed prior without rewriting stored inputs. Choosing
**Chart** reveals the chart selector and derives a frequency-weighted range from the chosen
baseline's support with the same taper as Computed (authored `:NN` weights are preserved), so
Chart is analogue too. Painting or importing switches the source to **Manual** while keeping the
role, versus, chart id, and manual range in the one prior state; switching back restores them.
The source buttons are the only switch: the chart selector is absent unless Chart is active.

The grid's percentage is an **inclusion weight**, not a share of the range. A cell reading 100%
means the class is always included; the Share display shows how much of the range that class is.
Painting a cell dispatches a weight change for that class at the selected node. Import parses the
notation, reports errors without changing the range, and applies only a valid parse. The posterior
source switch does not rewrite weights: it changes which range the next action uses, so you can
keep a manual pin and switch back to the model without losing either.

Variant rows are stored as pattern entries. Adding a pattern that is already present updates
its row instead of duplicating it, and overlapping patterns give a hand the highest matching
weight. A zero-weight row stays visible but contributes no hands. Exact hands from a scenario
appear as chips under Exact hands rather than as patterns.

Prior and posterior are two readings of the same node. The posterior is the prior reweighted by
the likelihood of the action under the player's profile and the trust level.

## Try it

1. Load the semi-bluff example on the Range tab.
2. Select the flop bet in the timeline and compare Prior with Posterior.
3. Set Source to Carry, then back to Model; watch the posterior change without painting anything.
4. On the starting range, change the preflop role from Open to 3-bet and watch the combos and
   mixed classes fall. Switch the grid to Share and compare a class's inclusion weight with its
   share of the range.
5. Copy the notation, clear the range, and paste it back with Merge ticked.

## Common mistakes

- **Reading 100% as "100% of hands".** A cell weight is the class's inclusion frequency. Use the
  Share display or the combo line for the share of the range.
- **Painting while the grid is read-only.** A Model or Carry posterior is computed; switch the
  posterior source to Pinned or edit the starting range instead. Painting a computed starting
  range intentionally converts it to Manual.
- **Expecting Merge to overwrite.** Merge adds; Import replaces.
- **Confusing the two grids.** Prior is the range entering the action; Posterior is the range
  leaving it.

## Related concepts

- [How ranges become beliefs](../part-3-engine/ranges-to-beliefs.md)
- [Counting the sample space](../math/counting-the-sample-space.md)
- [Ranges as distributions](../math/ranges-as-distributions.md)
- [Range notation reference](../reference/range-notation.md)
