# Record and repair the action line

The action line is the hand's history. Every street, seat, action, and size in it drives the
replay: whose turn it is, what is legal, the pot, and the beliefs. This chapter shows how to
record an action and how to repair one you recorded wrongly.

## Before you start

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="ev" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=ev&amp;setup=0">Open a completed river hand ↗</a>

## Do this

### Read the line

1. Each row in the timeline is one action. Select a row with
   <span class="ui" data-control="analyzer.timeline.action">action</span> to focus the node the
   Range and Composition tabs describe.
2. Remove an action and everything after it with
   <span class="ui" data-control="analyzer.timeline.truncate">truncate</span>. The app refuses to
   delete through an illegal point; fix the line instead.
3. The variant analyzers use <span class="ui" data-control="variant.timeline.action">action</span>
   and <span class="ui" data-control="variant.timeline.truncate">truncate</span> the same way.

### Add the next action

The **Next action** panel always describes the legal actor and the prices.

1. Press <span class="ui" data-control="analyzer.entry.check">Check</span> when there is no bet.
2. Press <span class="ui" data-control="analyzer.entry.call">Call N</span> to match the current
   bet. The button shows the exact amount.
3. Press <span class="ui" data-control="analyzer.entry.fold">Fold</span> to end that player's
   participation.
4. For a bet, choose a fraction with
   <span class="ui" data-control="analyzer.entry.bet-fraction">1/3 / 1/2 / 3/4 / Pot</span>,
   type an exact size in <span class="ui" data-control="analyzer.entry.bet-input">Bet amount</span>,
   and commit with <span class="ui" data-control="analyzer.entry.bet-confirm">Bet N</span>.
5. For a raise, use
   <span class="ui" data-control="analyzer.entry.raise-fraction">raise fractions</span>,
   <span class="ui" data-control="analyzer.entry.raise-input">raise-to amount</span>, and
   <span class="ui" data-control="analyzer.entry.raise-confirm">Raise to N</span>.
6. Press <span class="ui" data-control="analyzer.entry.all-in">All-in</span> to commit the
   remaining stack.
7. Choose how the action updates the range with
   <span class="ui" data-control="analyzer.entry.source">Range source</span>: Model, Carry, or a
   preset chart. Pick the chart with <span class="ui" data-control="analyzer.entry.preset">Preset chart</span>.

### Record variant actions

Omaha Hi-Lo and 5-card draw add their own shapes.

1. The variant entry panel exposes <span class="ui" data-control="variant.entry.fold">Fold</span>,
   <span class="ui" data-control="variant.entry.check">Check</span>, and
   <span class="ui" data-control="variant.entry.call">Call N</span>.
2. Size a bet with <span class="ui" data-control="variant.entry.bet-size">size buttons</span>,
   <span class="ui" data-control="variant.entry.bet-input">bet input</span>, and
   <span class="ui" data-control="variant.entry.bet-confirm">Add bet</span>; size a raise with
   <span class="ui" data-control="variant.entry.raise-size">raise sizes</span>,
   <span class="ui" data-control="variant.entry.raise-input">raise-to input</span>, and
   <span class="ui" data-control="variant.entry.raise-confirm">Add raise</span>.
3. Choose the range update with <span class="ui" data-control="variant.entry.source">Range source</span>
   and, for charts, <span class="ui" data-control="variant.entry.chart">Chart</span>.
4. In the draw round, press <span class="ui" data-control="variant.entry.draw-stand">Stand pat</span>
   or one of <span class="ui" data-control="variant.entry.draw-count">Draw 1 … Draw 5</span>.
5. For a draw with known cards, toggle the discards with
   <span class="ui" data-control="variant.entry.discard-toggle">card toggles</span>, choose each
   replacement with <span class="ui" data-control="variant.entry.replacement-pick">Replacement N</span>,
   choose the card with <span class="ui" data-control="variant.entry.choose-card">card</span>,
   remove a staged replacement with
   <span class="ui" data-control="variant.entry.remove-replacement">remove</span>, and commit with
   <span class="ui" data-control="variant.entry.draw-exact">Draw N with exact cards</span>.
6. To record the draw without naming the replacements, use
   <span class="ui" data-control="variant.entry.draw-hidden">Draw N with hidden replacements</span>.
   The range then reflects the draw-count likelihood for the unknown cards instead of a known
   exchange.

## What the app did

An added action is appended with the next monotonically increasing id. The replay recomputes
turn order, the current bet, the pot, side-pot layers, and the legal actions for the new actor.
If the action is illegal—wrong street, wrong actor, a raise below the minimum—the app reports
the error and does not append it.

The range source is recorded on the action, not applied as a global setting. That is why the
same hand can use Carry for a blind-vs-blind call and Model for a river bet. Truncation removes
the selected action and all later actions, so the replay returns to the earlier state.

## Try it

1. Open the river example and read the last three rows.
2. Truncate the river bet, then re-add it with a different size.
3. Switch the new action's source from Model to Carry and compare the Range tab before and
   after it.
4. In a draw hand, record a Draw 2 without exact cards, then record another with exact cards;
   compare the Composition tab's draw-count distribution.

## Common mistakes

- **Somebody else is to act.** The panel names the actor; record their action first.
- **A fixed-limit raise beyond the cap.** The cap comes from the setup panel.
- **A pot-limit bet above the pot.** The input's maximum is the pot; the app rejects larger.
- **Truncating too far.** Truncate removes the selected row and every row after it.

## Related concepts

- [Hand replay and legal action](../part-3-engine/setup-and-replay.md)
- [5-card draw: predraw, draw, and postdraw](../part-2-games/five-card-draw.md)
