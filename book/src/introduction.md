# Introduction

Poker is not a game of cards. It is a game of **beliefs about cards**.

The cards are fixed: fifty-two of them, four suits, thirteen ranks. What changes is what
you think each player can hold. A player who has not acted could have almost anything. A
player who raises preflop from early position is telling you something. A player who checks
the flop, calls a turn bet, and then raises the river is telling you something different.
Every action is evidence. The skill is in updating the evidence correctly.

This book is about that skill. It is also the companion to **Poker Range Analyzer**, a tool
that makes the updating visible: you record an action line, choose what you believe about
each player, and the tool shows the range that remains, the equity it has, and the EV of
your choices. <a data-app href="../">Open the analyzer</a> in a separate tab while you read.

The analyzer is not a solver and this book is not a collection of solved charts. The
profiles are assumptions about how players behave. The ranges are beliefs. The numbers are
Monte Carlo estimates. Used honestly, those tools do something a hand chart cannot: they
show you _why_ a hand is difficult, _which_ assumption changes the decision, and _what would
have to be true_ for a different line to be better.

## Who this book is for

This book assumes you already play. You know the rules, you have table time, and you have
read enough poker to know what a range, a blocker, and a pot-odds calculation are. It does
not spend its opening teaching the deck.

It is written for the player whose results have plateaued: the player who is good enough to
see the next level but keeps paying for the same four mistakes. That player is not a
beginner. They are an intermediate player with a ceiling, and the ceiling is usually made of
range judgments rather than rules.

If you want the rules and the arithmetic, the [Refresher](part-1-foundations/hand-anatomy.md)
is at the back. It is optional. The book itself starts where the leaks start.

## Your ceiling

The four leaks that cap most intermediate win rates:

1. **Getting bluffed off overpairs.** A strong hand is treated as a strong range claim when the
   betting says otherwise.
2. **Overplaying draws and semi-bluffs.** The draw is real; the fold equity is never measured.
3. **Betting too often or too large with draws.** The size is chosen by feel instead of by the
   opponent's calling range.
4. **Losing big pots on wet boards.** A one-pair hand builds a pot that only a stronger range
   should play.

[Part I](where-youre-losing/overview.md) names each leak, explains why it survives after the
basics, and maps it to the chapters and drills that fix it. Read it first. It is the reason the
rest of the book exists. A short [notebook lab map](where-youre-losing/notebook-lab.md) follows
the diagnosis and maps each leak to the notebook that measures it.

Every strategy, math, and example chapter ends with four lenses: **Fundamentals**,
**Intermediate**, **Advanced**, and **Pro**. The lenses are not difficulty labels for the
reader. They are four different questions about the same hand. A strong player still needs the
fundamentals question — _what does my hand actually beat?_ — and an improving player can use the
pro question — _what is this player trying to make me believe?_

## The math, in one table

Poker is a decision problem under uncertainty. The app computes the uncertainty; this book
derives it. The table is the map from question to chapter to app surface.

| Question                                  | Chapter                                                 | App surface                                    |
| ----------------------------------------- | ------------------------------------------------------- | ---------------------------------------------- |
| How many hands can the opponent have?     | [Counting](math/counting-the-sample-space.md)           | Range tab, river second pair                   |
| What is the chance I improve?             | [Probability](math/probability-and-price.md)            | Equity tab, turn semi-bluff                    |
| What price am I getting?                  | [Probability](math/probability-and-price.md)            | EV tab, river second pair                      |
| What is a bet worth, including folds?     | [Expectation](math/expectation-and-decision-trees.md)   | EV tab, turn semi-bluff                        |
| How should this action change my belief?  | [Bayes](math/bayes-and-beliefs.md)                      | Range and Profile tabs, river second pair      |
| What is the shape of this range?          | [Distributions](math/ranges-as-distributions.md)        | Composition tab, river second pair             |
| How much can I trust a sampled number?    | [Monte Carlo](math/monte-carlo-and-uncertainty.md)      | Equity tab, precision and seed sweep           |
| Who wins which chips?                     | [Settlement](math/side-pots-and-settlement.md)          | Pots and Equity, side pot and Omaha quartering |
| Is the decision robust to my assumptions? | [Model risk](math/model-risk-and-decision-stability.md) | EV tab, generated sensitivity table            |
| How do I measure a leak?                  | [Notebook lab](where-youre-losing/notebook-lab.md)      | Notebooks 01–08, executed HTML                 |

The math part is not a prerequisite you endure before the poker. It is where the poker is
decided. Every later chapter points back to it.

## The one idea: ranges are beliefs

A **range** is the set of hands a player can hold, with a weight for each hand. A player
who opens from the button does not have one hand; they have a distribution. A player who
calls a large turn bet does not have every hand that called preflop; the call removes some
of them.

The analyzer stores ranges at the level of exact combinations. In Hold'em there are 1,326
two-card combinations, grouped into the familiar 13×13 grid of 169 classes. Omaha and
5-card draw use sparse combinations: 270,725 four-card Omaha hands and 2,598,960 five-card
draw hands. You do not have to think in those numbers at the table. You do have to think in
the shape of the distribution: strong hands, medium hands, draws, and air.

