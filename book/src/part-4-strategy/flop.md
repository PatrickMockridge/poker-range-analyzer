# Flop texture and continuation betting

The flop is where ranges become boards. Preflop ranges are wide and similar; the flop selects
a subset of hands that connect with three specific cards. The player who understands the
interaction between their range and the board has a large advantage.

## Texture

**Texture** is the shape of the board: how many draws it creates, how connected it is, how
paired it is, and which ranks it contains.

- **Dry board:** few draws, disconnected ranks. Example:
  <span class="card black">K♠</span> <span class="card red">7♦</span>
  <span class="card black">2♣</span>. The strongest hands are sets, two pair, and top pair.
- **Wet board:** many draws and made hands. Example:
  <span class="card red">9♥</span> <span class="card red">8♥</span>
  <span class="card black">7♠</span>. Straights, flush draws, combo draws, and two pair are
  all possible.
- **Paired board:** a rank appears twice. Example:
  <span class="card black">A♠</span> <span class="card red">A♦</span>
  <span class="card black">6♣</span>. Trips and full houses are possible, but the board also
  reduces the number of combinations of the paired rank.
- **High-card board:** broadway cards. Example:
  <span class="card black">A♠</span> <span class="card red">K♦</span>
  <span class="card black">Q♣</span>. The preflop raiser's range contains more strong broadway
  hands.

The analyzer's features classify the board automatically. The Composition tab shows how the
buckets shift on the actual flop.

## Range advantage and nut advantage

**Range advantage** means one player's entire range has more equity on this board. **Nut
advantage** means one player has more of the strongest hands (the nuts).

They are not the same. A player can have a range advantage but not a nut advantage, or vice
versa. The distinction matters for betting:

- If you have the range advantage, you can bet often, even with a merged range.
- If you have the nut advantage, you can use larger sizes and apply pressure with the top of
  your range.
- If you have neither, checking more is usually correct.

A common example: on <span class="card black">A♠</span>
<span class="card red">K♦</span> <span class="card black">Q♣</span>, the preflop raiser
often has the range advantage because their range contains more AK, AQ, KK, QQ, and strong
broadways. On <span class="card red">9♥</span> <span class="card red">8♥</span>
<span class="card black">7♠</span>, the caller often has more straights and two pair because
their range contains more suited connectors. The preflop raiser may still have the nut
advantage with sets and overpairs.

## Continuation betting

A **continuation bet** (c-bet) is a bet on the flop by the preflop aggressor. It is not
automatically correct. The question is whether the bet accomplishes something:

- **Value:** worse hands call.
- **Denial:** better hands fold (rarely) or draws fold.
- **Protection:** you charge draws.
- **Fold equity:** the opponent folds a hand with equity.

On a dry board that favors your range, a small c-bet with a wide range can be effective. On a
wet board that favors the caller, a large c-bet with a weak hand is often a mistake. The
analyzer's Composition tab shows whether the bet is removing the hands you want to fold.

### Sizing

- **Small (about one-third pot):** keeps the opponent's range wide; good on dry boards and
  with a range advantage.
- **Medium (about one-half to three-quarters pot):** a balance between fold equity and keeping
  worse hands in.
- **Large (about pot or more):** polarized; good when you have the nut advantage and want to
  charge draws or fold medium hands.
- **All-in:** usually a stack-to-pot decision; the one-street EV model treats it as a
  candidate, but the future-street omission matters.

The EV tab compares these sizes. Remember the profile-size caveat: fold probability is
bucket-based, not size-based, in this version.

## Checking

A check is not passive. It can:

- keep the pot small with a medium hand;
- protect a capped range;
- set up a check-raise with a strong hand or a draw;
- realize equity with a draw when a bet would be called by better hands.

A check from the preflop aggressor can **cap** their range: the strongest hands might have bet.
A check from the caller can leave an uncapped range if the caller can have strong hands that
chose to check. The analyzer's Range tab shows the posterior after the check; the Composition
tab shows whether the range is capped.

## Check-raising

A **check-raise** is a check followed by a raise after the opponent bets. It is a powerful line
because it puts pressure on the bettor's range and can represent both value and draws.

The EV tab can compare a check-raise candidate with a call. The model does not include the
opponent's re-raise, so the check-raise EV is a one-street estimate. Against a strong opponent,
the threat of a re-raise matters. Use the number as a guide, not a complete plan.

## Flop strategy in one page

1. Classify the board: dry/wet, paired/unpaired, high/low, connected/disconnected.
2. Ask who has the range advantage and who has the nut advantage.
3. Choose a betting frequency: high with a range advantage, lower without.
4. Choose a size: small for wide/merged ranges, large for polarized/nutted ranges.
5. Check the Composition tab: does the bet remove the hands you want to remove?
6. Check the EV tab: does the candidate action beat checking?
7. Plan the turn before you bet. The flop decision is not isolated.

## The math of the c-bet

Range advantage is a CDF comparison; nut advantage is a top-tail comparison. On a dry king-high
board, the preflop raiser's range has more top pair and overpair mass, so its CDF is below the
caller's at the relevant thresholds. On a wet connected board, the caller's range has more
straights and two pair, so the CDF can reverse.

The size is a fold-equity calculation. A bet of `B` into `P` needs `F* = B/(P+B)` folds for a
zero-equity hand; a hand with equity needs less. The dry-king drill is the worked case: bet 40
into 120 has 67.2% fold equity, and the all-fold branch alone is `0.672 × 120 = 80.6` chips,
already close to the table's 84.9 EV. Check is 66.8. The small bet wins because the fold branch
is large and the called branch is small. The derivation is in
[Probability, price, and the odds of improving](../math/probability-and-price.md) and
[Ranges as distributions](../math/ranges-as-distributions.md).

> **Fundamentals lens —** Bet more on dry boards that favor the preflop raiser, less on wet boards
> that favor the caller.
>
> **Intermediate lens —** Separate range advantage from nut advantage. They imply different
> sizes.
>
> **Advanced lens —** Use composition to decide whether a c-bet is value, protection, or a
> semi-bluff.
>
> **Pro lens —** The flop is a multi-street problem. The best flop bet is the one that sets up
> the turn and river you want to play.

## Drill this

- [Continuation bet on a dry king-high flop](../drills/holdem-drills.md)
