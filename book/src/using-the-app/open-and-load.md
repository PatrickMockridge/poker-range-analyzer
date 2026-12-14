# Open the analyzer and load a hand

This chapter is the shortest path from a cold page to a hand you can explore. Every later
chapter in Part III starts from a page like this one.

## Before you start

<a class="open-in-analyzer" data-example="holdem-aa-vs-kk" data-tab="range" data-setup="0" href="../../?example=holdem-aa-vs-kk&amp;tab=range&amp;setup=0">Open aces versus kings in the analyzer ↗</a>

## Do this

1. Use the <span class="ui" data-control="app.mode">Analyzer / Simulator</span> switch in the
   header to choose a mode. The analyzer replays and studies a hand; the simulator deals and
   plays one.
2. Open <span class="ui" data-control="app.example-select">Load example…</span> and pick one of
   the bundled hands. The list is grouped into **Worked examples** and **Drills**. The app
   compiles the scenario, checks the action line, and replaces the current hand.
3. Load a hand from the book and use
   <span class="ui" data-control="app.example-book">Open in book</span> to jump to the chapter
   that explains it.
4. Set <span class="ui" data-control="app.precision">Simulation precision</span> to Fast,
   Standard, or Precise. It changes how many Monte Carlo trials the equity and EV jobs run.
5. Choose an appearance with <span class="ui" data-control="app.theme">Appearance</span> and one
   of the <span class="ui" data-control="app.theme.option">theme options</span>: Match system,
   Midnight, Ivory, Club, or High contrast. The choice is remembered in the browser.
6. Use <span class="ui" data-control="app.book-link">Book</span> to return to this manual at any
   time. It opens in a new tab.
7. If a link names an unknown example, the app shows a non-blocking banner. Press
   <span class="ui" data-control="app.example-error.dismiss">Dismiss</span> and keep working.

<figure class="screenshot">
  <img src="../images/app/02-seat-strip.png" alt="The analyzer after loading a Hold'em example, showing the seat strip and ranges." />
  <figcaption>The header, seat strip, and the loaded example. The seat strip is the quickest summary of who is in the hand and what each range contains.</figcaption>
</figure>

## What the app did

Loading an example is not a page reload. The scenario is compiled into analyzer state and
dispatched as one `LOAD_SCENARIO` action. That action replaces the seats, board, action line,
profiles, and the selected tab, and it increments the scenario nonce so any in-flight equity or
EV result from the previous hand is ignored.

The URL changes to the example query (plus any presentation overrides from the link), so a
reload reproduces the same hand.

## The seven inspector tabs

The right column answers seven different questions about the same hand.

| Tab         | Question it answers                                          |
| ----------- | ------------------------------------------------------------ |
| Range       | What hands can each player hold now?                         |
| Composition | How much of each range is value, medium, draw, or air?       |
| Profile     | What betting frequencies and trust produced that range?      |
| Equity      | How often does each player win, and how does the pot settle? |
| EV          | What is each legal action worth on this street?              |
| Pots        | How are contributions, side pots, and returns built?         |
| Coverage    | Which cards improve or connect with the selected range?      |

Each tab shows its question in the app, so the manual and the tool stay in the same
vocabulary. Part III has one task chapter for each of these, in order.

## Try it

Load `holdem-aa-vs-kk`, then load `holdem-turn-semi-bluff`. Watch which tab the second example
opens on and which seats change. The app is showing you that a scenario carries its own focus.
Then change the appearance and confirm the data colors and card faces stay legible.

## Common mistakes

- **Typing an example id into the page path.** Examples are selected by the `example` query
  parameter or the picker, not by a file path.
- **Expecting a slow job to survive a new hand.** Loading a scenario cancels equity, EV, and
  coverage work from the previous scenario by generation.
- **Changing precision after a run.** The result already on screen was produced at the old
  precision; rerun to apply the new one.

## Related concepts

- [Setup, replay, and legal action](../part-3-engine/setup-and-replay.md)
- [The mathematics of a decision](../math/overview.md)
- [The scenario loader](../reference/assumptions-and-limits.md)
