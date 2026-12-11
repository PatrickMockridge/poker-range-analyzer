# Side pots, split pots, and settlement

The short stack is all-in for 300. You and the big blind have 1,000 behind. The board runs out,
and the short stack makes a set. Who wins which chips?

The answer is not a single pot and a single winner. It is a stack of layers. Each layer has its
own contributors and its own eligible players. Settlement is the arithmetic that turns the
layers into chips. This chapter derives the layers, then the hi/lo splits and the quartering
that follow from them.

## Layers

Every player's contribution is the total chips they put into the pot. Sort the distinct
contribution levels:

```
ℓ_1 < ℓ_2 < ... < ℓ_k
```

For each level `ℓ_j`, the layer between the previous level and this one is:

```
layer amount = (ℓ_j − ℓ_{j−1}) × #{players with contribution ≥ ℓ_j}
```

The players eligible for that layer are the **live** players whose contribution is at least
`ℓ_j`. A player who folded contributes chips but cannot win them; those chips are **dead
money** in the layer. A level supplied by only one player is an **uncalled return**: it goes
back to that player and is not part of any pot.

The invariant that catches most settlement errors:

```
Σ layer amounts + Σ uncalled returns = Σ contributions
```

Every chip is either in a layer or returned. Nothing disappears, and nothing is counted twice.

### Worked example: the short stack

Three players contribute:

```
You (BTN):        500
Short stack (SB): 300
Opponent (BB):    500
```

Distinct levels: 300, 500.

```
Level 300: 300 × 3 = 900, eligible: all three players
Level 500: 200 × 2 = 400, eligible: you and the big blind
Total pot: 900 + 400 = 1,300
```

The short stack can win only the 900 main pot. You and the big blind contest the 400 side pot.
The generated table for `holdem-sidepot-river-seven` is exactly this:

| Player        | Chips | Share of 1,300 |
| ------------- | ----: | -------------: |
| You (BTN)     |   400 |          30.8% |
| Short stack   |   900 |          69.2% |
| Opponent (BB) |     0 |           0.0% |

The short stack's set of sevens wins the main pot. Your aces win the side pot. The big blind's
queens lose both. Your total-pot equity is 30.8%, not 100%, even though you win the entire side
pot. That is why the chips column and the equity column are both necessary.

## Linearity

Each layer is settled independently. A player's total share is the sum of their shares of each
layer:

```
player equity = Σ_layers (player's layer share) / total pot
player chips  = Σ_layers (player's layer share)
```

This is linearity of expectation: the expected total is the sum of the expected layer shares,
even though the layers are correlated because they come from the same deal. The correlation
affects the variance, not the mean. A player can have a low total-pot equity and still win a
large side pot; the layers explain the difference.

## Hi/lo settlement

Omaha Hi-Lo splits each layer into a high half and a low half:

- If at least one player qualifies for low, each half is settled independently.
- If no player qualifies, the high hand takes the whole layer.
- Ties split the half.

The low must be an A–5 hand, eight-or-better, with five distinct ranks. Each player's high and
low are evaluated separately, using exactly two hole cards and three board cards for each.

### Quartering

Quartering is not a separate rule. It is what happens when you tie one half and lose the other.
With two players tying low and one player winning high:

```
High winner: 1/2 of the pot
Each low winner: 1/4 of the pot
```

The low winners are **quartered**: they receive a quarter instead of a half.

The generated `omaha-quartering` table shows the arithmetic. The pot is 180:

```
You win high:        90
You tie low:         45
Your total:         135  (75%)
Opponent ties low:   45  (25%)
Third player:         0
```

The high/low table reports the same thing in shares: you have 50% high equity and 25% low
equity; the opponent has 25% low equity and is quartered 100% of the time. The 75% total is
`90/180 + 45/180`, not a single hand's win rate.

The clean split is simpler. `omaha-split-scoop` has a pot of 120; one player wins the low half,
the other wins the high half, and each receives 60 (50%). No quartering occurs because the
halves do not tie.

## Odd chips

Fractional Monte Carlo settlement splits every pot exactly. The deterministic integer preview
uses a documented convention: the odd chip goes to the high half, and any remaining odd chips go
clockwise from the button. Room rules vary. The analyzer's convention is one valid choice, not a
universal law; if you are reviewing a live hand, use the room's rule.

## In the analyzer

Open the side-pot hand on the Pots tab:

<a class="open-in-analyzer" data-example="holdem-sidepot-river-seven" data-tab="pots" data-setup="0" href="../../?example=holdem-sidepot-river-seven&amp;tab=pots&amp;setup=0">Open the side-pot hand on the Pots tab ↗</a>

The Pots tab shows each player's contribution, the main pot, the side pot, and any uncalled
return. Read the layers before you read the equity percentages.

Then open the Omaha quartering hand on the Equity tab:

<a class="open-in-analyzer" data-example="omaha-quartering" data-tab="equity" data-setup="0" href="../../?example=omaha-quartering&amp;tab=equity&amp;setup=0">Open the quartering hand on the Equity tab ↗</a>

The high/low table and the chips column are the same settlement, seen two ways. Change the river
card to a low card or a paired board and watch the high, low, and quartered columns move.

## What this does not tell you

- **Rake, ICM, straddles, and the big-blind ante are outside the model.** The layers are the
  chips actually contributed, not the tournament value of those chips.
- **Odd-chip conventions vary.** The analyzer's convention is documented, not universal.
- **The one-street EV model still applies.** Side-pot layers decide the payoff; they do not add
  future streets or re-raises.
- **Total-pot equity can understate a side-pot win.** Read the chips and the layers.

## Practice

1. Contributions are 400, 200, and 600. What are the layers and the uncalled return?
2. A pot of 180 is split: one player wins high, two players tie low. How many chips does each
   player receive?
3. Why can a player with 30.8% total-pot equity win the entire side pot?

<details class="drill-reveal">
<summary>Answers</summary>

1. Level 200: `200 × 3 = 600`; level 400: `200 × 2 = 400`; level 600: `200 × 1 = 200`, an
   uncalled return. Layers 600 + 400 = 1,000; return 200; total contributions 1,200.
2. High winner 90; each low winner 45.
3. Because equity is a share of the whole pot, while the side pot is a separate layer. The
   player can win all of the side pot and none of the main pot.

</details>

> **Fundamentals lens —** Settlement is layers, not one pot. Find the layers before you divide
> the chips.
>
> **Intermediate lens —** Chips and total-pot equity are different views. Read both.
>
> **Advanced lens —** Quartering is a tie in one half plus a loss in the other. Count the halves,
> not the labels.
>
> **Pro lens —** Know the odd-chip convention and the room's rake. The math is exact; the house
> rules are not.
