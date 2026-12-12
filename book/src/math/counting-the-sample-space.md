# Counting the sample space

The big blind calls your raise, calls the flop, checks the turn, and bets the river. How many
hands can they actually have?

Not "a lot." A specific number. The answer is a count of exact two-card combinations, reduced
by every card you can see. This chapter builds that count from the multiplication principle.
Every probability in the rest of the book has a count like this in its denominator.

## The combination rule

If you choose `k` items from `n` without replacement and the order does not matter, the number
of choices is:

```
C(n, k) = n! / (k! (n − k)!)
```

For two cards from a fifty-two-card deck:

```
C(52, 2) = 52 × 51 / 2 = 1,326
```

The numerator counts ordered pairs: fifty-two choices for the first card, fifty-one for the
second. The denominator divides by two because `A♠ K♦` and `K♦ A♠` are the same hand.

A Hold'em **range** is a set of these 1,326 combinations with a weight on each. The app groups
them into 169 **classes** for editing, because the 1,326 combinations are hard to paint by
hand.

## Why 169 classes, and why 6, 4, 12

A class is defined by two ranks and whether the suits are the same.

- **Pairs:** 13 ranks. Each pair has `C(4,2) = 6` suit combinations.
- **Suited non-pairs:** `C(13,2) = 78` rank pairs. Each has 4 combinations, one per suit.
- **Offsuit non-pairs:** the same 78 rank pairs. Each has `12` combinations, because the first
  card has 4 suits and the second has 3 different suits.

Check the total:

```
13 × 6      = 78
78 × 4      = 312
78 × 12     = 936
78 + 312 + 936 = 1,326
```

The class count is `13 + 78 + 78 = 169`. The app paints classes and stores combination-level
beliefs, which is why a class weight of 50% means "half of the six AA combinations," not "half
of one hand."

<figure class="screenshot">
  <img src="../images/notebooks/class-combo-counts.png" alt="13 by 13 grid of hand classes annotated with 6, 4, or 12 combinations" />
  <figcaption>The class grid with its concrete combination count. Pairs carry 6, suited non-pairs 4, offsuit non-pairs 12. Exact combinatorics from the statistical notebook; not an analyzer run.</figcaption>
</figure>

