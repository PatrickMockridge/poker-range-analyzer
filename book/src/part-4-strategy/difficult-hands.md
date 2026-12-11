# Difficult hands in tight spots

Some hands are easy: the nuts, the pure bluff, the obvious fold. The hands that separate
players are the marginal ones — second pair, weak top pair, a low draw, a bluff-catcher facing
a large river bet. These are the hands where ranges matter most, because your absolute hand
strength is not enough to decide.

## The marginal made hand

A **marginal made hand** has showdown value but is not strong enough to build a large pot. It
beats some of the opponent's range and loses to the rest. Examples:

- second pair on a dry board;
- top pair with a weak kicker;
- an underpair to the board;
- a low two pair on a board with a flush draw;
- a weak pat hand in draw.

The question is not "is my hand good?" It is "how does my hand do against the opponent's
range, and what price am I being offered?"

## Range versus hand

A hand is a point; a range is a distribution. A marginal hand can be:

- **Ahead of the range** but vulnerable to draws;
- **Behind the value range** but ahead of the bluffs;
- **A bluff-catcher** that wins only when the opponent is bluffing;
- **A thin value hand** that beats the calling range but loses to the raising range.

The analyzer's Equity tab gives the showdown share against the current range. The EV tab gives
the value of each action. The Composition tab tells you whether the range is value-heavy or
bluff-heavy.

## Pot control

**Pot control** is the strategy of keeping the pot small with a marginal hand. It is not
passive; it is a choice about risk. If your hand is ahead of the range but loses to the top of
the range, a large pot magnifies the cost of being behind.

Ways to control the pot:

- check behind on the flop or turn;
- call instead of raising;
- choose a smaller bet size;
- avoid turning a medium hand into a bluff.

The analyzer's EV tab often shows that a small bet or a check outperforms a large bet with a
medium hand. That is pot control in numbers.

## When to bet a marginal hand

A marginal hand can be bet for:

- **Thin value:** worse hands call.
- **Protection:** draws fold or pay.
- **Denial:** better hands fold (rare).
- **Fold equity:** the opponent folds a hand with equity.

The bet is good only if the sum of these effects is positive. Against a calling station, thin
value can be profitable; against a strong player, a marginal hand may be better as a check-call.

## Facing a large bet

A large river bet puts a marginal hand in a tight spot. The decision depends on:

- the opponent's value range;
- the opponent's bluff frequency;
- the price (required equity);
- your blockers;
- the opponent's ability to value-bet thin.

If the opponent's range is polarized, a bluff-catcher can be profitable even though it loses
to the value hands. If the range is merged and value-heavy, folding is often correct.

The analyzer's Equity tab shows your equity against the betting range. The EV tab shows the
call EV. The Composition tab shows whether the range is polarized. Use all three.

## The strong-player problem

Against a strong, adaptable player, the marginal hand is harder because:

- they value-bet thinner;
- they bluff more selectively;
- they adjust to your tendencies;
- they can raise a bet you thought was safe;
- their bet sizing is less predictable.

The model's one-street EV does not capture the re-raise or the multi-street plan. The profile
may not capture the player's adjustment. The trust slider should reflect that uncertainty.

The right response is not to avoid marginal hands. It is to:

1. build a more specific range for the player;
2. lower trust when the action is ambiguous;
3. compare candidate EVs rather than relying on a single number;
4. consider the re-raise risk manually;
5. choose the line that is robust to a range of assumptions.

## A worked example

The Hold'em second-pair example has you holding
<span class="card red">A♥</span> <span class="card red">T♥</span> on
<span class="card black">K♠</span> <span class="card red">T♦</span>
<span class="card black">7♣</span> <span class="card red">3♥</span>
<span class="card black">2♠</span>. You have second pair with an ace kicker. A tight opponent
bets the river.

Your hand beats some bluffs and loses to top pair, sets, and two pair. The river bet is large.
The analyzer's generated table shows the call EV, the required equity, and the sensitivity to
the opponent's profile and trust. The lesson is that the call is not decided by "I have a
pair." It is decided by the price and the composition of the opponent's betting range.

## A checklist for marginal hands

1. Identify your hand's category and its place in the range.
2. Identify the opponent's range and composition.
3. Compare your equity with the required equity.
4. Ask whether a bet is for value, protection, or fold equity.
5. Consider pot control: is a smaller pot better for your hand?
6. Consider the re-raise risk the model ignores.
7. Choose the line that is robust across the plausible assumptions.

## The math of the marginal hand

A marginal hand is a price comparison with error bars. The river second-pair hand calls 120 into
360: required equity `120/480 = 25%`, generated equity 23.6% ±0.83, call EV −9.3 ±4.0. The
implied equity from the EV is `(120 − 9.3)/480 = 23.06%`, within the equity interval. The two
runs agree; they do not decompose exactly.

The sensitivity grid is part of the decision. The call EV is −23.3 against balanced, −9.3
against tight, −32.2 against lag, and −42.0 against bluffy. Every cell is negative, so the fold
is robust to those profiles. The trust path is not monotone: −43.5 at 0%, −26.5 at 50%, −9.3 at
80%, −44.3 at 100%. Read the grid, not one cell. The derivation is in
[Model risk and decision stability](../math/model-risk-and-decision-stability.md).

> **Fundamentals lens —** With a marginal hand, prefer a smaller pot. Check or call more often
> than you raise.
>
> **Intermediate lens —** Compare your equity with the required equity. A pair that is behind
> the range can still be a profitable call at the right price.
>
> **Advanced lens —** Separate thin value from bluff-catching. They are different decisions
> with different risks.
>
> **Pro lens —** Against strong players, the marginal hand is a range-and-frequency problem.
> The best line is the one that is robust to their adjustments, not the one that maximizes EV
> against a single profile.

## Drill this

- [Thin value with top pair](../drills/holdem-drills.md)
