# Turn and river: polarization and blockers

The turn and river are where ranges become narrow. By the river, the action line has removed
most of the combinations that started the hand. The remaining range is often polarized: strong
hands, missed draws, and a few medium hands that chose to continue.

## The shrinking range

Every action removes combinations. A preflop range of hundreds of combinations becomes a flop
range of dozens, a turn range of a few, and a river range of a handful. The analyzer's Range
tab shows this directly. The Composition tab shows which buckets survived.

A narrow range is not automatically a strong range. It can be:

- **Value-heavy:** many strong hands, few bluffs.
- **Bluff-heavy:** many missed draws, few strong hands.
- **Balanced:** a mix that makes the opponent indifferent.

The composition is the key. The width is secondary.

## Polarization

A **polarized** river range bets large with strong hands and bluffs, and checks medium hands.
A **merged** river range bets a spread of sizes with a broad range, including medium hands.

Polarization is a response to the board and the opponent. If the board favors your range and
the opponent's range is capped, you can polarize. If the board favors the opponent, a merged
small bet may be better.

The analyzer's EV tab compares sizes. A large size that folds out the opponent's medium hands
can be good even with a weak hand, provided the fold equity is high enough. A small size that
gets called by worse hands can be good with a medium hand.

## Blockers

A **blocker** is a card in your hand that reduces the combinations of a strong hand in the
opponent's range. On the river, blockers are often the difference between a bluff and a check.

Examples:

- Holding the <span class="card black">A♠</span> when the board has three spades reduces the
  opponent's nut-flush combinations. That makes your bluff more likely to succeed if the
  opponent's calling range is flush-heavy.
- Holding a card that blocks the opponent's top set reduces the number of combinations that
  can call a large bet.
- Holding an ace on an ace-high board reduces the opponent's combinations of top pair and
  two pair.

Blockers are not enough on their own. The opponent also has to be capable of folding. Against a
calling station, a blocker does not create fold equity. Against a strong player, it might.

## Thin value

**Thin value** is a bet that expects to be called by a small number of worse hands. It is the
opposite of a bluff: you are betting because you think you are ahead, but not by much.

Thin value is profitable when the opponent's calling range contains enough worse hands. The EV
tab's called branch shows the average payoff when called. If the called EV is positive but
small, the bet is thin. If the fold equity is also meaningful, the bet can be clearly good.

Thin value is dangerous against strong players who raise. The one-street model does not
include re-raises, so a thin value bet that gets raised is not captured. Against a player who
raises rivers frequently, a check may be better.

## Bluff-catching

**Bluff-catching** is calling with a hand that beats the opponent's bluffs but loses to their
value hands. The decision depends on:

- the opponent's bluff frequency;
- the price (required equity);
- your blockers;
- the opponent's ability to value-bet thin.

If the opponent's river betting range is 30% bluffs and 70% value, a call with a bluff-catcher
needs more than 30% equity against that range to be profitable. The required equity from the
price is the threshold. The analyzer's Equity tab gives you the range equity; the EV tab gives
you the call EV.

A common mistake is to call because "I have a strong hand." A strong hand that loses to the
value range and beats the bluffs is a bluff-catcher. Its strength is relative to the range.

## Minimum defense frequency

A related concept is **minimum defense frequency (MDF)**. If the opponent bets B into a pot P,
the frequency with which you must continue to prevent them from profitably bluffing with any
two cards is:

```
MDF = P / (P + B)
```

MDF is a theoretical benchmark, not a rule. It assumes the opponent's bluffs have no equity
and that your calls close the action. In practice, the required equity for a call
(`B / (P + 2B)`) is the more direct number. The analyzer shows required equity, not MDF, but
the two are related.

## Sizing on the river

- **Small bet:** targets a wide calling range; good for thin value and merged ranges.
- **Medium bet:** a balance between value and fold equity.
- **Large bet:** polarized; good with nut hands and bluffs, especially when the opponent's
  range is capped.
- **All-in:** a stack-to-pot decision; the one-street model may understate the pressure because
  it excludes future streets, but on the river there are no future streets, so the model is
  closest to reality.

The river is the one street where the analyzer's one-street EV model is most trustworthy. Use
it as a decision aid, then adjust for the opponent's actual tendencies.

## A river checklist

1. What is the opponent's range after the action line? Use the Range and Composition tabs.
2. Is the range polarized, capped, or merged?
3. What is the price? Compare required equity with your equity against the betting range.
4. What blockers do you have? Which strong hands do they remove?
5. What does the EV tab say about fold, call, and raise?
6. Would a raise fold out worse hands and get called by better hands? If so, do not raise.
7. Against a strong player, what is the re-raise risk that the model ignores?

## The math of the river

Two fractions decide most river spots. The **call price** is `B/(P+2B)`; the **bluff break-even
frequency** is `B/(P+B)`; the **minimum defense frequency** is the complement, `P/(P+B)`. They are
different numbers, and mixing them up is a common error.

Worked: the pot before the bet is 240, and the opponent bets 120. The call price is
`120/480 = 25%`. The bluff break-even frequency is `120/360 = 33.3%`; MDF is `240/360 = 66.7%`.
If your range continues with less than 66.7% of its combinations, a zero-equity bluff can
profit. If you call with less than 25% equity, the call loses.

Blockers change the counts. Holding the <span class="card red">A♥</span> removes some AA and
AK combinations from the opponent's value range; holding the
<span class="card red">T♥</span> removes tens. Those removals are combination arithmetic, not a
feeling. The derivation is in
[Probability, price, and the odds of improving](../math/probability-and-price.md).

> **Fundamentals lens —** On the river, compare the price to your equity. Do not call just because
> your hand looks strong.
>
> **Intermediate lens —** Start using blockers to choose bluff candidates. Not all air is
> equal.
>
> **Advanced lens —** Separate thin value from bluff-catching. They are different bets with
> different risk profiles.
>
> **Pro lens —** The river is the closest the analyzer gets to a complete decision. The
> opponent's re-raise and your future image are the missing pieces; supply them yourself.

## Drill this

- [Combo draw facing a turn bet](../drills/holdem-drills.md)
- [River bluff with the ace of spades](../drills/holdem-drills.md)
- [Thin value with top pair](../drills/holdem-drills.md)
