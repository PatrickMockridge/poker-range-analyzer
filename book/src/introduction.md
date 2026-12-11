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
show you _why_ a hand is difficult, _which_ assumption is doing the work, and _what would
have to be true_ for a different line to be better.

## Who this book is for

The book is written in layers:

- **Beginner.** Learn the rules, the order of play, what equity and pot odds mean, and how
  to stop thinking only about your own two cards.
- **Intermediate.** Build ranges by position, understand board texture, and start using
  fold equity and blockers instead of guessing.
- **Advanced.** Read range composition, compare candidate EVs, and recognize when a spot is
  defined by a narrow range rather than by your absolute hand strength.
- **Pro.** Treat every range as a model with inputs. Calibrate trust, audit assumptions,
  exploit specific opponents, and know when the one-street model stops being enough.

Every strategy and example chapter ends with four lenses: **Beginner**, **Intermediate**,
**Advanced**, and **Pro**. The lenses are not difficulty labels for the reader. They are
four different questions about the same hand. A pro still needs the beginner question —
_what does my hand actually beat?_ — and a beginner can benefit from the pro question —
_what is this player trying to make me believe?_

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

The app has six inspector tabs. They answer six different questions:

| Tab         | Question                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------- |
| Range       | What hands can this player hold now?                                                        |
| Composition | How much of each range is value, medium, draw, or air?                                      |
| Profile     | What betting frequencies and trust produced that range?                                     |
| Equity      | If the ranges went to showdown, how often does each player win and how does the pot settle? |
| EV          | What is each legal action worth on this street, including fold equity?                      |
| Pots        | Where did the chips go: main pot, side pots, returns, and dead money?                       |

[Part I](using-the-app/open-and-load.md) is a task-by-task manual for these tabs and for the
simulator. Read it with the app open.

Two caveats are built into the tool and into this book:

1. **The profile is an assumption.** The analyzer's six profiles are useful starting
   points, not a claim about how your opponent actually plays.
2. **The EV model is one street.** Opponents fold or call; there are no future streets and
   no re-raises. The number is a decision aid, not a full game-tree solution.

The escape hatches are the **trust** slider, manual range pinning, and — most importantly —
your own observation. When the model and the player disagree, the player wins.

## How to read the book

Part I is the user manual: ten tasks that take you from loading a hand to running equity and
EV, then playing and reviewing a simulated hand. If you want to use the app now, start there.

Part II covers the rules and arithmetic every poker player needs. Part III explains Hold'em,
Omaha Hi-Lo, and 5-card draw. Part IV is the analyzer's mental model: how ranges become
beliefs, how profiles and trust work, and what equity and EV do and do not include. Part V is
strategy: texture, semi-bluffs, bluffs, marginal hands, and strong opponents. Part VI is
format-specific strategy. Part VII is organized by skill tier, including one hand analyzed at
four levels. Part VIII contains eight worked hands with boards, action lines, and
engine-generated numbers. Part IX contains twelve one-decision drills. The reference pages
collect notation, the glossary, the model's assumptions, and a 30-day study plan.

Each worked example and drill has an **Open this hand in the analyzer** link. The link loads
the exact scenario, and often opens the exact tab. You can then change a profile, move the
trust slider, edit a range, or run equity and EV yourself.

> **A note on certainty.** A range estimate is not a promise. When this book says "the
> range is mostly value," it means "under the stated assumptions, the model assigns most of
> the weight to value hands." If the player is a maniac, the assumption is wrong. The next
> chapter is about making better assumptions — and the rest of the book is about knowing
> when a better assumption changes the decision.
