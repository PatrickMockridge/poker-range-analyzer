# Read the Range, Composition, and Coverage tabs

The Range tab shows which hands remain. The Composition tab rolls the same hands into four
buckets so you can see the shape of a range at a glance: value, medium, draw, and air. Use them
together: the grid gives detail, composition gives the summary.

## Before you start

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="composition" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=composition&amp;setup=0">Open the semi-bluff on the Composition tab ↗</a>

## Do this

1. Choose an inspector tab with
   <span class="ui" data-control="analyzer.inspector.tab">Range / Composition / Profile / Equity / EV / Pots / Coverage</span>.
   The variant analyzers use <span class="ui" data-control="variant.inspector.tab">the same seven tabs</span>.
2. Select an action in the timeline to set the node. Both tabs now describe the range at that
   point in the hand.
3. On **Range**, read the combo count and the node badges. A node summary tells you how many
   combos the range contains before and after the action.
4. On **Composition**, read the four bars. The outline is the prior; the fill is the posterior.
   The assumption line names the profile and trust that produced the posterior.
5. Read the kept and dropped lists. They name the classes that gained or lost the most weight.
6. Warnings call out degenerate assumptions, such as a range with no value hands or a board that
   removes most of a range.
7. On **Coverage**, choose the question you want to ask with
   <span class="ui" data-control="coverage.metric">Metric</span>: how often the next card
   improves the range, makes two pair or better, makes a pair or better, or completes a draw.
   Hold'em and Omaha show a 13×4 card grid for the next board card; draw shows replacement cards.
   The table repeats the exact shares, and a sampled Omaha or draw run states how many combos it
   used. A running job can be stopped with
   <span class="ui" data-control="coverage.cancel">Cancel</span>.

<figure class="screenshot">
  <img src="../images/app/04-composition-tab.png" alt="The Composition tab showing value, medium, draw, and air bars before and after an action." />
  <figcaption>Composition. The bars compare the prior (outline) with the posterior (fill); the kept and dropped lists explain which classes moved.</figcaption>
</figure>

## What the app did

Composition is a projection of the posterior, not a separate calculation. Every combo is
classified once by its made-hand strength on the current street, then the classes are summed by
weight. Changing a profile, a frequency, or the trust slider changes the posterior, which
changes the buckets. Painting the grid changes the prior, and the next action's posterior is
computed from it.

For Omaha the four buckets split high and low. For draw the draw tab also shows the public
draw-count distribution, so you can compare the hands that drew zero, one, two, or three cards.

Coverage is a second projection of the same range. For each unseen card, the app re-evaluates
every weighted combo with that card added and sums the mass that improves, makes a strong hand,
makes a pair, or completes a draw. The board-connection row answers the reverse question: how
much of the range already holds each board rank and suit. Draw has no public board, so its
Coverage tab asks which replacement card improves the range. Omaha is stride-sampled and says so.

<figure class="screenshot">
  <img src="../images/app/09-coverage-tab.png" alt="The Coverage tab showing a 13-by-4 grid of next cards coloured by how often they improve the range." />
  <figcaption>Coverage. Each of the 52 cards shows the share of the current range that improves, makes a strong hand, or connects with the board; the table repeats the exact numbers.</figcaption>
</figure>

The four bucket shares are **not** a CDF. Range advantage is a first-order stochastic dominance
statement and nut advantage is mass in the top tail; both are defined in
[Ranges as distributions](../math/ranges-as-distributions.md). The app shows bucket shares as a
coarse proxy and does not display a CDF or a threshold selector. Coverage is a per-card share,
not a CDF.

## Try it

1. Open the example on Composition and note which bucket dominates.
2. Change the opponent's profile from Tight to Calling Station on the Profile tab, then return to
   Composition.
3. Move the trust slider from 0% to 100% and watch the bars converge toward the prior or the
   model.
4. Select the previous action and compare the same buckets one street earlier.

## Common mistakes

- **Reading the posterior as certainty.** It is a weighted set of hands under the stated
  profile and trust, with sampling error in the equity that follows.
- **Comparing buckets across variants.** Omaha high and low are separate shares; do not add them
  into one percentage without reading the labels.
- **Treating bucket shares as a CDF.** Value/medium/draw/air shares are a coarse proxy for the
  distribution, not a first-order stochastic dominance comparison.
- **Forgetting the selected node.** The tabs describe the selected action, not always the end
  of the hand.

## Related concepts

- [Ranges, sizing, and the four buckets](../part-1-foundations/ranges-and-buckets.md)
- [Ranges as distributions](../math/ranges-as-distributions.md)
- [Composition and bucket diagnostics](../part-3-engine/composition.md)
