# 30-day study plan

This plan is a structure, not a contract. It assumes about 45–60 minutes a day of study and
some time playing or reviewing hands. The goal is not to finish the book in 30 days; it is to
build a repeatable study loop.

## How to use the plan

- **Study block:** read one chapter or review one worked example.
- **Drill block:** use the analyzer to reproduce a spot and test an assumption.
- **Play block:** play a session with one focus, or review a past session.
- **Review block:** write down one decision you would change and why.

If you miss a day, continue from where you left off. The plan is organized in weeks, not
strict days. If you are new to the app, start with [Open the analyzer and load a hand](../using-the-app/open-and-load.md)
and the rest of Part I.

## Week 1: foundations

**Goal:** rules, rankings, position, and the four buckets.

- Days 1–2: read the hand-anatomy and positions chapters. Drill the rankings until you can
  name a hand from any five cards.
- Day 3: read the equity, pot odds, and EV chapter. Compute required equity for five calls
  by hand.
- Days 4–5: read the ranges and buckets chapter. Use the Hold'em grid to build three ranges:
  a tight early-position range, a wide button range, and a big-blind defense range.
- Day 6: open a worked Hold'em example or a [Hold'em drill](../drills/holdem-drills.md).
  Predict the posterior before you look at the Range tab. Write down where you were wrong.
- Day 7: review. Write one paragraph on the difference between a hand and a range.

**Drill:** On every call you make this week, say the required equity out loud. Compare it with
your estimate of your equity.

## Week 2: the games

**Goal:** know the rules and the executive summary of each format.

- Days 8–9: read the Texas Hold'em chapter. Play 20 hands with a single focus: position.
- Days 10–11: read the Omaha Hi-Lo chapter. Count the two hole cards and three board cards on
  every hand. Open the quartering example.
- Days 12–13: read the 5-card draw chapter. Track the public draw counts for one session.
- Day 14: read the comparison chapter. Write one sentence on what changes between formats.

**Drill:** In Omaha, name the high hand and the low hand separately for every showdown. In
draw, predict the opponent's hand category from the draw count before the showdown.

## Week 3: the analyzer and strategy

**Goal:** use the tool's model correctly and start applying strategy.

- Day 15: read the setup and replay chapter. Build a hand from scratch and make an illegal
  action to see the error, following [Set up the table, board, and hole cards](../using-the-app/set-up-the-table.md).
- Day 16: read the ranges-to-beliefs chapter. Switch an action between Carry and Model with
  [Build and edit a range](../using-the-app/build-a-range.md).
- Day 17: read the profiles and trust chapter. Move the trust slider from 0% to 100% on a
  worked example, following [Set the profile and trust](../using-the-app/set-the-profile-and-trust.md).
- Day 18: read the composition chapter. Compare the before/after bars on a c-bet with
  [Read the Range and Composition tabs](../using-the-app/read-range-and-composition.md).
- Days 19–20: read the equity and EV chapters. Run equity and EV on the same spot with
  [Run equity](../using-the-app/run-equity.md) and [Run EV](../using-the-app/run-ev.md), then
  explain the difference.
- Day 21: read the preflop and flop strategy chapters. Pick one concept per session.

**Drill:** For every postflop action you review, write the range composition before and after.
If you cannot name the buckets, you do not know the range.

## Week 4: tough spots and tiers

**Goal:** apply ranges to marginal hands and strong opponents.

- Days 22–23: read the turn/river and semi-bluffing chapters. Pick two semi-bluff candidates
  and compare their EV.
- Days 24–25: read the bluffing and difficult-hands chapters. Review one marginal-hand
  decision from your own play.
- Day 26: read the strong-opponents chapter. Run the sensitivity table on the river example.
- Day 27: read the one-hand-four-levels chapter. Write your own four-level analysis of a hand
  you played.
- Day 28: read the beginner-intermediate and advanced-pro chapters. Make a list of three
  leaks.
- Day 29: read the format-strategy chapters. Pick one Omaha or draw concept to drill.
- Day 30: review the month. Update your checklist and choose one focus for the next 30 days.

**Drill:** Take one marginal hand and run the EV under four profiles. Write down which
decision is robust and which is exploitative.

## Session review template

For each reviewed hand, write:

- **Setup:** game, positions, stacks, blinds.
- **Action line:** every action, with pot sizes.
- **My range:** the hands I thought I had.
- **Opponent's range:** the hands I thought they had.
- **Composition:** value/medium/draw/air for both.
- **Price:** required equity for calls.
- **EV:** the candidate actions and the one I chose.
- **Assumption:** the profile, trust, or read that drove the range.
- **Result:** what happened.
- **Lesson:** one sentence I can use next time.

The result is the least important part. A good decision can lose; a bad decision can win. The
review is about the decision, not the outcome.

## Weekly metrics

Track a few simple numbers:

- number of hands played;
- number of hands reviewed;
- number of spots where you predicted the posterior correctly;
- number of spots where the decision changed when you moved the trust slider;
- number of leaks identified and fixed.

Do not track only win rate. Win rate is noisy and can reinforce bad habits. Track the quality
of the decisions.

## The twelve drills

Each drill is one decision with a predict step and an engine-generated answer. Rotate through
them as your drill block.

| Game        | Drills                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hold'em     | [Ace-king facing a three-bet](../drills/holdem-drills.md), [King-nine suited in the big blind](../drills/holdem-drills.md), [Continuation bet on a dry king-high flop](../drills/holdem-drills.md), [Combo draw facing a turn bet](../drills/holdem-drills.md), [River bluff with the ace of spades](../drills/holdem-drills.md), [Thin value with top pair](../drills/holdem-drills.md) |
| Omaha Hi-Lo | [Nut low draw facing a pot bet](../drills/omaha-drills.md), [Nut low on a paired board](../drills/omaha-drills.md), [Quartering risk on the river](../drills/omaha-drills.md)                                                                                                                                                                                                            |
| 5-card draw | [Two pair against a two-card draw](../drills/draw-drills.md), [Pair against a three-card draw](../drills/draw-drills.md), [Bluff-catching a two-card draw](../drills/draw-drills.md)                                                                                                                                                                                                     |

## Drills by level

### Beginner

- Name the five-card ranking of ten random hands.
- Compute required equity for five calls.
- Build a tight range and a wide range in the analyzer.
- Identify the draw count in five draw hands.

### Intermediate

- Predict the posterior after a bet before opening the Range tab.
- Compare a small bet and a large bet in the EV tab.
- Classify five flops by texture.
- Name one blocker for a bluff candidate.

### Advanced

- Run the sensitivity table under four profiles.
- Change the trust slider and find a decision that flips.
- Build a two-way Omaha range and check its composition.
- Write a multi-street plan for a semi-bluff.

### Pro

- Audit a session for assumptions that were wrong.
- Build a player-specific profile from notes.
- Compare the one-street EV with your multi-street intuition.
- Write a one-sentence rule for a recurring spot.

## A final note

The plan is not the point. The loop is the point: study, predict, compare, adjust, repeat. The
analyzer is a mirror. It shows you what your assumptions imply. The improvement comes from
changing the assumptions that do not survive contact with the table.
