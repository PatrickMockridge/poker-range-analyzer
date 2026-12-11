# Semi-bluffing: draws that bet

A **semi-bluff** is a bet with a hand that is not currently best but has a meaningful chance to
become best. The bet wins immediately when the opponent folds, and it wins later when the draw
improves. That combination is why semi-bluffs are one of the most profitable plays in poker.

## The two ways to win

A semi-bluff has two sources of value:

1. **Fold equity:** the opponent folds now, and you win the pot without a showdown.
2. **Draw equity:** the opponent calls, the draw improves, and you win at showdown.

The one-street EV formula is:

```
EV(bet) = F × P + (1 − F) × [E × (P + 2B) − B]
```

where F is the probability everyone folds, P is the pot before the bet, B is the bet, and E is
your equity when called. The first term is the fold branch; the second is the called branch.

A semi-bluff can be profitable even when E is below 50%. The fold branch does the rest.

## Why not just call?

A call realizes equity but does not generate fold equity. A semi-bluff can win the pot
immediately and can also improve. The trade-off:

- A bet risks more chips when called.
- A bet folds out some hands that would have paid you off if you hit.
- A bet can be raised, which the one-street model ignores.

The right choice depends on the opponent's folding frequency, the strength of your draw, and
the price. The EV tab compares call, bet sizes, and raise candidates.

## Choosing the draw

Not all draws are equal semi-bluff candidates. The best draws have:

- **High equity when called.** A combo draw (flush draw plus straight draw) is better than a
  gutshot.
- **Nut potential.** A draw to the nuts wins the maximum when it hits and avoids losing to a
  higher draw.
- **Blockers.** A draw that blocks the opponent's strong hands is more likely to fold them out.
- **Clean outs.** A draw whose outs do not make the opponent a better hand.

The analyzer's draw quality feature captures some of this. The profile boosts draw betting by
`0.5 + drawQuality`, so a strong draw is more likely to be selected as a semi-bluff. That is a
heuristic, not a full ranking, but it points in the right direction.

## Sizing

- **Small bets** risk less and can fold out weak hands, but they offer the opponent a good
  price with draws and medium hands.
- **Medium bets** are the standard semi-bluff size: enough fold equity, not too much risk.
- **Large bets** maximize fold equity but commit more chips and narrow the calling range to
  strong hands and strong draws.
- **All-in** is a stack-to-pot decision; use it when the fold equity and the draw equity
  together justify the risk.

The EV tab's size comparison is limited by the profile-size caveat: fold probability is
bucket-based, not size-based. Treat the ordering as a guide and adjust for the opponent.

## Multiway caution

In a multiway pot, the semi-bluff has to get past more than one opponent. The probability that
everyone folds is the product of the individual fold probabilities. That product falls quickly:

- If each opponent folds 50% of the time, two opponents fold together 25% of the time.
- If each folds 40%, two opponents fold together 16% of the time.

At the same time, the pot is larger, so the reward for folding everyone is bigger. The
trade-off is usually unfavorable with weak draws and favorable with strong draws and good
blockers. The analyzer's multiway examples show the difference.

## Turn and river barrels

A **barrel** is a bet on a later street after betting an earlier one. The turn barrel is often
the most powerful semi-bluff because:

- the pot is larger;
- the opponent's range is narrower;
- the turn card can improve your draw or your story.

The river barrel is a pure bluff if you missed, because there is no draw equity left. The
decision is entirely about fold equity and blockers. The EV tab is most reliable on the river
because there are no future streets.

## A worked example

In the Hold'em semi-bluff example, you hold <span class="card black">A♠</span>
<span class="card black">5♠</span> on a board of <span class="card black">K♠</span>
<span class="card black">7♠</span> <span class="card red">2♥</span>
<span class="card black">9♣</span>. You have the nut flush draw and an ace overcard. The
opponent has checked the turn. The analyzer's EV tab compares checking and several bet sizes.

The generated table in the worked-example chapter shows the fold equity and called EV for each
size. The key lesson is not the exact chip amount; it is the structure:

- checking has positive equity but no fold equity;
- betting wins the pot immediately some of the time;
- the best size balances fold equity against the risk of being called by a stronger hand.

Against a tight opponent, the fold equity is higher. Against a calling station, it is lower.
The profile and trust sliders let you see both worlds.

## Common semi-bluff mistakes

- **Semi-bluffing a calling station.** If the opponent does not fold, the fold branch
  disappears.
- **Semi-bluffing into a strong range.** If the opponent's range is value-heavy, the called
  branch is bad and the fold equity is low.
- **Choosing a weak draw with no blockers.** The bet has neither enough equity nor enough fold
  equity.
- **Ignoring the raise risk.** A strong opponent can raise, and the one-street model does not
  include that.
- **Betting the turn and giving up on the river without a plan.** The barrel is a multi-street
  decision. The flop bet should set up the turn, and the turn bet should set up the river.

## The math of the semi-bluff

A semi-bluff is a bet tree with two branches:

```
EV(bet) = F × P + (1 − F) × C
C = E_called × (P + 2B) − B
```

If the called branch loses money, the bet needs `F* = |C|/(P + |C|)` folds. If the called branch
makes money, `F* = 0`: the bet does not need folds to be profitable.

The turn semi-bluff is the worked case. `P = 280`, `B = 93`, the called EV is 70.4, and the
sampled all-fold frequency is 56.52%. The EV is
`0.5652 × 280 + 0.4348 × 70.4 = 188.9`, against 105.8 for checking. The draw is profitable when
called, so the fold equity is a bonus. Smaller sizes keep the called branch healthier; larger
sizes buy folds at a worse price. The derivation is in
[Expectation and the decision tree](../math/expectation-and-decision-trees.md).

> **Fundamentals lens —** A semi-bluff is a bet with a draw. It wins by folding the opponent or by
> hitting the draw.
>
> **Intermediate lens —** Pick draws with high equity, nut potential, and blockers. Avoid
> semi-bluffing calling stations.
>
> **Advanced lens —** Compare the fold branch and the called branch. The best size is the one
> that maximizes their sum, not the one with the most fold equity.
>
> **Pro lens —** Plan the turn and river before you bet the flop. A semi-bluff is a story with
> three chapters, not one.

## Drill this

- [Combo draw facing a turn bet](../drills/holdem-drills.md)
