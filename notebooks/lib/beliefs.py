"""Bayesian range updates, the app's trust blend, and composition."""

from __future__ import annotations

from dataclasses import dataclass

from .features import BUCKET, BUCKET_KEYS, Profile, bet_likelihood


def trust_multiplier(likelihood: float, trust: float) -> float:
    return (1.0 - trust) + trust * likelihood


def trust_update(weights: list[float], likelihoods: list[float], trust: float) -> list[float]:
    if len(weights) != len(likelihoods):
        raise ValueError("weights and likelihoods must have the same length")
    return [
        weight * trust_multiplier(likelihood, trust)
        for weight, likelihood in zip(weights, likelihoods)
    ]


def normalize(weights: list[float]) -> list[float]:
    total = sum(weights)
    if total <= 0:
        return [0.0 for _ in weights]
    return [weight / total for weight in weights]


def standard_bayes(
    weights: list[float],
    likelihoods: list[float],
    *,
    normalize_output: bool = True,
) -> list[float]:
    """Textbook Bayes: prior x likelihood, optionally divided by the evidence."""
    if len(weights) != len(likelihoods):
        raise ValueError("weights and likelihoods must have the same length")
    posterior = [weight * likelihood for weight, likelihood in zip(weights, likelihoods)]
    return normalize(posterior) if normalize_output else posterior


def shares(weights: list[float]) -> list[float]:
    return normalize(weights)


@dataclass
class PosteriorStep:
    label: str
    trust: float
    likelihoods: list[float]
    weights: list[float]
    total_mass: float
    shares: list[float]


@dataclass
class ToyBayes:
    labels: list[str]
    buckets: list[int]
    prior: list[float]
    likelihoods: list[float]
    steps: list[PosteriorStep]


def toy_bayes(trusts: tuple[float, ...] = (0.0, 0.5, 0.8, 1.0)) -> ToyBayes:
    """The book's river toy: AA, KK, QQ, 98s on K-T-7-3-2.

    The opponent bets 120 into 240 (a small bet).  The tight profile's small
    size mix gives the likelihoods used in the Bayes chapter.
    """
    from .features import profile_by_id

    labels = ["AA", "KK", "QQ", "98s"]
    buckets = [BUCKET["VALUE"], BUCKET["VALUE"], BUCKET["MEDIUM"], BUCKET["AIR"]]
    prior = [6.0, 6.0, 6.0, 4.0]
    profile: Profile = profile_by_id("tight")
    likelihoods = [
        bet_likelihood(profile, buckets[0], "small"),
        bet_likelihood(profile, buckets[1], "small"),
        bet_likelihood(profile, buckets[2], "small"),
        bet_likelihood(profile, buckets[3], "small"),
    ]
    steps: list[PosteriorStep] = []
    for trust in trusts:
        weights = trust_update(prior, likelihoods, trust)
        total = sum(weights)
        steps.append(
            PosteriorStep(
                label=f"trust {trust:g}",
                trust=trust,
                likelihoods=likelihoods,
                weights=weights,
                total_mass=total,
                shares=normalize(weights),
            )
        )
    return ToyBayes(labels, buckets, prior, likelihoods, steps)


def composition(weights_by_bucket: dict[str, float]) -> dict[str, float]:
    total = sum(weights_by_bucket.values())
    if total <= 0:
        return {key: 0.0 for key in BUCKET_KEYS}
    return {key: value / total for key, value in weights_by_bucket.items()}


def sequential_bayes(
    labels: list[str],
    buckets: list[int],
    prior: list[float],
    actions: list[dict],
    trust: float = 0.8,
) -> list[PosteriorStep]:
    """Apply a sequence of bucket likelihoods to a prior.

    ``actions`` entries are ``{label, likelihoods}``; each step reweights the
    current (unnormalized) weights with the app's trust blend.
    """
    current = list(prior)
    out: list[PosteriorStep] = []
    for action in actions:
        likelihoods = action["likelihoods"]
        current = trust_update(current, likelihoods, trust)
        total = sum(current)
        out.append(
            PosteriorStep(
                label=action["label"],
                trust=trust,
                likelihoods=likelihoods,
                weights=current,
                total_mass=total,
                shares=normalize(current),
            )
        )
    return out


def bucket_flows(
    labels: list[str],
    buckets: list[int],
    weights: list[float],
    likelihoods: list[float],
    trust: float,
) -> list[dict]:
    """Flows for a bucket-level Sankey: prior mass -> posterior mass."""
    posterior = trust_update(weights, likelihoods, trust)
    return [
        {
            "source": label,
            "bucket": BUCKET_KEYS[bucket],
            "prior": weight,
            "likelihood": likelihood,
            "posterior": after,
        }
        for label, bucket, weight, likelihood, after in zip(
            labels, buckets, weights, likelihoods, posterior
        )
    ]
