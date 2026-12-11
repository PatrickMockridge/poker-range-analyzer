# Run equity and read side pots

Equity answers one question: if the remaining players showed down now, how often would each
one win, and how would the chips settle? The job samples every live player's posterior, deals
the missing board, evaluates the hands, and settles the pot including side pots and hi/lo
splits.

## Before you start

<a class="open-in-analyzer" data-example="holdem-sidepot-river-seven" data-tab="equity" data-setup="0" href="../../?example=holdem-sidepot-river-seven&amp;tab=equity&amp;setup=0">Open a three-way side-pot hand on the Equity tab ↗</a>

## Do this

1. Open the **Equity** tab.
2. Check the warnings first: a board that is too short for showdown, fewer than two live seats,
   or a replay error disables the run.
3. Press <span class="ui" data-control="analyzer.equity.run">Run equity</span>.
4. While it runs, read the progress line. Press
   <span class="ui" data-control="analyzer.equity.cancel">Cancel</span> to stop; the panel keeps
   the last completed result.
5. Read the table by player: equity, chips, win, tie, and the 95% interval. In a multi-pot hand
   the chips column is more useful than the raw win rate because it already applies the layers.
6. Read the meta row: trials, elapsed time, the seed, the pot, and a stale warning when the
   inputs changed after the run.
7. The variant analyzers use <span class="ui" data-control="variant.equity.run">Run equity</span>
   and <span class="ui" data-control="variant.equity.cancel">Cancel</span>. Omaha adds high,
   low, scoop, and quartered shares; draw adds a draw-count note.

<figure class="screenshot">
  <img src="../images/app/06-equity-tab.png" alt="Equity results for a three-way hand with a main pot and side pots." />
  <figcaption>Equity after a run. Each player's equity is a share of the whole pot; the chips column shows how the side-pot layers settle that share.</figcaption>
</figure>

## What the app did

The run builds an equity configuration from the current state and replay: the board, the dead
cards, each live player's posterior range, and the pot structure. The worker pool splits the
trials into shards, samples them, and merges the shard results by trial weight.

A result is tied to the inputs that produced it. Change the board, a range, a profile, trust, or
the action line and the meta row marks the result stale. Rerun to refresh it. Loading a new
scenario cancels work from the old one by generation, so a slow result cannot land on a new
hand.

## Try it

1. Run equity on the side-pot example and note the chips column.
2. Truncate the last action, rerun, and compare the pot and the intervals.
3. Change one opponent's profile and rerun; the equity moves within the range assumptions.
4. Run at Fast and then Precise precision; compare the interval widths.

## Common mistakes

- **Reading equity as a strategy.** Equity is a showdown share, not the EV of the current action.
  Use the EV tab for the decision.
- **Forgetting the stale marker.** A result computed before an edit is not the result for the
  current hand.
- **Ignoring the interval.** A 1–2 percentage-point interval can be the difference between a
  call and a fold at the margin.

## Related concepts

- [Equity, pot odds, and expected value](../part-1-foundations/equity-pot-odds-ev.md)
- [Monte Carlo, variance, and confidence](../math/monte-carlo-and-uncertainty.md)
- [Side pots, split pots, and settlement](../math/side-pots-and-settlement.md)
- [Equity, side pots, and hi/lo settlement](../part-3-engine/equity-and-side-pots.md)
