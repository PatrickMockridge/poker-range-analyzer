# How ranges become beliefs

A starting range is a prior. An action is evidence. The posterior is what you should believe
after the evidence. The analyzer's entire value comes from making that sentence operational.

## The four range sources

Every action in the action line has a **range source**:

| Source              | What it does                                                                       | When to use it                                              |
| ------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **Carry**           | No reweighting; the prior passes through unchanged                                 | Early streets, or when you have no model of the action      |
| **Model**           | Reweights by how likely each hand is to take the action under the selected profile | When you want the profile assumption to shape the posterior |
| **Chart**           | Replaces the range with a positional preset                                        | Preflop charts and known opening ranges                     |
| **Pinned (manual)** | Replaces the posterior with a range you enter or paint                             | When your read is stronger than the model                   |

The default for preflop, predraw, and the draw round is **Carry**. The default for postflop
streets is **Model**. You can switch any action's source in the Range tab.

### Where the prior comes from

The default starting range is **computed**, not painted. The app orders the 169 classes by how
often the baseline charts include them, with the preflop strength percentile as a small
tie-breaker. Position, preflop role (open, defend, 3-bet), and stack depth then set a threshold
and a mix band:

```
frequency(class) = smoothstep((orderPosition − threshold) / band + 0.5)
```

Strong classes receive 100, boundary classes receive a partial frequency, and weak classes
receive 0. Each source chart calibrates the threshold so the computed range has the same breadth
as the chart at 100 big blinds; stack depth shifts the threshold and band slightly. This is a
transparent baseline, not a solver, and the Range tab labels it `model v1` and shows the
threshold, band, full/mixed/off counts, combos, and share of all 1326 combos.

The Chart basis is analogue too: it keeps the chart's exact support, preserves authored `:NN`
weights, and applies a boundary taper so the strongest supported classes are full and the edge
of the support is partial. There is no binary 100/0 Chart range. Manual editing (painting or
notation) switches the seat to a manual prior while keeping the role, versus, chart id, and
manual weights in the same `PriorState` record, so switching back restores them. Changes to the
button, stack, blinds, seat count, or variant re-derive the range from the current inputs rather
than rewriting stored copies. That is the `L-PRIOR` and `L-ONE` guarantee.

Charts are useful because they encode a baseline. If the button opens with a known range, the
action line can use that chart instead of asking the model to infer it. Manual pins are the
escape hatch: you can paste notation or paint classes after watching the player for an hour.
Manual overrides are node-local; editing earlier state can make them unreachable, which the
analyzer flags.

## The model update

For a modelled action, the posterior weight is:

```
posteriorWeight(hand) = priorWeight(hand) × (1 − trust + trust × P(action | hand))
```

This is **smoothed Bayes with omitted normalization**. The textbook update is `prior ×
likelihood`, divided by the evidence. The app replaces the likelihood with
`(1 − t) + t × likelihood`, which pulls the update toward the prior at low trust, and it keeps
the absolute scale instead of dividing by the evidence. The normalized shares, the composition,
and the sampling are scale-invariant; the displayed effective combo mass is not. The derivation
and the comparison with textbook Bayes are in
[Bayes, likelihood, and the posterior range](../math/bayes-and-beliefs.md).

The model computes `P(action | hand)` from the hand's bucket, the betting context, and the
profile. Trust controls how far the posterior moves:

- trust 0%: `posterior = prior`; the action has no effect.
- trust 100%: `posterior = prior × P(action | hand)`, unnormalized.
- trust 80%: a blend of the two.

The update keeps the absolute likelihood scale. An action that is unlikely for most hands
removes range mass; an action that is likely for many hands preserves it. The Composition tab
shows the before/after mix, and the Range tab shows the pattern weights.

## Features: why a hand takes an action

The model does not treat every hand in a bucket identically. It computes features from the
board and the hand:

