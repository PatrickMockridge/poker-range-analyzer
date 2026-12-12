# EV, fold equity, and required equity

Equity tells you how often you win at showdown. EV tells you what an action is worth now. The
difference is the betting: opponents can fold, and the pot you win without a showdown is worth
more than the pot you win after one.

## The candidate actions

At a decision, the analyzer builds a set of candidates:

- **Fold**
- **Check** (when legal)
- **Call** (when facing a bet)
- **Bet** or **Raise** at several sizes, including all-in

In no-limit and pot-limit, the sizes are pot fractions (roughly one-third, one-half,
three-quarters, and full pot) plus the maximum. In fixed-limit, only the fixed size is legal.
The candidates are the same actions the action entry panel would allow.

The EV tab reports, for each candidate:

- **EV:** net chips from the decision point.
- **95% interval:** the sampling uncertainty.
- **Fold equity:** for Hold'em, the model's expected all-fold probability; for variants, the
  sampled all-fold frequency. Only bets and raises have this branch.
- **Called EV:** the average payoff when at least one opponent calls. Only bets and raises have
  this branch; a call or check row renders these cells as —.
- **Required equity:** for a call, the equity needed to break even.
- **Breakdown:** the all-fold and called branches, with their probabilities and average
  payoffs.

The best candidate is highlighted. That is a convenience, not a command.

## Required equity for a call

The required equity for a call is:

```
required equity = call amount / (pot before call + call amount)
```

The pot before the call includes the opponent's bet. If the pot is 240 and the opponent bets
120, the pot before your call is 360, and the call is 120. Required equity is
120 / 480 = 25%. If your equity against the betting range is 30%, the call has positive EV
before rake and future streets.

The action entry panel shows the same number live as **call price**. That is not an accident:
the price of a call is the most important number in poker.

## Fold equity

Fold equity is the part of a bet's value that comes from folds. The analyzer computes it from
the opponents' profiles and their sampled hands. Each opponent's fold probability depends on the
bucket of their hand and the profile's facing-bet frequencies. The product across all live
opponents gives the all-fold probability.

There are two related numbers in the table, and they are not identical. The **Fold equity**
column is the model's expected all-fold probability: the average, over sampled opponent hands,
of the product of their per-hand fold probabilities. The variant column is the sampled all-fold
frequency. The EV itself is computed from the sampled fold decisions. The identity

```
EV(bet) = q × pot before bet + (1 − q) × called EV
```

holds when `q` is the sampled all-fold frequency, not the displayed expected Fold equity. That
is why reconstructing the table from the Fold equity column can be off by a small amount. The
derivation is in
[Expectation and the decision tree](../math/expectation-and-decision-trees.md). A semi-bluff is
profitable when the fold branch plus the called branch is positive. A pure bluff is profitable
only when the fold branch dominates, because the called branch has low equity. The required
equity for a call is derived in
[Probability, price, and the odds of improving](../math/probability-and-price.md).

<figure class="screenshot">
  <img src="../images/notebooks/ev-size-curve.png" alt="Three EV-versus-bet-size curves for tight, balanced, and lag profiles, with a check baseline" />
  <figcaption>EV by size under three response profiles in one river spot. Fold probability is held constant across sizes, so the ranking is a pot-math and called-branch result, not a fold-frequency result. Notebook model; not an analyzer run.</figcaption>
</figure>

The curves hold fold probability constant across sizes, which is why the ranking can look flat or
reverse without the opponent's response changing. Notebook 07 moves the spot and adds a profile;
the size result is a pot-math result, not evidence that larger bets earn more folds. [Notebook
lab: 07](../notebooks/07-fold-equity.md#lab-prompts).

## One street, no re-raises

The EV model is deliberately narrow:

- It models the current street only.
- Opponents may fold or call; they do not raise.
- There is no future betting.
- There is no implied odds or future fold equity.

The warnings in the EV panel say this explicitly. The number is a **one-street showdown
estimate**, not a full game-tree solution. It is most useful for:

- river decisions, where there is no future street;
- turn decisions where the next street is unlikely to change the strategic picture;
- comparing sizes in a spot where the opponent's response is the main uncertainty.

It is least useful for:

- deep-stack flop decisions with many future streets;
- situations where a raise is likely;
- implied-odds decisions (calling with a draw to win a big pot later);
- multi-street bluffs that require a turn and river plan.

## The profile-size caveat

The current model uses the profile's bucket-level fold probability. It does not make fold
probability depend on the bet size. That means a tiny bet and an all-in bet can show the same
fold equity for a given opponent and hand. In reality, the all-in folds more.

The size comparison is still useful because the pot math changes, but treat the fold-equity
column as a lower bound for large sizes and an upper bound for small sizes. If you have a read
on how the opponent responds to size, adjust manually. The trust slider and a player-specific
profile can help, but the limitation remains.

## EV in Omaha

Omaha EV adds high and low shares to each candidate. A bet can be good for the high half and
bad for the low half; the total EV is the weighted combination. The hi/lo shares are shown
separately so you can see which half is driving the result.

The same one-street caveat applies. In pot-limit Omaha, a raise can commit a deep stack, so the
future-street omission is especially important.

## EV in 5-card draw

Draw EV is available **after the draw only**. Pre-draw EV would require simulating the draw
and the second betting round. The UI explains this instead of showing a misleading number.

Postdraw EV uses the final five-card beliefs. For a known hand, the belief is exact. For an
unknown hand, the belief is a sample from the draw model. The EV candidates include check,
bet, call, and fold as appropriate.

## Reading the breakdown

The breakdown is often more informative than the EV number. It shows:

- the probability of the all-fold branch;
- the probability of the called branch;
- the average payoff in each branch.

A bet with high EV might be winning mostly through folds. Against a player who does not fold,
that EV will disappear. A bet with lower EV but a healthier called branch may be more robust.
The breakdown tells you which.

## A practical checklist

1. Confirm the action line is legal; EV is disabled otherwise.
2. Run equity first. Understand the posterior range and its composition.
3. Run EV. Compare fold, call, and the aggressive candidates.
4. Look at required equity for the call and fold equity for the bets.
5. Read the breakdown: is the EV coming from folds or from showdown?
6. Change the profile or trust and rerun. Does the ranking of candidates change?
7. Decide. The number is one input; the sensitivity grid is the other.

> **Fundamentals lens —** Compare the EV of fold and call. If the call's required equity is higher
> than your estimated equity, fold.
>
> **Intermediate lens —** Compare bet sizes. A smaller bet may win more chips by keeping worse
> hands in; a larger bet may win more by folding better hands.
>
> **Advanced lens —** Read the breakdown. The source of EV matters as much as the amount.
>
> **Pro lens —** Use the one-street number as a local approximation, then plan the future
> streets yourself. The model's blind spot is your opportunity.
