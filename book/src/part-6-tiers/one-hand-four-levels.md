# One hand at four levels

The same hand can be understood at four depths of mathematics. The cards do not change; the
questions do. This chapter takes one turn decision and looks at it as a counting problem, an
expectation problem, a Bayesian problem, and a model-risk problem.

## The hand

You are on the button with <span class="card black">A♠</span>
<span class="card black">5♠</span>. The big blind is a tight player.

- Blinds 10/20. You raise to 60; the big blind calls.
- Flop: <span class="card black">K♠</span> <span class="card black">7♠</span>
  <span class="card red">2♥</span>. The big blind checks; you bet 80; the big blind calls.
- Turn: <span class="card black">9♣</span>. The big blind checks. You are to act.
- Pot: 280 chips. You have the nut flush draw and an ace overcard.

<a class="open-in-analyzer" data-example="holdem-turn-semi-bluff" data-tab="ev" data-setup="0" href="../../?example=holdem-turn-semi-bluff&amp;tab=ev&amp;setup=0">Open this hand in the analyzer ↗</a>

## The numbers

{{#include ../examples/generated/holdem-turn-semi-bluff.md}}

## Level 1 — Counting

The first question is the smallest: how many cards win the hand, and what is the chance one
arrives?

Nine spades remain unseen. On the turn, forty-six cards are unseen:

```
P(river is a spade) = 9 / 46 = 19.57%
```

The ace adds three outs, but they are not clean: an ace pairs the board's king only if the
opponent does not hold a king, and it may make the opponent two pair. Count them as partial
outs, not full ones. The rule of 2 gives `9 × 2 = 18%`, about 1.6 points low; the exact
one-card probability is 19.57%.

The flush draw is not a made hand. The counting answer is "about one time in five." That is the
floor, not the decision.

## Level 2 — Combinatorics and expectation

The second question is the range and the branches. The opponent's range is not the preflop
range; it is the range that called the flop and checked the turn. Count the strong combinations
first:

```
AA: C(3,2) = 3   (A♠ dead)
KK: C(3,2) = 3   (K♠ dead)
99: C(3,2) = 3   (9♣ dead)
77: C(3,2) = 3   (7♠ dead)
```

Those are 12 combinations of sets and overpairs. The range also contains suited aces, kings,
medium pairs, and draws. The app's Range tab shows the full posterior mass.

The turn check is evidence. Under the tight profile, the check likelihood is `1 − bet
frequency` for each bucket: value 20%, medium 65%, draw 80%, air 95%. At trust 0.8 the
multipliers are 0.36, 0.72, 0.84, and 0.96. A check keeps the medium, draw, and air hands alive
and discounts the value hands. That is why the posterior is not simply "the strong hands."

Now price the bet:

```
P = 280, B = 93
EV(bet) = F × P + (1 − F) × C
```

The generated table gives `F = 56.3%` and `C = 70.4`. Reconstruct:

```
0.563 × 280 + 0.437 × 70.4 = 157.6 + 30.8 = 188.4
```

The table reports 188.9 because the EV uses the sampled all-fold frequency, 56.52%, not the
displayed expected fold probability. The identity is exact with the sampled frequency. The key
fact is that `C = 70.4` is positive: the draw has enough equity when called that the bet does
not need folds to be profitable. Check is 105.8; Bet 93 is 188.9; the bet is the better action.

## Level 3 — Bayes and sensitivity

The third question is how much the answer depends on the belief. The river hand's sensitivity
block is the template; for this turn hand, the grid changes the opponent profile and the trust:

| Assumption | Best aggressive EV | Fold equity |
| ---------- | -----------------: | ----------: |
| balanced   |              174.9 |       47.0% |
| tight      |              188.9 |       56.3% |
| lag        |              171.2 |       42.5% |
| bluffy     |              168.8 |       43.5% |

| Trust | Best aggressive EV | Fold equity |
| ----- | -----------------: | ----------: |
| 0%    |              152.5 |       43.3% |
| 25%   |              162.5 |       46.9% |
| 50%   |              173.4 |       50.9% |
| 80%   |              188.9 |       56.3% |
| 100%  |              191.1 |       57.0% |

The best action stays Bet 93 across the grid; the magnitude moves. The seed sweep makes the
same point: five seeds give 186.2, 188.9, 192.4, 191.7, and 191.9, with intervals around ±3.5
chips. The decision is stable even though the number is not.

The Bayesian point is the turn check. If the opponent were more likely to bet value hands, the
check would be stronger evidence for medium and air; the posterior would be more bluff-heavy
and the semi-bluff more attractive. If the opponent traps with value, the check is weaker
evidence and the bet is worse. Trust controls how far that update moves. It is a linear blend
toward no update, not a temperature, and it is not monotone in the decision.

## Level 4 — Model risk

The fourth question is what the model leaves out. The one-street EV omits:

- **The check-raise.** A strong opponent can raise the turn. The model lets them fold or call,
  so a bet that looks good here can be punished.
- **The river.** The turn bet is part of a three-street plan. If the flush hits, the hero can
  bet again; if the board pairs, the plan changes.
- **Size-dependent folds.** The model uses the same fold probability for every size. In reality,
  a larger bet folds more, which is why the real size ranking may differ from the model's.
- **Opponent adjustment.** The profile is static. A player who notices the hero's frequency will
  change their response.

The protocol is the one from Chapter 8: base case, then profile, trust, precision, and a pinned
range. If the decision flips inside the plausible grid, it is parameter-dependent. If it
survives but the omitted branch would change it, it is structurally fragile.

## The four levels in one table

| Level           | Mathematical question                      | Answer in this hand                                                                          |
| --------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------- |
| **Counting**    | What is the probability the draw arrives?  | `9/46 = 19.57%` for the flush; the ace is a partial out.                                     |
| **Expectation** | What is the bet worth across its branches? | `EV = 0.5652×280 + 0.4348×70.4 = 188.9`; check 105.8.                                        |
| **Bayes**       | How does the turn check change the range?  | The check discounts value and keeps medium/draw/air; the posterior is not the preflop range. |
| **Model risk**  | What does the one-street tree omit?        | The check-raise, the river plan, size-dependent folds, and opponent adjustment.              |

The hand does not get a different answer at each level. It gets a deeper understanding of the
same decision. That is the progression this book is teaching.

> **Fundamentals lens —** Can you count the outs and name the price? If not, the higher levels
> have no foundation.
>
> **Intermediate lens —** Can you write the branch identity and reconstruct the EV? That is the
> bridge from equity to a decision.
>
> **Advanced lens —** Can you read the posterior and the sensitivity grid? The action is only
> as good as the belief that supports it.
>
> **Pro lens —** Can you name the omitted branch and say which way it moves the answer? The
> model's blind spot is your edge.

## Drill this

- [Combo draw facing a turn bet](../drills/holdem-drills.md)
