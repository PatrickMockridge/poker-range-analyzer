# Wet boards and the big-pot trap

You open K♠ Q♠ from the button. The big blind calls. The flop is 9♥ 8♥ 7♦. You bet, they
raise, you call. The turn is the 4♣. They bet, you call. The river is the 2♠. They shove. You
call because you have top pair and the pot is enormous. They show a set, or a straight, or a
flush draw that got there.

The hand was not a cooler in the way it feels. The pot was built on a board that favored the
caller's range, with a one-pair hand that was never a stack-off hand.

## The leak

Big pots do not just magnify wins and losses. They magnify **one-street errors**. A small
mistake on the flop — betting into a range that has more strong hands than yours — becomes a
stack decision by the river. The wet board is the multiplier.

The leak has three shapes:

- **Valuing top pair too highly on a coordinated board.** Top pair is a strong hand on a dry
  board and a marginal bluff-catcher on a wet one. The board changes the hand's job.
- **Building a pot you do not want to play.** A bet is a commitment decision. If you are not
  prepared to stack off, you should not build a pot that forces you to.
- **Ignoring who the board favors.** On 9-8-7, the caller has more straights, more sets, and
  more two pair than the preflop raiser. The raiser's range is stronger overall, but the
  caller's range is more concentrated on this board. They are different claims: range advantage
  is the whole distribution, nut advantage is the top tail.

## Why it happens

**You think in hand strength, not board texture.** "I have top pair" is a hand statement. "Top
pair on a board where the caller has all the straights" is a range statement. Only the second
one decides the pot size.

**You let the pot size choose you.** By the river, the pot is large and the call feels cheap
relative to the pot. The price is real, but the range that built the pot is the more important
fact. A cheap call against a value-heavy range is still a losing call.

**You forget the draws.** On a wet board, many of the opponent's bluffs are semi-bluffs with
real equity. That cuts both ways: they can apply pressure, and they can improve. The composition
of the range — value, medium, draw, air — is more useful than the label "bluff."

**You ignore the other players.** Multiway, the same bet is stronger because it has to get
through more ranges. Fold equity falls, value ranges tighten, and the pot is shared. A big pot
with one pair against two players is a different decision from the same pot heads-up.

## The fix

1. **Decide the pot size before you bet.** Ask: if I bet, what is the largest pot I am willing
   to play with this hand on this board? If the answer is "not this one," check or bet small.
2. **Name the range that continues.** Which hands call a bet, which hands raise, and which
   hands fold? On a wet board, the raising range is the one that matters. Count the value
   combinations and the semi-bluff combinations.
3. **Separate range advantage from nut advantage.** The preflop raiser often has the range
   advantage; the caller often has the nut advantage on coordinated boards. Bet less, or check
   more, when the nut advantage is not yours.
4. **Use the composition, not the label.** A range that is 40% draws is not the same as a range
   that is 40% air. The draw bucket has equity when called; the air bucket does not.
5. **Set a stack-off threshold before the river.** If the hand is not strong enough to stack
   off on this board, do not build a pot that makes folding painful. Pot control is a decision
   made on the flop, not the river.

<a class="open-in-analyzer" data-example="holdem-sidepot-river-seven" data-tab="pots" data-setup="0" href="../../?example=holdem-sidepot-river-seven&amp;tab=pots&amp;setup=0">Open the side-pot hand on the Pots tab ↗</a>

Look at how the pot is layered. Then open the Equity tab and compare each player's share with
the chips at risk. A large pot does not mean a large edge; the side-pot layers show who is
actually playing for what.

For the contrast, open the dry-board continuation-bet drill. The same bet size that is
reasonable on a dry king-high board is often too large on a wet board that favors the caller.

<a class="open-in-analyzer" data-example="drill-holdem-cbet-dry-king" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-cbet-dry-king&amp;tab=ev&amp;setup=0">Open the dry-board c-bet drill on the EV tab ↗</a>

## The arithmetic of the leak

Range advantage is a statement about the cumulative distribution; nut advantage is a statement
about the top tail. Count the combinations in each bucket and compare the top of the two
distributions. On 9-8-7, the caller's range has more straights, sets, and two pair; the raiser's
range has more overpairs and top pair. The board does not favor one range "in general"; it
favors one range at each strength threshold.

The side-pot hand is the chip version. Contributions of 500, 300, and 500 produce a 900 main
pot and a 400 side pot. The hero wins 400 chips (30.8% of 1,300) and the short stack wins 900
(69.2%). A large pot is not a large edge; the layers show the edge. See
[Ranges as distributions](../math/ranges-as-distributions.md) and
[Side pots and settlement](../math/side-pots-and-settlement.md).

## Notebook lab

"Whose range does this board favor?" is a statement about a distribution. Notebook 02 measures
action edge by board and range construction; notebook 05 draws the CDF.

<figure class="screenshot">
  <img src="../images/notebooks/range-cdf.png" alt="Cumulative distribution curves for tight and loose ranges on the same river board" />
  <figcaption>A lower CDF means more mass at stronger percentiles. Exact enumeration on the complete board; no Monte Carlo interval. The uncertainty is in the range and board assumptions, not the count. Notebook model; not an analyzer run. Full treatment in [05 Range advantage and equity realization](../notebooks/05-range-advantage.md).</figcaption>
</figure>

> **Notebook lab — board, range, and pot size.**
> In [02 Where range edge lives](../notebooks/02-range-edge.md#lab-prompts), restrict the frame to
> one board before plotting: `frame = frame[frame["board"] == "connected-low"]`. In
> [05 Range advantage and equity realization](../notebooks/05-range-advantage.md#lab-prompts),
> change the CDF entry from `beliefs["cdfs"][0]` to `[1]`.
>
> **Observe:** the board that favors one construction for small bets may not favor it for large
> ones. Range advantage is the whole CDF; nut advantage is the top tail. The quadrant lines are
> medians of this grid, not universal thresholds.
>
> **Reading order:** [the Part I notebook lab](notebook-lab.md).

## What to practice

- [Continuation bet on a dry king-high flop](../drills/holdem-drills.md) — the board where top
  pair and range advantage belong to the raiser.
- [Quartering risk on the river](../drills/omaha-drills.md) — a big-pot decision where the
  split-pot structure changes the price.
- [Worked tough spots](../examples/worked-tough-spots.md) — a multiway hand where the pot
  layers and the ranges disagree.

For one week, before you bet the flop in a single-raised pot, say the pot size you are building
toward. If the turn and river would make you uncomfortable, choose the smaller line now. Write
down the plan and compare it with what actually happened.

> **Fundamentals lens —** Top pair is not the nuts. On a wet board, it is often a bluff-catcher
> with a large pot attached.
>
> **Intermediate lens —** The board favors one range more than the other. Bet the boards your
> range owns; control the pot on the boards it does not.
>
> **Advanced lens —** Range advantage and nut advantage are different. The player with more
> strong hands overall is not always the player with the nuts on this board.
>
> **Pro lens —** The exploitative question is which player is more willing to stack off. Against
> a player who overvalues one pair, build the pot; against a player who only stacks off with
> the nuts, keep it small.
