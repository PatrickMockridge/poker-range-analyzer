# Glossary

Terms are grouped by theme. The definitions are written for this book; some have a broader
meaning in poker literature.

## Hand and board terms

**Air** — A hand with little or no showdown value. Often a missed draw or unpaired low cards.

**Backdoor draw** — A draw that needs two future cards, e.g. a runner-runner flush.

**Blocker** — A card in your hand that reduces the combinations of a hand in an opponent's
range. The analyzer's **blocker score** is a range-wide overlap heuristic, not a probability
given your exact hand.

**Board** — The community cards. Hold'em and Omaha have five; 5-card draw has none.

**Broadway** — The A-K-Q-J-T straight.

**Bucket** — The analyzer's four policy groups: value, medium, draw/semi-bluff, air/bluff.

**Capped range** — A range that is unlikely to contain the strongest hands because they would
have bet earlier.

**Combo draw** — A draw that combines two draws, such as a flush draw plus a straight draw.

**Composition** — The mix of buckets in a range: value, medium, draw, air.

**Counterfeit** — A board card that makes a low hand worse by pairing the board or repeating a
rank. Common in Omaha Hi-Lo.

**Draw** — A hand that is not made yet but can improve with future cards. Also the replacement
stage in 5-card draw.

**Draw count** — The public number of cards a 5-card draw player replaces (0–5).

**Dry board** — A board with few draws and disconnected ranks.

**Equity** — A player's share of the pot if the hand goes to showdown with no further betting.

**Flop** — The first three community cards.

**Gutshot** — A straight draw that needs one specific rank in the middle of the straight.

**Hand range** — See **range**.

**Kicker** — A card that does not make the main part of the hand but decides ties.

**Made hand** — A hand that already has a poker category (pair, straight, flush, etc.).

**MDF** — Minimum defense frequency. The frequency of continuing that prevents an opponent from
profitably bluffing with any two cards. `MDF = pot / (pot + bet)`.

**Merged range** — A range that contains a broad spread of hand strengths, including medium
hands.

**Monster** — A very strong hand, usually the nuts or close to it.

**Nuts** — The best possible hand on the current board.

**Nut advantage** — A range with more mass in the top tail of the strength distribution than the
opponent's range. It is a claim about a high threshold, not about the average.

**Offsuit** — Two cards of different suits.

**Open** — The first raise before the flop (or predraw).

**Out** — A card that improves your hand to a likely winner.

**Overpair** — A pocket pair higher than every board card.

**Pat hand** — A 5-card draw hand that stands pat.

**Polarized range** — A range with many strong hands and many bluffs, and few medium hands.

**Pot odds** — The ratio of the call amount to the pot after the call. As a percentage, it is
the required equity `call / (pot before call + call)`.

**Preflop** — The betting round before the flop.

**Range** — The weighted set of hands a player can hold.

**Range advantage** — A range whose strength distribution is shifted toward stronger hands at
every relevant threshold (first-order stochastic dominance of the CDF). It is stronger than
"more equity on average."

**River** — The fifth and final community card.

**Scoop** — Winning both the high and low halves of an Omaha Hi-Lo pot.

**Semi-bluff** — A bet with a hand that is not currently best but has meaningful equity.

**Set** — Three of a kind made with a pocket pair (e.g., 77 on a 7-high board).

**Suited** — Two cards of the same suit.

**Texture** — The shape of the board: dry/wet, paired/unpaired, connected/disconnected.

**Thin value** — A bet that expects to be called by a small number of worse hands.

**Three-bet** — A re-raise before the flop.

**Trips** — Three of a kind made with one hole card and two board cards (or three board cards).

**Turn** — The fourth community card.

**Two-way hand** — An Omaha Hi-Lo hand that can win both the high and the low.

**Uncapped range** — A range that can still contain the strongest hands.

**Wet board** — A board with many draws and made hands.

**Wheel** — The A-2-3-4-5 straight, and the best Omaha Hi-Lo low.

