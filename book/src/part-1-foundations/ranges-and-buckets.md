# Refresher: ranges, sizing, and the four buckets

This is the vocabulary refresher. The rest of the book assumes you already think in ranges;
skim the bucket table if the terminology is familiar. The full derivations are in
[Part II](../math/overview.md); this chapter is the short version.

A hand is what you hold. A **range** is what a player can hold. The distinction is the
difference between playing your cards and playing poker.

## Why ranges, not hands

If you put an opponent on exactly <span class="card black">A♠</span>
<span class="card black">K♠</span> every time they raise, you will be wrong often and you
will make decisions that only work against one hand. Strong players do not play one hand.
They play a distribution: some strong hands, some medium hands, some draws, and some bluffs.
The correct response to a distribution is a distribution-aware decision.

A range lets you ask better questions:

- How many combinations of value hands does this player have?
- How many draws are possible on this board?
- If I bet, which hands fold and which hands call?
- What does the _absence_ of a bet imply?

The analyzer makes those questions quantitative by storing a weight for every combination.

## Classes and combinations

In Hold'em, the 1,326 two-card combinations can be grouped into 169 **classes**: 13 pairs
(`AA`, `KK`, ...), 78 suited non-pairs (`AKs`, `AQs`, ...), and 78 offsuit non-pairs (`AKo`,
`AQs` is suited; `AQo` is offsuit). The familiar 13×13 grid is a display of these classes.

A class weight of 100 means every combination in that class is present at full weight. A
weight of 50 means half weight. The weight is not a probability of winning; it is a belief
about how likely the player is to hold that hand. The analyzer's range editor lets you paint
weights and import or export notation.

Examples of Hold'em notation:

```
AA            pair of aces
AKs           ace-king suited
A2s+          A2s, A3s, ... AQs, AKs
55-22         pairs from fives down to twos
A5s-A2s       A5s, A4s, A3s, A2s
AKo:50        offsuit ace-king at 50% weight
```

Omaha and 5-card draw use their own notation because a four- or five-card hand cannot be
described by two ranks. The analyzer uses rank slots, wildcards, suit-shape tags, and
weights. The full reference is in the appendix; the important idea is the same: a range is a
weighted set of combinations, not a list of "good hands."

## Combinations matter

Suppose an opponent's range is `AA`, `KK`, and `AKs`. How many combinations is that?

- `AA`: 6 combinations (four aces choose two).
- `KK`: 6 combinations.
- `AKs`: 4 combinations (one per suit).
- Total: 16 combinations.

Now suppose you hold <span class="card black">A♠</span>
<span class="card red">K♦</span>. Card removal changes the counts:

- `AA`: you hold one ace, so only three aces remain; 3 combinations.
- `KK`: you hold one king, so 3 combinations.
- `AKs`: you hold A♠ and K♦. A suited AK needs an ace and a king of the same suit. Spades
  and diamonds are blocked by your cards; clubs and hearts remain, so A♣K♣ and A♥K♥ are the
  only suited combinations: 2.
- Total: 8 combinations.

Your own cards remove combinations from every opponent's range. This is **card removal**, and
the analyzer applies it automatically. It is also the foundation of **blockers**: holding an
ace reduces the combinations of aces an opponent can have; holding a card of a suit reduces
flush combinations in that suit. The full counting derivation is in
[Counting the sample space](../math/counting-the-sample-space.md).

Blockers are not magic. They are arithmetic. The question is always: _which combinations does
my hand make less likely, and does that change the decision?_ The analyzer's blocker score is a
range-wide overlap heuristic, derived in
[Ranges as distributions](../math/ranges-as-distributions.md).

## The four buckets

The analyzer groups every hand into one of four policy buckets:

| Bucket                | Definition in practice                | Betting tendency                                     |
| --------------------- | ------------------------------------- | ---------------------------------------------------- |
| **Value**             | Strong enough to bet and call a raise | Bet often; call/raise often                          |
| **Medium**            | Showdown value but vulnerable         | Bet less; call more; raise rarely                    |
| **Draw / semi-bluff** | Not made, but has meaningful equity   | Bet sometimes depending on draw quality and blockers |
| **Air / bluff**       | Little or no showdown value           | Bet selectively, often with blockers                 |

The profiles assign different frequencies to each bucket. A tight profile bets value often
and air rarely. A loose-aggressive profile bets draws and air more often. A calling station
calls almost anything and raises little.

