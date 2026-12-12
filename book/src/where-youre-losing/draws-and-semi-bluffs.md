# Draws and semi-bluffs you overplay

You open 8♠ 7♠ from the button. The big blind calls. The flop is K♠ 5♠ 2♦. You bet. The big
blind calls. The turn is the Q♥. You bet again, this time three-quarters of the pot. The big
blind raises all in. You call because you have a flush draw and a straight draw. You miss, and
the stack is gone.

The draw was real. The bet was not automatically wrong. The problem is that the bet and the
call were made without a number: how often does the opponent have to fold, and how much equity
do I have when they do not?

## The leak

A semi-bluff has two ways to win. The opponent can fold, or you can improve. That is why draws
are powerful. It is also why they are easy to overplay: the second way to win feels like a
guarantee, so the first way is never measured.

The leak has three shapes:

- **Betting every draw.** The draw is a reason to bet, not a command. A weak draw into a strong
  range is a donation with extra steps.
- **Betting too large.** A large semi-bluff needs more fold equity than a small one. If the
  opponent calls too much, the size turns a good bet into a bad one.
- **Calling without the price.** A draw that is behind is not automatically a call. The pot
  odds still apply, and implied odds are an assumption, not a promise.

## Why it happens

**You count outs, not folds.** Counting nine flush outs is easy. Estimating how often the
opponent folds is harder, so it gets skipped. The bet then feels free because the draw "has
equity," even when the fold equity is near zero.

**You overvalue the draw's quality.** A flush draw with the ace of the suit is not the same as
a flush draw with the seven. A combo draw with clean outs is not the same as a draw that makes
a second-best flush. The number of outs is only the first question; which outs they are is the
second.

**You ignore the number of opponents.** Fold equity is shared. Against one opponent, a bet can
win immediately. Against three, one caller is enough to remove the immediate win, and your draw
still has to improve. Multiway semi-bluffs need stronger draws and better blockers, not more
enthusiasm.

**You bet the turn and give up on the river.** A semi-bluff without a plan for the next street
is not a semi-bluff; it is a donation with a story. Decide before the bet what you will do when
called: which rivers you continue on, and which you abandon.

## The fix

1. **Name the two ways to win.** "I win now if they fold, and I win later if I improve." If the
   first number is close to zero, the bet is a value bet on the draw, not a semi-bluff.
2. **Estimate the fold frequency.** A pure bluff of size B into pot P needs the opponent to
   fold about `B / (P + B)` of the time. A pot-size bluff needs about half. A three-quarter-pot
   bluff needs about 43%. Your draw equity lowers the requirement, but it does not remove it.
3. **Choose the draw, not just the spot.** Prefer draws to the nuts, draws with blockers, and
   draws with clean outs. A weak flush draw on a paired board is not the same asset as a combo
   draw with the ace.
4. **Size for the range you are against.** Against a range that calls too much, use a smaller
   size or check. Against a range that folds too much, a larger size can be right. The size is
   a claim about the opponent's calling range.
5. **Plan the next street.** Before you bet, decide which turns and rivers you continue on. If
   the answer is "all of them," you are not semi-bluffing; you are stacking off.

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="ev" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=ev&amp;setup=0">Open the turn semi-bluff on the EV tab ↗</a>

Run EV and compare the bet sizes with check. Read the fold-equity and called-EV columns
together: the bet is not good because the draw is strong; it is good when the fold equity and
the called equity add up to more than the check.

Then open the combo-draw drill and predict the answer before you run it.

<a class="open-in-analyzer" data-example="drill-holdem-turn-combo-draw-price" data-tab="ev" data-setup="0" href="../../?example=drill-holdem-turn-combo-draw-price&amp;tab=ev&amp;setup=0">Open the combo-draw price drill on the EV tab ↗</a>

## The arithmetic of the leak

A bet of `B` into a pot of `P` needs a fold frequency `F* = B/(P + B)` if the called branch loses
the full bet (a pure bluff). With draw equity, the called branch is `C = E_called(P + 2B) − B`,
and the requirement is `F* = |C|/(P + |C|)` when `C < 0`. The turn semi-bluff is the
positive-called case: `P = 280`, `B = 93`, `C = 70.4`. The bet already makes money when called,
so it needs no folds; the table's 56.3% fold equity is a bonus, and the 188.9 EV reconciles with
the sampled all-fold frequency (Chapter 3).

The call side uses a different fraction. The combo-draw drill calls 140 into 420, so the
required equity is `140/560 = 25%`. The generated equity is 23.1% ±1.06 and the call EV is
−8.1 ±6.0. That is close, not a clear fold. The price is the call price `B/(P + 2B)`, not the
bluff frequency `B/(P + B)`. See [Probability and price](../math/probability-and-price.md) and
[Expectation and the decision tree](../math/expectation-and-decision-trees.md).

## Notebook lab

A semi-bluff is a fold branch plus a called branch. Notebook 07 draws that split.

<figure class="screenshot">
  <img src="../images/notebooks/fold-equity-sankey.png" alt="Sankey diagram splitting a bet's probability into fold and called branches, then into their endpoints" />
  <figcaption>Probability mass splits into the fold and called branches; the labels carry the chip contributions. Notebook model; not an analyzer run. Full treatment in [07 Fold equity and sizing](../notebooks/07-fold-equity.md).</figcaption>
</figure>

> **Notebook lab — two ways to win.**
> In [07 Fold equity and sizing](../notebooks/07-fold-equity.md#lab-prompts), change the spot id
> from `dry-ace-high-polarized-balanced` to `connected-low-balanced-loose`. In
> [04 Pot odds and EV trees](../notebooks/04-ev-trees.md#lab-prompts), change the bet list.
>
> **Observe:** when the called branch is positive, `F* = 0`; folds are a bonus. When it is
> negative, `F* = |C|/(P+|C|)`. The Sankey widths are probabilities, not chips. The model holds
> fold probability constant across sizes, so a size ranking is pot math.
>
> **Reading order:** [the Part I notebook lab](notebook-lab.md).

## What to practice

- [Combo draw facing a turn bet](../drills/holdem-drills.md) — the call side of the same
  question: price versus equity.
- [River bluff with the ace of spades](../drills/holdem-drills.md) — the blocker matters as
  much as the draw.
- [Worked 5-card draw hands](../examples/worked-draw.md) — in draw, the public draw count is
  the range information; the same fold-equity logic applies.

For one week, every time you bet a draw, write down the size, the pot, the break-even fold
frequency, and your estimate of the actual fold frequency. At the end of the week, compare the
estimates with the results. The gap is the leak.

> **Fundamentals lens —** A draw is not a made hand. You are betting on two ways to win, and
> both need a number.
>
> **Intermediate lens —** Fold equity plus draw equity has to beat the alternative. Check is an
> action, not a surrender.
>
> **Advanced lens —** Draw quality, blockers, and the number of opponents change the fold
> frequency more than the raw out count.
>
> **Pro lens —** The exploitative adjustment is about the opponent's calling range. Against a
> station, semi-bluff less and value bet more; against a folder, apply pressure with the draws
> that have the best blockers.