- made-hand category and rank;
- kicker strength;
- draw type and quality (flush draw, open-ended, gutshot, combo draw);
- blockers (how much the hand overlaps the other players' ranges);
- for Omaha, constrained high hand, A–5 low, high/low draw quality, and blockers;
- for draw, made category, pair/trips rank, flush/four-flush, straight-draw shape, and draw
  quality.

Those features determine the bucket and the context passed to the profile. A flush draw with
two overcards is treated differently from a gutshot with no overcards, even though both are
"draws."

The analyzer caches feature tables per board so repeated renders do not recompute them. The
WASM engine and the TypeScript oracle compute the same features; parity tests assert the
results.

## Card removal and dead cards

Every known card is removed from every opponent's range:

- board cards;
- your hole cards;
- any exposed opponent hole cards;
- exact draw discards and replacements.

Card removal changes combination counts. If you hold an ace, an opponent cannot have the
combinations of AA that use that ace. If you hold a spade, flush combinations in spades are
reduced. The model applies removal before sampling, so the posterior and the equity both
reflect it.

Folded players' unseen cards are ignored. The analyzer does not assume that a folded player
had a particular range of cards; it only removes the cards it actually knows. This is a
documented limitation. In a live game, a folded player's cards are unknown, and treating them
as random is usually the least bad assumption.

## Sparse beliefs in Omaha and draw

Hold'em can afford a dense array of 1,326 combinations. Omaha has 270,725 four-card
combinations and draw has 2,598,960 five-card combinations. Storing a dense weight for every
combination with ten players would be wasteful and often impossible.

The analyzer uses **sparse beliefs**:

- only active combinations are stored;
- combinations are encoded with a combinadic codec;
- weights are stored alongside the combination ids;
- dead-card filtering removes incompatible combinations;
- sampling uses a weighted sparse sampler.

A pattern is a rank multiset with optional wildcards and an optional suit-shape partition (for
example, `AA**`, `AAKK/ds`, or `AAK72/41`). The range editor lets you set pattern weights and
exact pins; a pattern expands to every concrete class and combo it covers. Patterns may
overlap, and a hand takes the highest weight among them. A range that expands past the
active-combination budget is rejected with an error rather than silently consuming memory.

## The likelihood scale

The model computes a likelihood for each hand, not a probability normalized across the range.
This is important: if an action is unlikely for every hand, the entire posterior mass
shrinks. The action is evidence that the player is doing something unusual, and the analyzer
shows the resulting range as smaller.

The consequence is that the posterior is not a probability distribution in the strict sense;
it is a weighted belief. The equity sampler normalizes the weights when it samples. The
Composition tab shows the absolute mass and the equivalent number of combinations, so you can
see when an action has removed a lot of the range.

## Why the model is not GTO

The model is a set of assumptions about how a player maps hands to actions. It is not an
equilibrium solver. It does not compute a mixed strategy that makes the opponent indifferent.
It does not account for future streets, stack-to-pot ratios beyond the current decision, or
the opponent's adjustment to your strategy.

That is not a flaw to hide; it is the tool's scope. The value is in **making assumptions
explicit and testable**. You can change the profile, move the trust slider, pin a range, and
see which conclusions survive. A conclusion that only holds at trust 100% and against a
specific profile is fragile. A conclusion that survives a range of assumptions is robust.

## A practical workflow

1. Start with a credible prior: the computed opening range, a preset chart, or a range you have
   observed. The computed prior is frequency-weighted; check its role, stack, and mixed classes
   before trusting it.
2. Record the action line, using Carry for early streets and Model for postflop actions.
3. Read the Range tab: what is left? Is it wider or narrower than you expected?
4. Read the Composition tab: is the range value-heavy, draw-heavy, or air-heavy?
5. Move the trust slider and the profile. Does the decision change?
6. Pin a range only when your observation is stronger than the model.

The next chapter explains the profiles and trust in more detail. Then the book moves from
mechanics to strategy.

> **Fundamentals lens —** Use Carry until you understand the action. Do not let a model you do not
> trust rewrite your range.
>
> **Intermediate lens —** Compare the Range and Composition tabs after each action. The shape
> of the range matters more than its width.
>
> **Advanced lens —** Ask which hands were removed, not just how much mass was removed.
>
> **Pro lens —** Treat every posterior as a hypothesis. Change the assumptions and see which
> decisions are robust.