The asymmetry is the point: a half-weight offsuit class moves six times as many combinations as a
half-weight suited class. Notebook 01 counts the same grid and then varies the opponent's range;
its lab prompt changes the dead cards and recounts `AA`, `KK`, and `AKs`. [Notebook lab:
01](../notebooks/01-combinations.md#lab-prompts).

## Card removal

Every card you can see is unavailable to the opponent. Remove it before counting.

Suppose you hold <span class="card black">A♠</span> <span class="card red">K♦</span>. Consider
the range `AA, KK, AKs`:

```
AA:  C(3, 2) = 3      (the ace of spades is gone)
KK:  C(3, 2) = 3      (the king of diamonds is gone)
AKs: 4 − 2   = 2      (A♠K♠ and A♦K♦ are impossible)
total         = 8
```

Without card removal the same range has `6 + 6 + 4 = 16` combinations. The visible cards cut it
in half.

The arithmetic is the same for offsuit hands, with one extra correction. `AKo` has 16
combinations. `A♠` blocks four of them; `K♦` blocks four more; `A♠K♦` was counted in both
groups, so add it back once:

```
16 − 4 − 4 + 1 = 9
```

This is inclusion–exclusion. The app applies it to every combination before it samples or
displays a range. A dead card does not merely lower a percentage; it removes specific
combinations, and often it removes the combinations that matter most.

## The larger games

Hold'em is the small case. The same rule produces the other sample spaces:

```
Omaha hole cards:   C(52, 4) = 270,725
Five-card draw:     C(52, 5) = 2,598,960
```

An Omaha hand is evaluated by choosing exactly two of the four hole cards and exactly three of
the five board cards:

```
C(4, 2) × C(5, 3) = 6 × 10 = 60 five-card hands per player
```

On the turn, with four board cards, the board choices are `C(4,3) = 4`, so the count is 24. On
the flop it is `6 × C(3,3) = 6`. This is why Omaha equity is more expensive per trial: each
player's score is the best of sixty evaluations, not one.

A five-card draw replacement is a choice from the cards left after the discards. With no other
dead cards, a three-card draw has:

```
C(47, 3) = 47 × 46 × 45 / 6 = 16,215
```

possible replacement sets. A two-card draw has `C(47,2) = 1,081`; a one-card draw has 47.

## Enumeration versus sampling

Count the work for a heads-up Hold'em equity run. Two ranges of 1,326 combinations give:

```
1,326 × 1,326 = 1,758,276 matchups
```

before the board is dealt. On the flop there are `C(45,2) = 990` runouts, so an exact
enumeration is over a billion evaluations. The analyzer's exact-path budget is 2,000,000
evaluations; most multi-street jobs are far above it, so the app samples instead. Chapter 7
derives the sampling error.

The practical consequence: a range is not a vague shape. It is a finite list, and you can count
it. The app's "N combos" label is that list, weighted and reduced by the cards on the table.

## In the analyzer

Open the river hand on the Range tab:

<a class="open-in-analyzer" data-example="holdem-river-second-pair" data-tab="range" data-setup="0" href="../../?example=holdem-river-second-pair&amp;tab=range&amp;setup=0">Open the river hand on the Range tab ↗</a>

The opponent's starting range is written in class notation. The grid shows the classes; the
combo count shows the weighted mass after card removal. Count one row by hand before you read
the total: pick a pair, subtract the dead cards, and compare.

Then open the blocker drill:

<a class="open-in-analyzer" data-example="drill-holdem-river-ace-blocker" data-tab="range" data-setup="0" href="../../?example=drill-holdem-river-ace-blocker&amp;tab=range&amp;setup=0">Open the ace-blocker drill on the Range tab ↗</a>

The <span class="card black">A♠</span> in the hero's hand removes nut-flush combinations from
the opponent's range. The count changes before any betting model is applied. That is card
removal, not Bayes; the action update comes in Chapter 4.

## What counting does not tell you

- **Weights are beliefs.** A class weight of 50% is an assumption, not a probability measured
  from the deck.
- **Only known cards are removed.** A folded player's unseen cards are treated as random, not
  as a range.
- **The support and the mass are different.** The support is the set of combinations with
  positive weight; the mass is the weighted total. An action can shrink the mass without
  removing a single class.
- **Variant ranges are sparse.** Omaha and draw store only active combinations, capped at
  250,000; a range that expands past the cap is rejected rather than silently truncated.

## Practice

1. You hold <span class="card black">A♠</span> <span class="card red">K♦</span>. Count the
   combinations in `QQ+, AKs, AKo`.
2. Compute `C(52,4)` and `C(47,3)` without a calculator, then check the arithmetic.
3. An Omaha hand reaches the turn. How many five-card evaluations does each player make? Why is
   it not sixty?

<details class="drill-reveal">
<summary>Answers</summary>

1. `QQ 6 + KK 3 + AA 3 + AKs 2 + AKo 9 = 23`.
2. `C(52,4) = 270,725`; `C(47,3) = 16,215`.
3. Twenty-four: `C(4,2) × C(4,3) = 6 × 4`. Sixty requires a five-card board.

</details>

> **Fundamentals lens —** Count the combinations before you argue about the percentage. The
> denominator is a count.
>
> **Intermediate lens —** Card removal changes the support, not just the mass. Ask which
> combinations your cards delete.
>
> **Advanced lens —** The gap between the support count and the weighted mass is evidence about
> the action line. Track both.
>
> **Pro lens —** Know the enumeration budget. A number that looks exact may be a sample, and a
> sample has an interval.