The buckets are a simplification. A hand can move between them as the board changes. Top pair
on the flop can become a medium hand on a wet turn. A flush draw that misses the river becomes
air. The analyzer recomputes the bucket from the current board and the current belief, which is
why the Composition tab changes after every action.

## Composition: the shape of a range

A range with 30% value, 20% medium, 30% draws, and 20% air is a very different opponent from a
range with 70% value and 10% air. The first range can be attacked; the second demands respect.

**Composition** is the mix. The analyzer reports it before and after each action. The
comparison is often more useful than the raw range:

- A bet from a value-heavy range is likely a value bet.
- A bet from an air-heavy range is more likely a bluff or semi-bluff.
- A check from a range that contains many strong hands is a **capped** range: the strongest
  hands might have bet. A check from a range with strong hands still present is **uncapped**.

The Composition tab shows kept and dropped classes. That is how you see _which_ part of the
range an action removed, not just how much was removed.

## Polarization

A **polarized** range contains many strong hands and many bluffs, with fewer medium hands. A
**merged** or **linear** range contains a broad spread, including medium hands.

Polarization matters for sizing. Large bets are usually polarized: the bettor wants folds
from medium hands or calls from worse. Small bets can be merged: the bettor wants calls from a
wide range. When you see an opponent use a large size on a board where their range should be
polarized, the EV tab can show whether your candidate calls are priced in.

The analyzer does not force a range to be polarized. The profile's size mixes shape how
likely each size is for each bucket. That is a modelling assumption; the book will show how to
pressure-test it.

## Sizing and the price you set

Bet sizing changes two things at once:

1. **The price you give your opponent.** A larger bet offers worse pot odds.
2. **The composition of the range that continues.** A larger bet folds more medium hands and
   gets called by a narrower, stronger range.

A bet that is too small may leave too many hands in. A bet that is too large may only get
called by hands that beat you. The analyzer's EV tab compares several sizes, but it also warns
that fold probability is bucket-based, not size-based, in this version. That is a limitation:
in reality, a larger bet folds more. Treat the size comparison as a starting point and adjust
for the opponent.

## Trust: how strongly to apply a belief

The analyzer's **trust** slider controls how much the profile's likelihoods change the prior
range:

```
posteriorWeight(hand) = priorWeight(hand) × (1 − trust + trust × P(action | hand))
```

With trust 0%, the action does not change the range. With trust 100%, the action applies
fully. With trust 80%, the range moves most of the way toward the profile's prediction.

Trust is a linear blend toward no update, not a temperature. The full derivation, including the
normalization the app deliberately omits, is in
[Bayes, likelihood, and the posterior range](../math/bayes-and-beliefs.md). The key point for
the refresher is that **a range is always conditional on assumptions**, and the trust slider
makes one of those assumptions explicit.

## Notebook lab: combinations, sensitivity, and trust

A class weight is a fraction of its combinations, and some classes depend much more on the
opponent's range than others. Notebook 01 maps that sensitivity; notebook 06 draws the trust
update.

<figure class="screenshot">
  <img src="../images/notebooks/equity-sensitivity.png" alt="13 by 13 heatmap of equity spread across tight, balanced, loose, and any-two opponent ranges" />
  <figcaption>Equity spread for every class across four opponent ranges. Large values mark classes whose equity is a claim about the opponent's range, not a property of the class. Notebook model; not an analyzer run. See [01 Combinations and the shape of equity](../notebooks/01-combinations.md).</figcaption>
</figure>

> **Notebook lab — count, then update.**
> In [01 Combinations and the shape of equity](../notebooks/01-combinations.md#lab-prompts),
> change the dead cards from `As Kd` to `Ah Kh` in the card-removal cell. In
> [06 Bayesian range updating](../notebooks/06-bayes.md#lab-prompts), move the trust step.
>
> **Observe:** offsuit classes carry 12 combinations, so a half weight moves six times the mass
> of a suited class. Trust changes posterior shares and retained mass; it is not confidence.
>
> **Reading order:** [the Part I notebook lab](../where-youre-losing/notebook-lab.md).

> **Fundamentals lens —** Stop asking "what does he have?" Start asking "what hands does he have,
> and how many of each?"
>
> **Intermediate lens —** Use combinations and blockers to compare the number of value hands
> and bluff hands in a range.
>
> **Advanced lens —** Read composition, not just width. A narrow range can be bluff-heavy or
> value-heavy; the mix changes the correct response.
>
> **Pro lens —** Treat trust as a calibration problem. The best range is the one whose
> assumptions survive contact with the specific opponent.
