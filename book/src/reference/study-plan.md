# 30-day study plan

This plan is a structure, not a contract. It assumes about 45–60 minutes a day of study and
some time playing or reviewing hands. The goal is not to finish the book in 30 days; it is to
build a repeatable study loop around the four leaks.

## How to use the plan

- **Study block:** read one chapter or review one worked example.
- **Drill block:** use the analyzer to reproduce a spot and test an assumption.
- **Play block:** play a session with one focus, or review a past session.
- **Review block:** write down one decision you would change and why.

If you miss a day, continue from where you left off. The plan is organized in weeks, not
strict days. The [Refresher](../part-1-foundations/hand-anatomy.md) is optional; use it only
when a rule or formula needs checking.

## Week 1: diagnosis and counting

**Goal:** name the leaks, then build the counting foundation.

- Days 1–2: read [Where you're losing](../where-youre-losing/overview.md) and take the
  self-test. Pick the two leaks you recognize.
- Day 3: read the two leak chapters that match. Write one sentence on how each shows up in
  your own play.
- Days 4–5: read [Counting the sample space](../math/counting-the-sample-space.md) and
  [Probability, price, and the odds of improving](../math/probability-and-price.md). Do the
  practice questions with the book closed.
- Day 6: read the app manual chapters you need — open/load, set up, build a range, record the
  action line.
- Day 7: review. Write one paragraph on the difference between a hand and a range, and one
  paragraph on which leak cost the most last session.

**Math drill:** Count the combinations in one range with card removal. Price one call with
`call / (pot + call)`. Do both on paper before opening the app.

## Week 2: expectation, Bayes, and the model

**Goal:** understand what the analyzer computes and what it does not.

- Days 8–9: read [Expectation and the decision tree](../math/expectation-and-decision-trees.md)
  and [Bayes, likelihood, and the posterior range](../math/bayes-and-beliefs.md). Reconstruct
  the turn semi-bluff EV and the toy posterior table by hand.
- Day 10: read [Ranges as distributions](../math/ranges-as-distributions.md). Compare the
  composition before and after an action.
- Days 11–12: read [How ranges become beliefs](../part-3-engine/ranges-to-beliefs.md),
  [Profiles, trust, and the posterior](../part-3-engine/profiles-and-trust.md),
  [Composition and bucket diagnostics](../part-3-engine/composition.md), and
  [EV, fold equity, and required equity](../part-3-engine/ev-and-fold-equity.md).
- Day 13: open a worked hand and run equity and EV on the same spot. Compare the model's answer
  with your paper answer.
- Day 14: review. Write down which assumption changed the decision.

**Math drill:** Build a three-hand posterior table with prior weights and likelihoods. Compute
the unnormalized weights and the normalized shares.

## Week 3: sampling, settlement, and strategy

**Goal:** read the uncertainty and apply the range model to the spots that cost stacks.

- Day 15: read [Monte Carlo, variance, and confidence](../math/monte-carlo-and-uncertainty.md).
  Compute the interval for one table by hand.
- Day 16: read [Side pots, split pots, and settlement](../math/side-pots-and-settlement.md).
  Reconstruct the 900/400 layers.
- Day 17: read [Model risk and decision stability](../math/model-risk-and-decision-stability.md).
  Classify one decision as robust or fragile.
- Days 18–19: read [Preflop ranges by position](../part-4-strategy/preflop.md) and
  [Flop texture and continuation betting](../part-4-strategy/flop.md). Count the combos in one
  opening range.
- Day 20: read [Turn and river: polarization and blockers](../part-4-strategy/turn-river.md),
  [Semi-bluffing](../part-4-strategy/semi-bluffing.md), and
  [Bluffing](../part-4-strategy/bluffing.md). Derive MDF and the bluff break-even frequency.
- Day 21: review. Return to the two leaks from Week 1. Has the diagnosis changed?

**Math drill:** Run one decision under four profiles and the trust grid. Write down the sign of
the best action in every cell and classify the decision.

## Week 4: formats, examples, and integration

**Goal:** carry the same questions into Omaha Hi-Lo and draw, then consolidate.

- Days 22–23: read [What changes in Omaha Hi-Lo](../part-2-games/omaha-hi-lo.md) and the
  [Omaha strategy](../part-5-format-strategy/omaha-strategy.md) chapter. Count the 60
  evaluations and one low-rank set.
- Days 24–25: read [What changes in 5-card draw](../part-2-games/five-card-draw.md) and the
  [draw strategy](../part-5-format-strategy/draw-strategy.md) chapter. Derive one replacement
  probability from `C(47,k)`.
- Day 26: read two worked examples in [Part VIII](../examples/worked-holdem.md) and reproduce
  their paper sections before reading the generated tables.
- Day 27: drill two decisions from [Part IX](../drills/holdem-drills.md). Predict before you
  open the answer.
- Days 28–29: read [One hand at four levels](../part-6-tiers/one-hand-four-levels.md) and
  [Advanced to pro](../part-6-tiers/advanced-pro.md). List three assumptions you have not
  tested.
- Day 30: review the month. Update your checklist and choose one focus for the next 30 days.

**Math drill:** Take one hand you played and write the full paper analysis: prior count,
likelihood, posterior, equity, branch EV, sensitivity, decision.

## Optional notebook lab strand

Use the [notebook lab](../where-youre-losing/notebook-lab.md) when you want a computation behind
the week's reading. The labs are optional; the 30 days above do not depend on them.

| Week | Lab                                                                                                                 | Why                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 1    | [01](../notebooks/01-combinations.md)                                                                               | Count the space before sampling; see the 6/4/12 asymmetry. |
| 2    | [04](../notebooks/04-ev-trees.md), [06](../notebooks/06-bayes.md)                                                   | Trace the EV tree and the posterior.                       |
| 3    | [03](../notebooks/03-significance.md), [08](../notebooks/08-variance.md)                                            | Separate sampling noise from bankroll noise.               |
| 4    | [02](../notebooks/02-range-edge.md), [05](../notebooks/05-range-advantage.md), [07](../notebooks/07-fold-equity.md) | Map edge, board shape, and sizing.                         |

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

### Fundamentals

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
