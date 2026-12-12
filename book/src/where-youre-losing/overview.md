# Where you're losing

You already know how to play. You have table time, you have read a few books, and you can
name the hands. The problem is not that you do not know what a range is. The problem is that a
few expensive mistakes keep repeating, and they are invisible in the results because the
results are noisy.

This book is about the next edge: removing the four mistakes that cap a win rate after the
rules and the basics are no longer the issue.

## The ceiling

A player's win rate stops improving for one of two reasons. Either the player is not learning
new spots, or the player is learning new spots while the same old spots keep leaking. Most
intermediate players are in the second group. They add a new continuation-bet pattern, a new
three-bet pot, a new blocker bluff, and the leaks underneath remain: the overpair folded for
the wrong reason, the draw bet too often into the wrong range, the big pot played on a board
that favored the caller.

The four leaks in this part are not beginner mistakes. They are the mistakes that survive
after a player knows the rules, because each one requires a range judgment, not a hand
judgment.

| Leak                            | What it looks like                                                                 | The range question                                                |
| ------------------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Overpairs and bluff-catching    | Folding aces to a river bet, or calling because "I have a strong hand"             | What does the betting range contain, and what price am I getting? |
| Draw overplay                   | Betting every flush draw, calling without the price, stacking off with a weak draw | How many ways can I win, and how often does the opponent fold?    |
| Semi-bluff frequency and sizing | Betting too often or too large with draws, then giving up                          | Which draws deserve aggression, and at what size?                 |
| Wet-board big pots              | Top pair or an overpair in a huge pot on a coordinated board                       | Whose range does this board favor, and how big a pot do I want?   |

Read the table honestly. Most players recognize at least two of the four as their own. The
recognition is the point. A leak you can name is a leak you can drill.

## Self-diagnosis

Answer these from your last ten sessions, not from your best ten hands.

1. When you folded a big pair on the river, did you count the value combinations and the bluff
   combinations, or did you decide from the story?
2. When you bet the turn with a draw, did you know how often the opponent had to fold for the
   bet to break even?
3. On a wet board in a big pot, did you choose the pot size, or did the pot size choose you?
4. When you called a large bet with one pair, did you know your equity against the range, or
   only your equity against the hand you hoped to see?

A "no" is not a character flaw. It is a missing measurement. The analyzer exists to make the
measurement cheap.

## How the parts fit

- [Part II](../math/overview.md) is the mathematics: counting, probability, expectation,
  Bayes, distributions, sampling, settlement, and model risk. Each leak below has an arithmetic
  section that points into it.
- [Part III](../using-the-app/open-and-load.md) is the app manual. Use it with the analyzer
  open.
- [Part IV](../part-3-engine/ranges-to-beliefs.md) explains how the app implements the math:
  how ranges become beliefs, why the profile is an assumption, and what the model does not
  include.
- [Part V](../part-4-strategy/preflop.md) is the strategy core: texture, polarization,
  semi-bluffs, bluffs, marginal hands, and strong opponents.
- [Part VI](../part-2-games/executive-summary.md) covers what changes in Omaha Hi-Lo and
  5-card draw; [Part VII](../part-5-format-strategy/omaha-strategy.md) is format strategy.
- [Part VIII](../examples/worked-holdem.md) has eight worked hands. [Part IX](../drills/how-to-drill.md)
  has twelve one-decision drills.
- [Part X](../part-6-tiers/beginner-intermediate.md) is progression: the intermediate plateau,
  the advanced game, and one hand analyzed at four levels.
- [Part XI](../notebooks/index.md) is the statistical notebook reference shelf. The
  [notebook lab](notebook-lab.md) is the Part I reading order: each leak maps to a notebook, a
  figure, and one parameter to change.
- The [Refresher](../part-1-foundations/hand-anatomy.md) is optional. It is there for the
  rules and arithmetic you may want to check, not because this book assumes you need them.

Before you read the leaks, try the self-test: count the combinations in a range, price a call,
and state one posterior in words. If any of the three is uncomfortable, Part II is the place to
start.

If you want the evidence behind a leak before the fix, start with the
[notebook lab](notebook-lab.md).

## The four lenses

Strategy chapters end with four lenses: **Fundamentals**, **Intermediate**, **Advanced**, and
**Pro**. They are four questions about the same hand, not four reader levels.

- **Fundamentals:** what does my hand actually beat?
- **Intermediate:** what does the action do to the range?
- **Advanced:** which assumption changes the decision, and what evidence would change it?
- **Pro:** what is the opponent trying to make me believe, and how do I exploit it?

A strong player still needs the fundamentals question. An improving player can use the pro
question. Read the lens that answers the question you are avoiding.

## What the model is not

The analyzer is not a solver, and this book is not a chart set. The profiles are assumptions
about how players behave. The ranges are beliefs. The numbers are Monte Carlo estimates. Used
honestly, the tool shows you _why_ a hand is difficult, _which_ assumption changes the decision,
and _what would have to be true_ for a different line to be better. When the model and the
player disagree, the player wins.

That is the standard for the rest of this book: not "what is the answer," but "what would I
have to believe for this answer to be right?"

## Start here

Open the second-pair hand and look at the river decision before you read the next chapter.

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="ev" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=ev&amp;setup=0">Open the river bluff-catcher on the EV tab ↗</a>

Ask one question: is this hand a value hand or a bluff-catcher? The answer decides the chapter
you need.

> **Fundamentals lens —** A pair is not automatically a call. Name what it beats.
>
> **Intermediate lens —** The price and the range decide together. Neither is enough alone.
>
> **Advanced lens —** The profile and the trust slider change the posterior. Test the decision
> under a tighter and a looser opponent.
>
> **Pro lens —** The most profitable adjustment is usually not a different hand; it is a better
> assumption about the player across the table.
