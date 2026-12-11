# Formula sheet

One page, in the order the book derives it. Each group points to the chapter with the
derivation.

## Notation

`P` is the pot before the bet; `B` is the bet or call size; `F` is the probability every
opponent folds; `e` is showdown equity; `E_called` is equity conditional on being called;
`w(h)` is the prior weight of combination `h`; `L(h) = P(action | h)`; `t` is trust; `n` is the
number of trials.

## Counting

[Derived in Counting the sample space](../math/counting-the-sample-space.md).

```
C(n, k) = n! / (k! (n − k)!)
C(52, 2) = 1,326
169 = 13 + 78 + 78
1,326 = 13×6 + 78×4 + 78×12
C(52, 4) = 270,725
C(52, 5) = 2,598,960
C(47, 1) = 47
C(47, 2) = 1,081
C(47, 3) = 16,215
Omaha evaluations = C(4,2) × C(5,3) = 6 × 10 = 60
```

With hero `A♠ K♦` dead: `AA = C(3,2) = 3`, `KK = C(3,2) = 3`, `AKs = 4 − 2 = 2`.

## Probability and price

[Derived in Probability, price, and the odds of improving](../math/probability-and-price.md).

```
P(hit on the turn) = outs / 47
P(hit on the river) = outs / 46
P(hit by the river) = 1 − (miss turn)(miss river)
Nine outs: 9/47 = 19.15%; 9/46 = 19.57%; 1 − (38/47)(37/46) = 34.97%

Required equity for a call:
e* = B / (P + 2B) = call / (pot before call + call)

Bluff break-even fold frequency:
F* = B / (P + B)

Minimum defense frequency:
MDF = 1 − F* = P / (P + B)

Implied odds:
e* = B / (P + 2B + W)
```

## Expectation and trees

[Derived in Expectation and the decision tree](../math/expectation-and-decision-trees.md).

```
EV = Σ_i p_i u_i
EV(call) = e(P + 2B) − B
C = E_called(P + 2B) − B
EV(bet) = F × P + (1 − F) × C
F* = |C| / (P + |C|)   when C < 0; otherwise F* = 0
Multiway all-fold probability: F = f_1 × f_2 × ... × f_k
```

## Bayes

[Derived in Bayes, likelihood, and the posterior range](../math/bayes-and-beliefs.md).

```
P(H | A) = P(A | H) P(H) / Σ_h P(A | h) P(h)

w'(h) = w(h) L(h)
p'(h) = w(h) L(h) / Z
Z = Σ_h w(h) L(h)

The analyzer's operator:
w'_t(h) = w(h) (1 − t + t L(h))
L_t(h) = (1 − t) + t L(h)
```

The app omits the division by `Z`. Normalized shares, composition, and sampling are
scale-invariant; the displayed effective combo mass is not.

## Ranges as distributions

[Derived in Ranges as distributions](../math/ranges-as-distributions.md).

```
M = Σ_h w(h)
effective combos = M / 100
share s(h) = w(h) / M
composition(bucket) = Σ_{h in bucket} w(h) / M

percentile(h) = 1 − rank(h) / (N − 1)

blockerScore(h) = (cardMass[a] + cardMass[b] − comboMass(h)) / M
air bet frequency = base × (0.5 + blockerScore)
draw bet frequency = base × (0.5 + drawQuality)
```

## Monte Carlo

[Derived in Monte Carlo, variance, and confidence](../math/monte-carlo-and-uncertainty.md).

```
μ̂ = (1/n) Σ X_i
Var(X) = p(1 − p)          (win/loss)
SE = sqrt(Var(X) / n)
CI = μ̂ ± 1.96 SE

Sample size for ±1pp at p = 0.5:
n = (1.96 / 0.01)² × 0.25 = 9,604
Sample size for ±0.5pp:
n = (1.96 / 0.005)² × 0.25 = 38,416

Pooled shard variance:
s_i = ci_i × sqrt(n_i) / 1.96
grand = Σ n_i m_i / Σ n_i
pooled = [Σ (n_i − 1) s_i² + n_i (m_i − grand)²] / (N − 1)
CI = 1.96 × sqrt(pooled / N)
```

## Settlement

[Derived in Side pots, split pots, and settlement](../math/side-pots-and-settlement.md).

```
Layer amount at level ℓ_j:
(ℓ_j − ℓ_{j−1}) × #{players with contribution ≥ ℓ_j}

Invariant:
Σ layer amounts + Σ uncalled returns = Σ contributions

Hi/lo: half to the best high (ties split), half to the best low (ties split).
Quartering: high winner 1/2; each of two low winners 1/4.
```

## The two identities

```
EV(action) = Σ_branches p(branch) × payoff(branch)
posterior(h) ∝ prior(h) × likelihood(h)
```

Everything else on this page is a special case.
