# Preflop ranges by position

Preflop is the easiest street to study and the hardest to play consistently. The board is
hidden, the ranges are wide, and the action is a sequence of binary choices: open or fold,
call or three-bet, defend or give up. The goal is not to memorize a chart. The goal is to
understand why the chart has the shape it does.

## Opening ranges

An **open** is the first raise before the flop. The opening range gets wider as you get closer
to the button, because fewer players remain to act and position improves after the flop.

The analyzer's Hold'em presets include ten-handed opening charts. Representative examples:

- **UTG open:** `77+, ATs+, KTs+, QTs+, JTs, T9s, 98s, 87s, A5s-A2s, AQo+`
- **Button open:** `22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 95s+, 84s+, 74s+, 63s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o`

The UTG range is pair-heavy and suited-heavy. It avoids weak offsuit hands that are dominated
and hard to play out of position. The button range is much wider: small pairs, suited
connectors, weak suited aces, and many offsuit broadways. The button can play more hands
because it acts last and because the blinds are the only players left to act.

These charts are a baseline, not a law. They assume a certain stack depth, a certain table, and
a certain level of opposition. The analyzer allows you to replace them with your own prior or
with a modelled posterior.

## Defending the blinds

The blinds are forced to put money in, so they get a price to continue. The defending range is
wider than the opening range for the same hand because the blinds close the action and have
already invested.

A representative big-blind defense against a button open is:

```
BB_defend_vs_BTN
```

The range includes many suited hands, offsuit broadways, and some weaker pairs. The big blind
is out of position after the flop, so the range avoids the worst offsuit hands that cannot
realize equity. The analyzer's preset is a starting point; the actual defense depends on the
open size, the stack depth, and the opponent's opening frequency.

## Three-betting

A **three-bet** is a re-raise before the flop. The three-betting range is usually polarized:
strong value hands and some bluffs with blockers or playability. A representative big-blind
three-bet range against a button open is:

```
BB_3bet_vs_BTN: TT+, AJs+, KQs, A5s-A2s, KJs:50, QJs:50, AKo, AQo:50, KQo:50
```

The range is not just "the best hands." It includes suited aces as bluffs (they block the
opponent's strong hands and can make nut flushes) and some suited broadways at partial weight.
The partial weights are important: a range is a distribution, not a binary list. The `:50`
notation means the class is present at 50% weight.

The button's response to a three-bet is a narrower range: continue with the strongest hands,
call with hands that have good playability, and fold the rest. The analyzer's model can show
how a three-bet removes the weak part of the opening range.

## Stack depth

Preflop ranges depend on stack depth:

- **Shallow stacks:** hands with high equity and strong top-pair potential gain value. Implied
  odds matter less because there is less money behind.
- **Deep stacks:** hands with disguised strength and nut potential gain value. Suited
  connectors and small pairs can flop monsters and win large pots.
- **Very deep stacks:** position and playability dominate. A hand that makes the nuts is worth
  more than a hand that makes a marginal top pair.

The analyzer uses chip stacks, not tournament equity. It does not model ICM. When you are
playing a tournament, adjust the ranges for payout pressure; the tool's chip-EV numbers are
not the whole story.

## Using the analyzer's preflop model

The default source for preflop actions is **Carry**, which means the starting range passes
through unchanged. That is a deliberate default: the model's postflop features are not
designed to evaluate preflop hand strength, and a chart is usually a better prior.

If you switch a preflop action to **Model**, the profile's bucket frequencies apply. That can
be useful for modelling a player who opens too wide or too tight, but it is a crude
approximation. The preflop bucket is derived from a preflop feature table, not from a full
preflop solver.

The practical workflow is:

1. Start with a preset chart for each seat.
2. Use Carry for the preflop actions.
3. Use Model for the postflop actions.
4. Replace a preset with a manual range when you have a read.

## Common preflop mistakes

- **Opening the same range from every position.** Position changes the number of players
  behind you and the value of the hand.
- **Defending the big blind with hands that cannot realize equity.** A hand that flopped
  second pair and has to fold to pressure is not worth the preflop price.
- **Three-betting only premiums.** A range of only strong hands is easy to play against.
- **Calling three-bets with dominated hands.** A hand that is dominated preflop rarely wins a
  big pot postflop.
- **Ignoring the open size.** A larger open gives the blinds a worse price and narrows their
  defense.

## The math of the range

A preflop range is a combination count. A pair class is 6 combinations, a suited class is 4, and
an offsuit class is 12. The difference between an early-position opening range and a button
opening range is therefore mostly a difference in the **number of suited and offsuit
combinations**, not in the number of pairs. Count one range class by class and the position
advantage stops being a slogan: the button can add hands because it realizes more of their
equity after the flop.

The three-bet has its own price. A zero-equity bluff of `B` into a pot of `P` needs
`F* = B/(P+B)` folds; a three-bet with blockers or playable equity needs less. The ratio of
value combinations to bluff combinations in your three-betting range is the preflop version of
the river ratio, and it is derived in
[Expectation and the decision tree](../math/expectation-and-decision-trees.md). If the ratio is
wrong, the opponent can call profitably with the top of their range and the bluffs lose money.

> **Fundamentals lens —** Play tighter from early position and wider from the button. Use the
> presets until you can explain why a hand is in the range.
>
> **Intermediate lens —** Start three-betting a polarized range: strong value plus hands with
> blockers and playability.
>
> **Advanced lens —** Adjust the ranges for the opponent's opening frequency and the stack
> depth. A chart is a baseline, not a cage.
>
> **Pro lens —** Preflop ranges are a coordination problem. Your opening range, your
> three-betting range, and your postflop strategy have to fit together. The analyzer shows the
> consequences one street at a time.

## Drill this

- [Ace-king facing a three-bet](../drills/holdem-drills.md)
- [King-nine suited in the big blind](../drills/holdem-drills.md)
