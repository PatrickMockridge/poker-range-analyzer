# Strong, adaptable opponents and multiway pots

Against weak players, the correct strategy is often simple: value-bet more, bluff less, and
fold when they show strength. Against strong players, the easy adjustments disappear. They
value-bet thin, bluff selectively, change sizes, and adjust to what you are doing. The ranges
are narrower, the frequencies are closer to balanced, and the cost of a wrong assumption is
higher.

## What makes a strong player strong

A strong player is not just tight or aggressive. A strong player:

- knows their own range on every board;
- understands range advantage and nut advantage;
- uses blockers to choose bluffs;
- value-bets thin enough to punish calling stations;
- folds enough to avoid being exploited;
- adjusts to the opponent's tendencies;
- mixes sizes and lines to stay unpredictable.

The analyzer's profiles can approximate some of this behavior, but no single profile captures
a strong player. The best model is a **range of assumptions**: a tight profile, a balanced
profile, and a bluffy profile, with trust adjusted for the specific action. If the decision is
robust across those assumptions, it is a good decision. If not, the decision depends on a read
you may not have.

## Balance versus exploitation

A **balanced** strategy makes the opponent indifferent between their options. An **exploitative**
strategy deviates from balance to attack a specific weakness.

Against a strong player, balance matters more because they will notice and adjust. Against a
weak player, exploitation is usually more profitable. The two are not mutually exclusive: you
can be balanced by default and exploit specific spots.

The analyzer helps you see the consequences of both:

- **Balance:** set a profile that mixes value, draws, and air; run the EV tab; compare the
  candidate EVs. A balanced opponent's range makes the EVs closer together.
- **Exploitation:** change the profile to a calling station, a nit, or a maniac; rerun.
  The EVs move toward the exploitative adjustment.

The generated sensitivity table in the tough-spot example shows the river decision against
four profiles and five trust levels. That is a compact version of the balance-versus-exploit
question: which parts of the decision survive the change in assumptions?

## Capped and uncapped ranges

A **capped** range has few or no nut hands because the player would have bet them earlier. An
**uncapped** range can still contain the nuts. Capped ranges are easier to attack with large
bets; uncapped ranges demand respect.

The analyzer's Range tab shows the posterior after the action. If the strongest hands have
been removed by the action line, the range is capped. The Composition tab shows whether the
remaining range is value-heavy or bluff-heavy.

Against a strong player, a capped range is an invitation to apply pressure. But the strong
player knows their range is capped and may have planned a trap. The one-street model cannot
capture the trap; the trust slider and your read must.

## Thin value and bluff-catching

Against strong players, the marginal decisions dominate:

- **Thin value:** betting a hand that beats only a small part of the calling range. Strong
  players call with worse hands more often than weak players, which makes thin value better.
- **Bluff-catching:** calling with a hand that beats bluffs but loses to value. Strong players
  bluff more selectively, which makes bluff-catching harder.
- **Blocker selection:** strong players choose bluffs that block your strong hands. Your
  blockers matter for the same reason.

The analyzer's Equity and EV tabs give the numbers. The difficulty is that the strong player's
range is not fixed; it depends on their read of you.

## Multiway pots

Multiway pots change the arithmetic:

- **Fold equity falls.** Everyone has to fold.
- **The pot is larger.** The reward for folding everyone is bigger.
- **Ranges interact.** A hand that is strong against one opponent may be weak against two.
- **Side pots matter.** A short stack can win the main pot while the covering players contest
  the side pot.
- **Bluffing is harder.** More opponents mean more chances that someone has a hand.
- **Value is thinner.** The winning hand is often stronger, but the pot is larger.

The analyzer's equity engine samples every live player, settles the layers, and reports each
player's share. The side-pot example shows a short stack winning the main pot with a set while
the covering player wins the side pot with aces. The total-pot equity shares are not the same
as the pot-by-pot results.

## Modelling a strong opponent

The profile is a starting point. To model a strong player:

1. **Start with Balanced.** It represents a mixed strategy with value, semi-bluffs, and some
   air.
2. **Adjust the profile for observed frequencies.** If they fold too much to three-bets, lower
   the fold frequency. If they bluff too much on the river, raise the air bet frequency.
3. **Lower trust for ambiguous actions.** A strong player's check-raise can be value or a
   bluff; a lower trust keeps the posterior closer to the prior.
4. **Use manual pins for specific reads.** If you know they always check-raise the nut flush
   draw, pin the range.
5. **Rerun the EV under multiple profiles.** The robust decision is the one that survives.

## The limits of the model

The analyzer is a one-street, independent-belief model. Against a strong player, three
limitations matter:

- **No re-raises.** A strong player can raise your bet. The one-street EV does not include
  that.
- **No multi-street planning.** The turn and river are not in the model. A flop decision can
  be wrong even if the one-street EV is positive.
- **No equilibrium.** The profiles are behavioral assumptions, not a solver. A strong player's
  range is not fixed; it depends on their read of you.

The correct response is not to ignore the model. It is to use it for what it does well:
quantify the current decision under explicit assumptions, then adjust for the parts it omits.

## A worked example

The river second-pair example is a strong-player spot. You hold
<span class="card red">A♥</span> <span class="card red">T♥</span> on
<span class="card black">K♠</span> <span class="card red">T♦</span>
<span class="card black">7♣</span> <span class="card red">3♥</span>
<span class="card black">2♠</span>. A tight opponent bets the river.

The generated table shows the call EV against balanced, tight, loose-aggressive, and bluffy
profiles, and across trust levels. The decision changes with the assumptions. That is the
lesson: against a strong player, the range is a hypothesis, and the decision is a bet on the
hypothesis.

## A checklist for strong opponents

1. What is the opponent's range after the action? Use the Range and Composition tabs.
2. Is the range capped or uncapped?
3. Is the action consistent with the profile? If not, change the profile or lower trust.
4. What is the price? Compare required equity with your equity against the betting range.
5. What blockers do you have?
6. What is the re-raise risk the model ignores?
7. Would the decision survive a different profile or trust level?
8. If not, what read would justify the decision?

## The math of the adjustment

A decision is **robust** over a set of assumptions if the best action does not change anywhere in
the set. Formalize it as `A*(θ) = argmax_a EV(a|θ)` over the profile/trust grid. The river
second-pair hand is robust for the fold: every call EV in the grid is negative. The turn
semi-bluff is robust for Bet 93, but the size ranking inside the smaller sizes is inside the
candidate noise. Those are different claims.

The structural error is separate from the parameter error. The one-street model omits the
check-raise, the future street, and size-dependent folds. A decision can be robust on the grid
and still be wrong because of the omitted branch. Against a strong opponent, the adjustment loop
is the part of the tree the model does not represent; plan it yourself. The derivation is in
[Model risk and decision stability](../math/model-risk-and-decision-stability.md).

> **Fundamentals lens —** Against strong players, bluff less and value-bet thinner. They notice
> patterns.
>
> **Intermediate lens —** Use multiple profiles and trust levels to test whether a decision is
> robust.
>
> **Advanced lens —** Separate capped from uncapped ranges. The capped range is the one you
> can attack.
>
> **Pro lens —** The model gives you a local EV. The edge against strong players comes from
> the multi-street plan, the re-raise threat, and the adjustment loop that the model does not
> include.