## Analyzer terms

**Carry** — A range source that passes the prior through unchanged.

**Chart** — A range source that replaces the range with a positional preset.

**Conditioning** — The process of turning a prior range into a posterior range using an action,
a profile, and trust.

**Confidence interval (95%)** — The range of values consistent with the sampling noise in a
Monte Carlo estimate.

**EV** — Expected value: the average chips a decision wins or loses.

**Fixed-limit** — A betting structure with fixed bet sizes and a raise cap.

**Fold equity** — The part of a bet's value that comes from opponents folding.

**Fold equity (probability)** — For Hold'em, the model's expected all-fold probability (the
average product of the responders' bucket fold probabilities). For variants, the sampled
all-fold frequency. Only bets and raises have this branch.

**Hi/lo** — A split-pot game with a high half and a low half. In this book, Omaha Hi-Lo.

**Likelihood** — `P(action | hand)`: the model's estimate of how likely a hand is to take the
observed action. It is not the probability that the hand is dealt.

**Monte Carlo** — A simulation that samples possible outcomes and averages them.

**No-limit** — A betting structure where a player may bet up to their stack.

**Posterior** — The range after an action has been applied.

**Pot-limit** — A betting structure where the maximum raise is bounded by the pot.

**Precision** — The analyzer's trial-count setting: Fast, Standard, or Precise.

**Prior** — The range before an action is applied.

**Profile** — A set of per-bucket betting, folding, calling, and raising frequencies.

**Sparse belief** — A weighted set of active combinations, used for Omaha and 5-card draw.

**Trust** — The slider that controls how much the profile's likelihoods move the prior.

**WASM** — WebAssembly. The analyzer's numeric engine is compiled to WASM, with a TypeScript
oracle/fallback.

## Mathematics terms

**Bayes' theorem** — `P(H|A) = P(A|H)P(H) / Σ_h P(A|h)P(h)`. The rule for turning a prior and a
likelihood into a posterior.

**Bernoulli** — A random variable with two outcomes, such as win or lose. Its variance is
`p(1−p)`.

**Binomial** — The distribution of the number of successes in `n` independent Bernoulli trials.

**Combination** — A selection without replacement where order does not matter. `C(52,2)=1,326`.

**Conditional probability** — `P(A|H)`, the probability of `A` given `H`.

**Decision tree** — A tree of decision nodes, chance nodes, and terminal payoffs. The analyzer's
EV tree is one street deep.

**Exact enumeration** — Counting every outcome instead of sampling. The standalone heads-up
equity path can do this; the Equity tab always samples.

**Expectation** — `Σ p_i u_i`, the probability-weighted average payoff.

**Game tree** — The full decision tree including all players, future streets, raises, and
information sets. The analyzer is not a game-tree solver.

**Indifference** — The condition where two actions have equal EV. It produces the thresholds
such as `e*=B/(P+2B)` and `F*=B/(P+B)`.

**Normalization** — Dividing a set of weights by their total so they sum to one. The app omits
this step; shares, composition, and sampling are scale-invariant.

**Percentile (CDF)** — The share of valid combinations at or below a strength score. The app uses
`1 − rank/(N−1)` for the hand's percentile.

**Pooled CI** — The confidence interval after merging shards, including within- and
between-shard variance.

**Required equity** — The break-even equity for a call: `call/(pot before call + call)`.

**Sample space** — The set of all possible outcomes. In Hold'em, 1,326 two-card combinations
before the board.

**Shard** — One slice of a Monte Carlo job. The app runs 1,000 equity trials or 500 EV trials
per shard, capped at 32 shards.

**Standard error** — `sqrt(Var(X)/n)`, the standard deviation of a sample mean.

**Temperature** — A power-law softening of a likelihood, `L^β`. The app's trust is a linear
blend, not a temperature.

**Variance** — The expected squared deviation from the mean. For a Bernoulli variable,
`p(1−p)`.
