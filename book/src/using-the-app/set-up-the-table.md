# Set up the table, board, and hole cards

Use this chapter to build a hand from scratch: the game, the players, the blinds, the button,
the board, and the hero's cards. Everything here changes the state the rest of the app reads.

## Before you start

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="range" data-setup="1" href="../../?example=holdem-turn-semi-bluff&amp;tab=range&amp;setup=1">Open an example with the setup panel expanded ↗</a>

## Do this

### Choose the game and betting structure

1. Pick the game with the persistent <span class="ui" data-control="analyzer.setup.variant">Game</span>
   selector: **Hold'em**, **Omaha Hi-Lo**, or **5-card draw**. The selector stays visible even
   when the setup panel is collapsed. Changing it clears the action line, hole cards, and
   ranges, so the app asks first when the hand is not empty.
2. Press <span class="ui" data-control="analyzer.setup.toggle">Show setup</span> to expand the
   betting, blind, and seat fields.
3. Pick the betting structure with <span class="ui" data-control="analyzer.setup.betting">Betting</span>:
   no-limit, pot-limit, or fixed-limit.
4. For fixed-limit games, set the small bet, big bet, and raise cap with
   <span class="ui" data-control="analyzer.setup.fixed-limit">Small bet / Big bet / Raise cap</span>.
5. Set the blinds and any ante with <span class="ui" data-control="analyzer.setup.blinds">Small blind / Big blind / Ante</span>,
   and choose who has the button with <span class="ui" data-control="analyzer.setup.button">Button</span>.

### Build the seats

1. Change a stack with <span class="ui" data-control="analyzer.setup.stack">Stack</span>.
2. Choose an opponent model with <span class="ui" data-control="analyzer.setup.profile">Profile</span>.
   The profiles are descriptions, not solvers: balanced, tight, lag, passive, station, and
   bluffy. Profile assignment lives here once; the Profile tab shows the assigned profile and
   edits its frequencies.
3. Open a seat's starting-range editor with
   <span class="ui" data-control="analyzer.setup.edit-range">Edit range</span>. The starting-range
   column labels the source (**Computed**, **Chart**, **Manual**, or **Scenario**). A newly added
   seat receives a computed prior for its assigned position; changing the button, stack, or
   blinds re-derives computed priors, while manual, chart, and scenario inputs are preserved in
   the single prior state.
4. Remove a seat with <span class="ui" data-control="analyzer.setup.remove-seat">Remove</span>, or
   add one with <span class="ui" data-control="analyzer.setup.add-seat">+ Add player</span>.
5. In the seat strip above the table, select the acting or focused seat with
   <span class="ui" data-control="analyzer.seat.select">seat</span>, add a player with
   <span class="ui" data-control="analyzer.seat.add">+ Add player</span>, or remove one with
   <span class="ui" data-control="analyzer.seat.remove">remove</span>. The variant analyzers use
   <span class="ui" data-control="variant.seat.select">seat select</span>,
   <span class="ui" data-control="variant.seat.add">add seat</span>, and
   <span class="ui" data-control="variant.seat.remove">remove seat</span>.
6. Start over with <span class="ui" data-control="analyzer.setup.clear-actions">Clear action line</span>
   (keep the table) or <span class="ui" data-control="analyzer.setup.reset">Reset</span> (return
   to the default hand).
7. Save or reopen a complete spot with
   <span class="ui" data-control="analyzer.spot.export">Export spot</span> and
   <span class="ui" data-control="analyzer.spot.import">Import spot</span>. The file is versioned
   JSON; import validates the spot before replacing the table.

### Set the hero's cards and the board

1. Pick each hero card with <span class="ui" data-control="hero.pick-card">Pick card</span>. A
   loaded scenario may pin the hero's hand; press <span class="ui" data-control="hero.unlock">Unlock</span>
   to edit it, and <span class="ui" data-control="hero.remove-card">remove</span> a card you no
   longer want.
2. The card popover opens from the slot trigger. Choose any of the 52 cards with
   <span class="ui" data-control="hero.choose-card">card</span> while completing an empty hand;
   when a partially locked hand still has empty slots, choosing a card uses
   <span class="ui" data-control="hero.replace-card">replace card</span>. Cards already used
   elsewhere are disabled.
3. Deal the board with <span class="ui" data-control="analyzer.board.add-flop">Add flop</span>,
   <span class="ui" data-control="analyzer.board.add-turn">Add turn</span>, and
   <span class="ui" data-control="analyzer.board.add-river">Add river</span>. Choose a board card
   with <span class="ui" data-control="analyzer.board.choose-card">card</span>, remove one with
   <span class="ui" data-control="analyzer.board.remove-card">remove card</span>, or clear the
   board with <span class="ui" data-control="analyzer.board.clear">Clear</span>.

<figure class="screenshot">
  <img src="../images/app/01-hand-setup.png" alt="The expanded hand setup panel showing the game, betting, blinds, and seat table." />
  <figcaption>Hand setup. Game, betting, blinds, and button are above the seat table; each row carries the label, position, stack, profile, range, and remove controls.</figcaption>
</figure>

## What the app did

Each control dispatches one declared action. Changing the game replaces the range
representation, board, and action line because the shapes are different. Adding or removing a
seat relabels positions and clears any action selection that no longer exists. Board additions
are checked against the street shape: a turn needs a flop, a river needs a turn, and no card can
appear twice.

Editing the hero's hand or the board does not change the beliefs of the other players; it
changes the cards those beliefs must avoid.

## Try it

Load the example with the setup panel open, then:

1. Change the big blind from 20 to 50 and watch the pot, call prices, and legal sizes move.
2. Remove the big blind and add a third player; check how the positions relabel.
3. Unlock the hero's hand, change one card, and watch the Range tab's combo counts change.

## Common mistakes

- **Adding a turn before a flop.** The board editor rejects it; deal the flop first.
- **Forgetting that a fixed-limit game needs a small bet and big bet.** The defaults come from
  the big blind, but you can override them.
- **Expecting a loaded hand to stay fixed.** Use Unlock when you want to edit a pinned hand.

## Related concepts

- [Positions, blinds, and betting order](../part-1-foundations/positions-and-order.md)
- [Setup, replay, and legal action](../part-3-engine/setup-and-replay.md)
