# Bluffing: air, blockers, and fold equity

A **bluff** is a bet with a hand that has little or no chance to win at showdown. It is
profitable only when the opponent folds often enough. That makes bluffing a bet on the
opponent's range and behavior, not on your cards.

## The bluff equation

For a pure bluff with no equity when called:

```
EV(bluff) = F × P − (1 − F) × B
```

where F is the fold probability, P is the pot before the bet, and B is the bet size. The
break-even fold probability is:

```
F* = B / (P + B)
```

A half-pot bluff needs the opponent to fold 33% of the time. A pot-sized bluff needs 50%. An
all-in bluff needs the opponent to fold more than the pot-to-stack relationship implies.

Most bluffs are not pure. A hand with a gutter, an overcard, or a backdoor draw has some
equity when called. The semi-bluff formula from the previous chapter is the more general case.
The pure-bluff formula is a useful floor.

## Story

A bluff tells a story. The story is credible when:

- the opponent's range is capped;
- the board favors your range;
- your line is consistent with the value hands you are representing;
- your bet size is consistent with the story;
- you have blockers to the opponent's strong hands.

A bluff that represents a hand you could not have is a bad bluff, even if the opponent folds.
A bluff that represents a hand you could have is more credible.

The analyzer's Range and Composition tabs help you test the story. Does the posterior range
actually contain the value hands you are representing? Does the opponent's range contain enough
folding hands? If not, the story is weak.

## Blockers

Blockers are the most practical bluff-selection tool. A blocker reduces the combinations of a
strong hand in the opponent's range. If you hold a card that makes the opponent's nut hands
less likely, your bluff is more likely to succeed.

Examples:

- On a board with three hearts, holding the <span class="card red">A♥</span> reduces the
  opponent's nut-flush combinations.
- On an ace-high board, holding an ace reduces the opponent's combinations of top pair and
  two pair.
- On a board where the opponent's value range is sets, holding a card that blocks the set rank
  reduces the number of combinations that can call.

Blockers are not a license to bluff. The opponent must still be capable of folding. A blocker
against a calling station is mostly irrelevant.

## Board coverage and frequency

A balanced player bluffs often enough to make the opponent indifferent between calling and
folding. If you never bluff, the opponent can fold all their bluff-catchers. If you bluff too
much, the opponent can call with any pair.

The theoretical bluff-to-value ratio depends on the bet size. A pot-sized bet needs roughly
one bluff for every two value bets to make the opponent indifferent (assuming no equity and no
future streets). A smaller bet needs a different ratio. The analyzer does not compute a full
balanced ratio; it shows the EV of your candidates under the opponent's profile.

The practical lesson is frequency: **do not bluff only when you feel like it, and do not bluff
every time you miss.** Choose candidates by blockers, board coverage, and the opponent's
folding tendency.

## Bluffing versus bluff-catching

Bluffing and bluff-catching are mirror images:

- A bluff bets with a weak hand and hopes the opponent folds.
- A bluff-catch calls with a weak hand and hopes the opponent is bluffing.

Both depend on the opponent's range composition. If the opponent's betting range is value-heavy,
bluffing is bad and bluff-catching is good. If the betting range is bluff-heavy, the reverse.

The analyzer's Composition tab shows the mix after the action. The Equity tab shows your
hand's equity against that mix. The EV tab shows the call or bluff EV. Use all three.

## Exploiting specific opponents

The built-in profiles are useful archetypes:

- **Against a tight player:** bluff less. Their range is value-heavy and their folding
  frequency with strong hands is low.
- **Against a calling station:** bluff less. Their calling frequency is high, so the fold
  branch is small.
- **Against a loose-aggressive player:** bluff less with air, but call more with bluff-catchers.
  Their betting range contains more bluffs.
- **Against a passive player:** bluff more when they check, but be careful when they bet. A
  passive player's bet is usually value.
- **Against a bluffy player:** call more with bluff-catchers and avoid bluffing into them.

These are starting points. The best adjustment is based on observed frequencies, not on a
label.

## Multiway bluffs

Bluffing into multiple opponents is harder because everyone has to fold. The probability of
all folds is the product of the individual fold probabilities. A bluff that works against one
opponent may be unprofitable against three.

The exceptions are:

- the pot is large enough to compensate for the lower fold probability;
- your blockers are strong;
- the board favors your range and the opponents' ranges are capped;
- the opponents are tight and capable of folding.

The analyzer's multiway examples show how quickly the fold equity collapses.

## A worked example

In the 5-card draw missed-flush example, you hold
<span class="card black">A♠</span> <span class="card black">K♠</span>
<span class="card black">Q♠</span> <span class="card black">J♠</span>
<span class="card red">3♦</span> after drawing one and missing the flush. The opponent stands
pat with two pair. You have ace-high, no showdown value against a pat hand. The postdraw
decision is a bluff or a check.

The analyzer's EV tab compares betting and checking. Against a tight opponent, the bluff may
have some fold equity; against a calling station, it has almost none. The generated table in
the worked-example chapter shows the exact numbers under the stated profile.

The lesson is not "always bluff a missed draw." It is "a bluff is a bet on the opponent's
folding range." If the opponent's range is a pat two pair and the profile says they call, the
bluff is a donation.

## Common bluffing mistakes

- **Bluffing because you missed.** Missing a draw is not a reason to bluff. The reason is the
  opponent's folding range.
- **Bluffing a calling station.** The fold branch is too small.
- **Bluffing multiway without a plan.** The all-fold probability is low.
- **Ignoring blockers.** The best bluff candidates block the opponent's strong hands.
- **Bluffing the same frequency against every opponent.** Exploitation requires adjustment.
- **Forgetting the re-raise.** A strong opponent can raise, and the one-street model does not
  include that.

## The math of the bluff

A zero-equity bluff of `B` into a pot of `P` wins `P` when the opponent folds and loses `B` when
they call:

```
EV(bluff) = F × P − (1 − F) × B
set 0: F* = B/(P + B)
```

A pot-size bluff needs 50% folds; a half-pot bluff needs 33.3%; a three-quarter-pot bluff needs
42.9%. Multiway, the all-fold probability is the product of the individual fold frequencies. If
two opponents each fold 50%, the bluff succeeds immediately only 25% of the time, which is below
the 33.3% a half-pot bluff needs. That is why multiway bluffs need stronger blockers and better
stories, not more enthusiasm.

The ratio of bluffs to value bets is the same arithmetic from the other side. If your betting
range has too few value combos, the opponent can call every bluff; if it has too many, the
opponent can fold every marginal hand. The derivation is in
[Expectation and the decision tree](../math/expectation-and-decision-trees.md).

> **Fundamentals lens —** Bluff less than you think. Pick spots where the opponent's range is
> weak and they can fold.
>
> **Intermediate lens —** Use blockers to choose bluff candidates. Not all air is equal.
>
> **Advanced lens —** Think about the ratio of bluffs to value bets. A range that is never
> bluffing is easy to exploit.
>
> **Pro lens —** Bluffing is a frequency decision, not a hand decision. Choose the candidates
> that make your range credible and your opponent indifferent.

## Drill this

- [River bluff with the ace of spades](../drills/holdem-drills.md)
