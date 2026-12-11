# Profiles, trust, and the posterior

A range is a belief about hands. A **profile** is a belief about behavior: how often this
player bets, folds, calls, or raises with each bucket. The analyzer combines the two to turn
an action into a posterior range.

## The six built-in profiles

The analyzer ships with six profiles. Each has a frequency for each bucket. The bucket order
is **value, medium, draw, air**.

| Profile              | Bet if checked to (V/M/D/A) | Fold facing bet (V/M/D/A) | Call facing bet (V/M/D/A) | Raise facing bet (V/M/D/A) |
| -------------------- | --------------------------- | ------------------------- | ------------------------- | -------------------------- |
| **Balanced**         | 80 / 45 / 35 / 12%          | 0 / 35 / 25 / 75%         | 65 / 60 / 60 / 20%        | 35 / 5 / 15 / 5%           |
| **Tight**            | 80 / 35 / 20 / 5%           | 0 / 55 / 45 / 90%         | 70 / 42 / 50 / 8%         | 30 / 3 / 5 / 2%            |
| **Loose-aggressive** | 85 / 55 / 50 / 28%          | 0 / 25 / 15 / 60%         | 55 / 60 / 55 / 30%        | 45 / 15 / 30 / 10%         |
| **Passive**          | 45 / 25 / 10 / 3%           | 0 / 40 / 35 / 80%         | 85 / 58 / 60 / 18%        | 15 / 2 / 5 / 2%            |
| **Calling station**  | 35 / 20 / 6 / 2%            | 0 / 15 / 10 / 50%         | 90 / 83 / 85 / 48%        | 10 / 2 / 5 / 2%            |
| **Bluffy**           | 80 / 50 / 55 / 40%          | 0 / 30 / 15 / 55%         | 50 / 50 / 45 / 25%        | 50 / 20 / 40 / 20%         |

A few things to notice:

- Every profile folds value hands 0% of the time when facing a bet. That is a modelling
  choice: value hands continue. It is not a claim that no one ever folds a strong hand.
- The calling station folds air only 50% of the time. It calls with a huge portion of its
  range, which is why bluffs against it have little fold equity.
- The bluffy profile raises air 20% of the time and draws 40% of the time. It is the profile
  that most often turns a check into a bluff or a semi-bluff.
- The tight profile bets air only 5% and folds air 90%. Against a tight player, a bet is
  usually value.

The profiles are editable. The Profile tab lets you change each frequency and the trust
slider. The built-ins are starting points, not laws.

## Size mixes

Each bucket also has a **size mix**: the probability of using a tiny, small, medium, large,
overbet, or all-in size. The default mixes are shape assumptions. They matter for the
posterior because a specific bet size is evidence, not just an amount.

The analyzer's current EV model uses the profile bucket for fold probability and does not make
fold probability depend on the size. That is a documented limitation. In reality, a larger bet
folds more. When you compare sizes in the EV tab, treat the result as a first approximation and
adjust for the opponent's actual folding behavior.

## Effective bet frequency

The profile's bet frequency is adjusted by hand features:

- **Air** bets are boosted by blockers: `effectiveFrequency = base × (0.5 + blockerScore)`.
- **Draw** bets are boosted by draw quality: `effectiveFrequency = base × (0.5 + drawQuality)`.

That is why the analyzer can produce a semi-bluff portion without hand-written rules for
"bet the nut flush draw." A strong draw is more likely to bet because the profile says draws
bet and the draw quality makes the specific hand more likely to be in the betting portion.

The blocker score is the share of the other live players' belief mass that shares a card with
the candidate hand, computed by inclusion–exclusion. Conditioning uses the range-wide
`vsOpponent` score. The app also computes a `vsValue` table, but the conditioning path does not
use it; the score is a heuristic overlap feature, not a conditional probability given your
hand. The exact formula is in
[Ranges as distributions](../math/ranges-as-distributions.md). The strategic idea is still the
same: not all air is equal.

## Trust

The trust slider is the most important control in the app. It determines how far the posterior
moves from the prior:

```
posterior = prior × (1 − trust + trust × likelihood)
```

At 0%, the action does not change the range. At 100%, the profile's likelihood applies fully.
The default is 80%. Trust is a linear blend toward no update, not a temperature `L^β`; it never
raises a hand above its prior. The derivation and the comparison are in
[Bayes, likelihood, and the posterior range](../math/bayes-and-beliefs.md).

Trust is not "how good is the player." It is "how much do I want this action to move my
belief?" Two players can require different trust for the same action:

- Against a predictable player, a large raise is strong evidence. Trust 100% may be
  appropriate.
- Against a tricky player who mixes sizes and frequencies, the same raise is weaker evidence.
  Trust 30% may be better.
- Against an unknown player, the profile is a guess. A moderate trust (50–80%) is a reasonable
  default, provided you remember it is a guess.

The trust slider is also a sensitivity tool. Move it from 0% to 100% and watch the posterior.
If the decision changes dramatically, the decision depends on the model, not on the cards. If
it barely changes, the decision is robust to the model assumption. That is useful information
even when you do not know the "right" trust.

## Profile mismatch

The most common error is using the wrong profile. A tight player who suddenly triple-barrels
is not well described by the tight profile; the model will underpredict the bluff. A calling
station who raises the river is not well described by the station profile; the model will
underpredict the value.

The fix is not to abandon the model. The fix is to:

1. notice the mismatch;
2. change the profile for that seat;
3. re-read the posterior;
4. pin the range manually if the action is outside the profile's vocabulary.

The analyzer's profile selection is per seat. You can model a tight opponent in one seat and a
bluffy opponent in another in the same hand. That is how a multiway pot becomes a range
problem instead of a single-opponent problem.

## Profiles are assumptions, not GTO

The built-in profiles are not equilibrium strategies. They are coherent behavioral
assumptions. The fact that a profile is internally consistent does not make it correct for a
specific player.

This is why the book keeps returning to two questions:

- **What does the range look like under this assumption?**
- **What would have to be true for the assumption to be wrong?**

A player who calls your bet with a wide range is not making a mistake if your bet is a bluff.
A player who folds a strong hand is not making a mistake if your range is polarized toward
value. The profile is a model of _them_; the range is a model of _their cards_. Both can be
wrong.

> **Fundamentals lens —** Start with Balanced and Trust 80%. Learn what the profiles do before you
> edit them.
>
> **Intermediate lens —** Choose a profile based on observed frequencies, not on stereotypes.
> A "tight" player who calls too much is a station in disguise.
>
> **Advanced lens —** Use trust as a sensitivity dial. The decisions that survive are the ones
> worth making.
>
> **Pro lens —** Build a player-specific profile from notes, then test the conclusion against
> a range of trust values. The goal is not the perfect posterior; it is a decision that is
> robust to the uncertainty in the model.
