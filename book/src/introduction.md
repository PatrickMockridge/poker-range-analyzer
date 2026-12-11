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

- **Range** — what hands does this player have now, and how did the action change the
  starting range? Hold'em uses the 13×13 grid; Omaha and draw use class lists.
- **Composition** — how much of the range is value, medium, draw, and air? Omaha splits
  high and low. Draw shows made hands, draws, and the public draw-count distribution.
- **Profile** — how often does this player bet, fold, call, or raise with each bucket?
- **Equity** — if everyone's current range went to showdown, how much of the pot would each
  player win? Side pots and hi/lo halves are settled separately.
- **EV** — at your decision, what is each candidate action worth in chips? This includes
  fold equity when opponents may fold.
- **Pots** — where did the chips go? Main pot, side pots, uncalled returns, and dead money.

Two caveats are built into the tool and into this book:

1. **The profile is an assumption.** The analyzer's six profiles are useful starting
   points, not a claim about how your opponent actually plays.
2. **The EV model is one street.** Opponents fold or call; there are no future streets and
   no re-raises. The number is a decision aid, not a full game-tree solution.

The escape hatches are the **trust** slider, manual range pinning, and — most importantly —
your own observation. When the model and the player disagree, the player wins.

## A first look at the interface

The screenshots below are from the analyzer. Most correspond to the worked examples in Part
VII; the header's Examples picker can load any of them.

<figure class="screenshot">
  <img src="images/app/01-hand-setup.png" alt="The hand setup panel with players, stacks, blinds, and range controls." />
  <figcaption>Hand setup: game, betting structure, seats, stacks, blinds, button, and starting ranges.</figcaption>
</figure>

<figure class="screenshot">
  <img src="images/app/02-seat-strip.png" alt="The seat strip showing positions, stacks, ranges, and equity." />
  <figcaption>The seat strip. Positions are derived from the button; ranges and equity update as the hand is replayed.</figcaption>
</figure>

<figure class="screenshot">
  <img src="images/app/03-range-tab.png" alt="The Hold'em range grid after a modelled action." />
  <figcaption>The Range tab. The grid shows the posterior range; the notation editor accepts or exports range text.</figcaption>
</figure>

<figure class="screenshot">
  <img src="images/app/04-composition-tab.png" alt="The composition tab with value, medium, draw, and air bars." />
  <figcaption>Composition. The bars compare the prior range with the range after the selected action.</figcaption>
</figure>

<figure class="screenshot">
  <img src="images/app/05-profile-tab.png" alt="The profile tab showing per-bucket frequencies and the trust slider." />
  <figcaption>Profile. Each bucket has its own bet, fold, call, and raise frequencies; trust controls how strongly the model applies.</figcaption>
</figure>

<figure class="screenshot">
  <img src="images/app/06-equity-tab.png" alt="The equity tab with side-pot shares and confidence intervals." />
  <figcaption>Equity. Each live player is sampled from their current posterior; side pots and hi/lo layers are settled separately.</figcaption>
</figure>

<figure class="screenshot">
  <img src="images/app/07-ev-tab.png" alt="The EV tab comparing candidate actions, fold equity, and required equity." />
  <figcaption>EV. Candidate actions are compared in chips from the decision point, with fold equity and called EV broken out.</figcaption>
</figure>

<figure class="screenshot">
  <img src="images/app/08-pots-tab.png" alt="The pots tab showing main pot, side pot, and uncalled returns." />
  <figcaption>Pots. Layers show which players are eligible for each part of the pot; folded money and uncalled bets are separated.</figcaption>
</figure>

The exact layout may change as the app evolves. The questions the tabs answer will not.

## How to read the book

Part I covers the rules and arithmetic every poker player needs. If you are new, read it in
order. Part II explains Hold'em, Omaha Hi-Lo, and 5-card draw, including a one-page
executive summary of each. Part III is the analyzer's mental model: how ranges become
beliefs, how profiles and trust work, and what equity and EV do and do not include. Part IV
is strategy: texture, semi-bluffs, bluffs, marginal hands, and strong opponents. Part V is
format-specific strategy. Part VI is organized by skill tier, including one hand analyzed
at four levels. Part VII contains eight worked hands with boards, action lines, and
engine-generated numbers. The reference pages collect notation, the glossary, the model's
assumptions, and a 30-day study plan.

Each worked example has an **Open this hand in the analyzer** link. The link loads the exact
scenario into the app. You can then change a profile, move the trust slider, edit a range,
or run equity and EV yourself.

> **A note on certainty.** A range estimate is not a promise. When this book says "the
> range is mostly value," it means "under the stated assumptions, the model assigns most of
> the weight to value hands." If the player is a maniac, the assumption is wrong. The next
> chapter is about making better assumptions — and the rest of the book is about knowing
> when a better assumption changes the decision.
