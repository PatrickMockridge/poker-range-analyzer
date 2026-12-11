# Read the pots and finish the hand

The Pots tab explains where every chip is. It shows contributions, the main pot and each side
pot, uncalled returns, and the dead money from folded players. Read it whenever a stack is short
or a player is all-in: the equity percentages are shares of the whole pot, but the layers decide
who can win which part.

## Before you start

<a class="open-in-analyzer" data-example="holdem-sidepot-river-seven" data-tab="pots" data-setup="0" href="../../?example=holdem-sidepot-river-seven&amp;tab=pots&amp;setup=0">Open the side-pot example on the Pots tab ↗</a>

## Do this

1. Open the **Pots** tab.
2. Read the gross pot and the contributions table. Each row shows what a player committed, what
   remains behind, and whether they are live, folded, or all-in.
3. Read the layers. The main pot includes every contribution up to the smallest live stack; each
   side pot covers the next layer. A short all-in player is eligible only for the layers they
   covered.
4. Read the returns. An uncalled portion of a bet comes back to the bettor; it is not part of the
   pot that is won.
5. Read the dead money. Folded contributions stay in the pot but their owners cannot win it.

<figure class="screenshot">
  <img src="../images/app/08-pots-tab.png" alt="The Pots tab showing the main pot, a side pot, and uncalled returns." />
  <figcaption>Pots. The layers show who is eligible for each portion; returns and dead money explain the chips that are not simply won.</figcaption>
</figure>

## What the app did

The replay builds the pot from the action line, not from the stack table. A contribution exists
because an action committed chips. When a player is all-in for less than the current bet, the
excess is either called by others into a side pot or returned. The equity engine uses the same
layers when it settles a sampled showdown, which is why the Equity tab's chips column can differ
from equity multiplied by the gross pot.

The tab has no controls: it is a projection of the replay. To change it, change the action line
or the stacks.

## Try it

1. Note which players are eligible for the side pot.
2. Truncate the all-in action and watch the layers collapse into the main pot.
3. Change a short stack in the setup panel and compare the layer boundaries.
4. Run equity and check that the chips column sums to the gross pot.

## Common mistakes

- **Adding equity percentages as if there were one pot.** A player's equity share is settled
  through the layers, so the chips column is the honest comparison.
- **Counting an uncalled bet as won money.** It is returned.
- **Forgetting dead money.** Folded chips enlarge the pot without giving their owner a chance
  to win it.

## Related concepts

- [Equity, side pots, and hi/lo settlement](../part-3-engine/equity-and-side-pots.md)
- [Side pots, split pots, and settlement](../math/side-pots-and-settlement.md)
- [Difficult hands in tight spots](../part-4-strategy/difficult-hands.md)
