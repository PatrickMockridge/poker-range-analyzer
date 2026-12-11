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
2. The <span class="ui" data-control="analyzer.range.grid">grid</span> shows one weighted cell
   per starting hand class. The notation below it lists the combos behind the class.
3. Choose a starting baseline with <span class="ui" data-control="analyzer.range.preset">Preset</span>
   when you want a known chart instead of a blank range.

### Paint weights

1. Pick a brush weight with <span class="ui" data-control="analyzer.range.brush">0 / 25 / 50 / 75 / 100</span>,
   or drag <span class="ui" data-control="analyzer.range.brush-slider">Custom weight</span> for
   an in-between value.
2. Click or drag across <span class="ui" data-control="range.grid.cell">a grid cell</span> to
   paint that weight. Right-click or press Backspace to erase. The 169 cells share one family;
   the same gesture works on every cell.

### Choose the source for an action

1. Select an action in the timeline, then use
   <span class="ui" data-control="analyzer.range.source">Source</span>:
   **Model** reweights by the profile, **Carry** keeps the previous range, **Chart** applies a
   preset, and **Pinned range** keeps a manual edit.
2. When the source is Chart, choose the chart with
   <span class="ui" data-control="analyzer.range.chart">Chart</span>.

### Import and export notation

1. Type or paste range text into <span class="ui" data-control="notation.text">the notation box</span>.
   The notation follows the [range notation reference](../reference/range-notation.md).
2. Press <span class="ui" data-control="notation.import">Import</span> to replace the range.
3. Press <span class="ui" data-control="notation.copy">Export / copy</span> to copy the current
   range back out.
4. Tick <span class="ui" data-control="notation.merge">Merge</span> to add the typed hands to the
   existing range instead of replacing it.

### The variant analyzers

Omaha and draw use class lists instead of the 13×13 grid. The same ideas apply:

1. Start from <span class="ui" data-control="variant.range.preset">Preset</span>, or type class
   notation into <span class="ui" data-control="variant.range.notation">Notation</span> and press
   <span class="ui" data-control="variant.range.apply-notation">Replace starting range</span>.
2. Filter the class list with <span class="ui" data-control="variant.range.search">Search classes</span>,
   then set each class's weight with <span class="ui" data-control="variant.range.class-weight">class weight</span>.
3. Choose <span class="ui" data-control="variant.range.source">Source</span> (Model, Carry, Chart,
   or Manual) and, for a chart, <span class="ui" data-control="variant.range.chart">Chart</span>.
4. Pin the visible posterior with <span class="ui" data-control="variant.range.pin">Pin posterior range</span>,
   remove the pin with <span class="ui" data-control="variant.range.clear-pin">Clear pin</span>,
   or write a manual range in <span class="ui" data-control="variant.range.manual-notation">Manual notation</span>
   and commit it with <span class="ui" data-control="variant.range.apply-manual">Set manual range</span>.

<figure class="screenshot">
  <img src="../images/app/03-range-tab.png" alt="The Hold'em Range tab showing the weighted grid, notation editor, and action source controls." />
  <figcaption>The Range tab. Prior and Posterior show the range before and after the selected action; the grid, notation editor, and source controls all describe the same range.</figcaption>
</figure>

## What the app did

Painting a cell dispatches a weight change for that class at the selected node. Import parses
the notation, reports errors without changing the range, and applies only a valid parse. The
source switch does not rewrite weights: it changes which range the next action uses, so you can
keep a manual pin and switch back to the model without losing either.

Prior and posterior are two readings of the same node. The posterior is the prior reweighted by
the likelihood of the action under the player's profile and the trust level.

## Try it

1. Load the semi-bluff example on the Range tab.
2. Select the flop bet in the timeline and compare Prior with Posterior.
3. Set Source to Carry, then back to Model; watch the posterior change without painting anything.
4. Copy the notation, clear the range, and paste it back with Merge ticked.

## Common mistakes

- **Painting while the grid is read-only.** A Model or Carry source is computed; switch the
  source to Pinned or edit the starting range instead.
- **Expecting Merge to overwrite.** Merge adds; Import replaces.
- **Confusing the two grids.** Prior is the range entering the action; Posterior is the range
  leaving it.

## Related concepts

- [How ranges become beliefs](../part-3-engine/ranges-to-beliefs.md)
- [Counting the sample space](../math/counting-the-sample-space.md)
- [Ranges as distributions](../math/ranges-as-distributions.md)
- [Range notation reference](../reference/range-notation.md)
