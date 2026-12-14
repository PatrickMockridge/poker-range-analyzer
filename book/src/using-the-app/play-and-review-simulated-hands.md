# Play and review a simulated hand

The simulator deals a seeded hand, drives the opponents from the same profile and equity engine
as the analyzer, and lets you play the hero seat or spectate. Finished hands can be reviewed in
the analyzer with opponents hidden (the default) or revealed.

## Before you start

<a data-app data-mode="sim" href="../../?mode=sim">Open the simulator ↗</a>

The header switch is the other way in: use <span class="ui" data-control="app.mode">Simulator</span>
and the URL becomes `?mode=sim`.

## Set up a session

1. Expand the setup panel with <span class="ui" data-control="sim.setup.toggle">Show setup</span>.
2. Choose <span class="ui" data-control="sim.setup.variant">Game</span> and
   <span class="ui" data-control="sim.setup.betting">Betting</span>. Fixed-limit adds
   <span class="ui" data-control="sim.setup.fixed-limit">Small bet / Big bet / Raise cap</span>.
3. Set the number of players with <span class="ui" data-control="sim.setup.seats">Seats</span>.
   Draw games are capped at five seats.
4. Choose the hero seat with <span class="ui" data-control="sim.setup.hero">Hero</span>, or tick
   **Spectate (all AI)** to let every seat play itself.
5. Set <span class="ui" data-control="sim.setup.blinds">Small blind / Big blind / Ante</span> and
   <span class="ui" data-control="sim.setup.button">Button</span>.
6. Pin the deal with <span class="ui" data-control="sim.setup.seed">Seed</span>, or draw a new
   one with <span class="ui" data-control="sim.setup.seed-random">Randomize</span>. The same seed
   and session reproduce the same cards.
7. Configure each seat in the seat table: <span class="ui" data-control="sim.setup.seat-label">label</span>,
   <span class="ui" data-control="sim.setup.seat-stack">stack</span>,
   <span class="ui" data-control="sim.setup.seat-style">style</span>, and
   <span class="ui" data-control="sim.setup.seat-difficulty">difficulty</span>.
8. Press <span class="ui" data-control="sim.setup.start">Deal first hand</span> to begin, or
   **Start new session** after a hand.

## Play the hand

1. Use <span class="ui" data-control="sim.toolbar.autoplay">Auto-play hero</span> to let the
   engine act for you, or leave it off and act yourself.
2. Control the pace with <span class="ui" data-control="sim.toolbar.speed">Speed</span>.
3. Toggle opponent cards with <span class="ui" data-control="sim.toolbar.show-hands">Show cards / Hide cards</span>.
4. Use <span class="ui" data-control="sim.next-hand">Next hand</span> after a result, or
   <span class="ui" data-control="sim.setup.toggle">New session</span> to reset the stacks and
   seat settings.
5. If a session error appears, read it and press
   <span class="ui" data-control="sim.toolbar.dismiss-error">Dismiss</span>.

## The hero action panel

When it is your turn, the panel offers exactly the legal actions.

1. Press <span class="ui" data-control="sim.hero.fold">Fold</span>,
   <span class="ui" data-control="sim.hero.check">Check</span>, or
   <span class="ui" data-control="sim.hero.call">Call N</span>.
2. For a bet, drag <span class="ui" data-control="sim.hero.bet-slider">the bet slider</span>,
   use <span class="ui" data-control="sim.hero.bet-fraction">33% / 50% / 75% / Pot</span>, or
   press <span class="ui" data-control="sim.hero.bet-allin">All-in</span>, then commit with
   <span class="ui" data-control="sim.hero.bet-confirm">Bet N</span>. The sizing chart under the
   slider shows the chips added as a share of the pot and the stack left after the bet.
3. For a raise, use <span class="ui" data-control="sim.hero.raise-slider">the raise slider</span>,
   <span class="ui" data-control="sim.hero.raise-fraction">raise fractions</span>, or
   <span class="ui" data-control="sim.hero.raise-allin">All-in</span>, then commit with
   <span class="ui" data-control="sim.hero.raise-confirm">Raise to N</span>. The second sizing
   chart uses the additional chips over what you already committed.

## The draw round

In 5-card draw, the hero chooses discards after the predraw betting.

1. Toggle the cards to discard with <span class="ui" data-control="sim.draw.card">card buttons</span>.
2. Press <span class="ui" data-control="sim.draw.stand">Stand pat</span> to keep all five.
3. Press <span class="ui" data-control="sim.draw.confirm">Draw N</span> to replace the selected
   cards.

## Finish and review

1. When the hand ends, read the result panel: the heading, your net, the pots, the showdown, and
   the footer.
2. Press <span class="ui" data-control="sim.result.review-hidden">Review hidden</span> to open
   the hand in the analyzer with opponent cards hidden. This is the default and the honest
   review.
3. Press <span class="ui" data-control="sim.result.review-revealed">Review revealed</span> to
   open the same hand with the opponent cards shown as display-only cards.
4. Use <span class="ui" data-control="sim.next-hand">Next hand</span> or
   <span class="ui" data-control="sim.setup.toggle">New session</span>.

## History

1. Open the saved hands with <span class="ui" data-control="sim.toolbar.history">History</span>.
2. Turn off saving with <span class="ui" data-control="sim.history.incognito">Incognito</span>,
   or erase the saved hands with <span class="ui" data-control="sim.history.clear">Clear</span>.
3. Close the panel with <span class="ui" data-control="sim.history.close">Close</span>.
4. Review any saved hand with <span class="ui" data-control="sim.history.review">Review hidden / Review revealed</span>.

## Review in the analyzer

A review opens the analyzer with a banner naming the simulated hand.

1. Toggle the opponent cards with
   <span class="ui" data-control="review.toggle-reveal">Reveal opponents / Hide opponents</span>.
   Revealed cards are display-only; they do not become belief pins.
2. Press <span class="ui" data-control="review.exit">Back to simulator</span> to return.

While the review is open, the Range, Composition, Equity, EV, and Pots tabs work exactly as they
do for a book scenario. The difference is that you built the hand by playing it.

## What the app did

The simulator is a second reducer over a seeded session. It deals from the seed, asks the
engine for each opponent's action, and converts the completed hand into a validated review
scenario. The review path compiles that scenario and loads it like any other example, so the
analyzer never needs a second state model. Each simulated hand starts every seat from the
computed model prior for its variant and position; simulator hands do not use hand-painted,
chart, or saved manual prior overrides.

The hidden review is the teaching mode: you see the action line, the board, and the ranges, but
not the cards. Reveal is a separate display-only state that the equity and belief engines ignore.

## Try it

1. Deal a hand with Auto-play hero off and make three decisions yourself.
2. Review it hidden, then reveal the opponents.
3. Replay the same seed with a different opponent style and compare the review's ranges.

## Common mistakes

- **Treating revealed cards as evidence.** They are display-only; the beliefs were computed
  from ranges, not from the reveal.
- **Expecting a saved hand to include the reveal.** The history stores the hand; reveal is a
  view toggle.
- **Changing the seed mid-hand.** The seed is a session setting; start a new session to change it.

## Related concepts

- [Setup, replay, and legal action](../part-3-engine/setup-and-replay.md)
- [30-day study plan](../reference/study-plan.md)