Those four groups are the analyzer's **buckets**:

| Bucket                | What it means                                            | Typical examples                                 |
| --------------------- | -------------------------------------------------------- | ------------------------------------------------ |
| **Value**             | Strong enough to bet for value and call a raise          | top pair good kicker, overpair, set, nut flush   |
| **Medium**            | Showdown value, but not strong enough to build a big pot | second pair, weak top pair, underpair            |
| **Draw / semi-bluff** | Not made yet, but has meaningful equity                  | flush draw, open-ended straight draw, combo draw |
| **Air / bluff**       | Little or no showdown value                              | missed draws, unpaired low cards, blockers       |

The names matter less than the consequence. Each bucket gets a different betting
frequency. Each action then changes the mix of buckets that remains. That is the engine of
everything in this book.

## What the analyzer shows

The app has seven inspector tabs. They answer seven different questions:

| Tab         | Question                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------- |
| Range       | What hands can this player hold now?                                                        |
| Composition | How much of each range is value, medium, draw, or air?                                      |
| Profile     | What betting frequencies and trust produced that range?                                     |
| Equity      | If the ranges went to showdown, how often does each player win and how does the pot settle? |
| EV          | What is each legal action worth on this street, including fold equity?                      |
| Pots        | Where did the chips go: main pot, side pots, returns, and dead money?                       |
| Coverage    | Which next or replacement cards improve or connect with this range?                         |

Each tab shows its question in the app, so you can read the tool and the book in the same
vocabulary. [Part III](using-the-app/open-and-load.md) is the task-by-task manual.

Two caveats are built into the tool and into this book:

1. **The profile is an assumption.** The analyzer's six profiles are useful starting
   points, not a claim about how your opponent actually plays.
2. **The EV model is one street.** Opponents fold or call; there are no future streets and
   no re-raises. The number is a decision aid, not a full game-tree solution.

The escape hatches are the **trust** slider, manual range pinning, and — most importantly —
your own observation. When the model and the player disagree, the player wins.

## How to read the book

[Part I](where-youre-losing/overview.md) is the diagnosis: four leaks, a self-test, and a map
to the material that fixes them. Start there.

[Part II](math/overview.md) is the mathematics: counting, probability, expectation, Bayes,
distributions, sampling, settlement, and model risk. It is the spine of the book. Each
chapter derives its formulas and ends with the app screen that computes them.

[Part III](using-the-app/open-and-load.md) is the app manual: ten tasks that take you from
loading a hand to running equity and EV, then playing and reviewing a simulated hand.

[Part IV](part-3-engine/ranges-to-beliefs.md) is the analyzer's implementation: how ranges
become beliefs, how profiles and trust work, and what equity and EV do and do not include.
[Part V](part-4-strategy/preflop.md) is strategy: texture, semi-bluffs, bluffs, marginal
hands, and strong opponents. [Part VI](part-2-games/executive-summary.md) covers what changes
in Omaha Hi-Lo and 5-card draw; [Part VII](part-5-format-strategy/omaha-strategy.md) is
format-specific strategy.

[Part VIII](examples/worked-holdem.md) contains eight worked hands with boards, action lines,
hand arithmetic, and engine-generated numbers. [Part IX](drills/how-to-drill.md) contains
twelve one-decision drills. [Part X](part-6-tiers/beginner-intermediate.md) is progression:
the intermediate plateau, the advanced game, and one hand analyzed at four levels.
[Part XI](notebooks/index.md) is the statistical notebook reference shelf: eight runnable
notebooks that count combinations, map range edge and variance, and draw the EV, confidence, and
Bayesian flows that the math chapters derive. Start from the
[Part I notebook lab map](where-youre-losing/notebook-lab.md); the shelf is the full treatment.
The notebooks use a separate, parity-checked Python model; they are labelled as notebook
simulations, not analyzer runs. The [Refresher](part-1-foundations/hand-anatomy.md) and
[Reference](reference/range-notation.md) collect the rules, notation, formulas, glossary, model
assumptions, and a 30-day study plan.

There are two reading paths. **Math first** (recommended) reads Part II before the manual; you
will recognize each control as the instrument for a derivation you have already seen. **App
first** reads Part III, then Part II; you will have buttons in mind when the notation arrives.
Either way, the math part is where the reasons live. Use Part XI when you want to manipulate the
sample space rather than read about it.

Each worked example and drill has an **Open this hand in the analyzer** link. The link loads
the exact scenario, and often opens the exact tab. You can then change a profile, move the
trust slider, edit a range, or run equity and EV yourself.

> **A note on certainty.** A range estimate is not a promise. When this book says "the
> range is mostly value," it means "under the stated assumptions, the model assigns most of
> the weight to value hands." If the player is a maniac, the assumption is wrong. The four
> leaks are where better assumptions start; the rest of the book is about knowing when a
> better assumption changes the decision.
