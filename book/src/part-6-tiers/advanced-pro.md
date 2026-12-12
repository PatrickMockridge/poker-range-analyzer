# Advanced to pro: exploitation, assumptions, and model risk

At the advanced level, the mechanics are automatic. The edge comes from building better
ranges, choosing better assumptions, and knowing when the model is wrong. This chapter is
about the judgment layer.

## Range construction

A range is not a list of hands. It is a **structured distribution** with a purpose:

- **Value hands** that want to build the pot.
- **Medium hands** that want to control the pot.
- **Draws** that want fold equity and implied odds.
- **Air** that wants to bluff or give up.

The structure is contextual. The same hand can be in different buckets on different boards.
The analyzer's Composition tab shows the structure; the Range tab shows the combinations.

A strong player builds ranges that are **coherent**:

- the betting range has enough value to punish calls;
- the checking range has enough strong hands to protect it;
- the bluff candidates have blockers and equity;
- the sizes are consistent with the story.

Coherence is not the same as balance. A range can be coherent and exploitative. Against a
calling station, a value-heavy range is coherent. Against a bluffer, a bluff-catching range is
coherent.

## Blocker logic

Blockers are a precise tool:

- **Bluff selection:** choose hands that block the opponent's calling range, not their folding
  range.
- **Bluff-catching:** choose hands that block the opponent's value range.
- **Value betting:** choose hands that unblock the opponent's calling range.

The analyzer computes blockers internally, and the EV tab shows the consequences; it does not
expose a feature or blocker table. The strategic question is which blockers matter in the
specific spot:

- On a flush board, the ace of the suit is a powerful blocker.
- On an ace-high board, an ace blocks top pair and two pair.
- On a paired board, a card of the paired rank blocks trips.
- In Omaha, a card can block the high and the low simultaneously.

Blockers are not a substitute for the opponent's tendencies. A blocker against a station is
irrelevant. A blocker against a strong player can be decisive.

## Balance versus exploitation

A **balanced** player makes the opponent indifferent. An **exploitative** player attacks a
specific weakness. The pro's skill is knowing which mode to use:

- **Against weak players:** exploit. Value-bet thinner, bluff less, fold more to strength.
- **Against strong players:** balance more, but still exploit specific frequencies.
- **Against unknown players:** start balanced, observe, adjust.

The generated sensitivity table is a balance-versus-exploit experiment. If the decision
changes when the profile changes, the decision is exploitative. If it survives, it is robust.
Both can be correct; the key is knowing which one you are making.

## Trust calibration

Trust is not a constant. It should depend on:

- the strength of the read;
- the ambiguity of the action;
- the opponent's mixing frequency;
- the stage of the hand;
- the cost of being wrong.

A large river raise from a predictable player is strong evidence. A small flop bet from a
tricky player is weak evidence. The same trust slider cannot be right for both. The pro
calibrates trust per action and per opponent.

A practical method:

1. Start at 80% for an unknown player.
2. Lower trust when the action is ambiguous or the player is tricky.
3. Raise trust when the action is consistent with a strong read.
4. Run the EV at the low and high trust values.
5. If the decision flips, the read is deciding; make sure the read is real.

## Model risk

The analyzer's model has known limits:

- **One street:** no future betting, no implied odds, no multi-street planning.
- **No re-raises:** opponents fold or call; they do not raise.
- **Profile assumptions:** the six profiles are archetypes, not solver outputs.
- **Size-independent fold probability:** a larger bet does not fold more in the current model.
- **Independent beliefs:** each seat is conditioned on its own actions, not on a strategic
  equilibrium.
- **Folded cards ignored:** unseen folded cards are not removed from the deck.
- **No ICM:** chip EV only.

The pro treats these limits as part of the decision, not as reasons to ignore the tool. The
model is a local calculator. The pro supplies the multi-street plan and the opponent-specific
adjustment.

<figure class="screenshot">
  <img src="../images/notebooks/bankroll-fan.png" alt="Fan chart of bootstrapped bankroll paths with a median line and 5th to 95th percentile band" />
  <figcaption>Bootstrapped 1,000-hand paths from one spot's payoff distribution. The fan is resampling variability under the model, not a forecast; hand independence and the one-spot strategy are assumptions. Notebook model; not an analyzer run.</figcaption>
</figure>

This is one spot's bootstrap, not a forecast. Independence and the one-spot strategy are
assumptions; a real session changes tables, opponents, and stack depths. Notebook 08 changes the
path count, the hand count, and the spot.

> **Notebook lab.** [08 Variance, bankroll, and win-rate significance](../notebooks/08-variance.md#lab-prompts)
> lets you widen the fan and compare the win-rate arithmetic. The
> [Part I lab map](../where-youre-losing/notebook-lab.md) connects it to the leak diagnosis.

## The study loop

A pro-level study loop:

1. **Review a session.** Find the decisions where the EV was close or the range was uncertain.
2. **Rebuild the hand.** Use the analyzer to recreate the action line.
3. **Test the assumptions.** Change the profile, trust, and ranges.
4. **Identify the leak.** Was the mistake in the range, the price, the sizing, or the plan?
5. **Write a rule.** A one-sentence rule for the next session.
6. **Drill it.** Repeat the spot until the decision is automatic.

The loop is more valuable than a new chart. Charts change; the ability to build and test ranges
does not.

## Pro checklist

- I can state the range and its composition after every action.
- I can name the value hands, bluffs, and draws in my own range.
- I can choose blockers deliberately.
- I can switch between balance and exploitation.
- I can calibrate trust per action.
- I can explain the model's limitations in the spot.
- I can plan the turn and river before betting the flop.
- I can review a hand without defending my ego.

> **Fundamentals lens —** The advanced concepts are built on the basics. Do not skip position,
> price, and classification.
>
> **Intermediate lens —** Start with one advanced tool at a time: blockers, then composition,
> then trust calibration.
>
> **Advanced lens —** Use the analyzer to test assumptions, not to find answers.
>
> **Pro lens —** The edge is in the judgment layer: which model, which assumptions, which
> opponent, which street. The calculator is necessary, not sufficient.
