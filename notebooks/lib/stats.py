"""Small statistics helpers used by the teaching notebooks."""

from __future__ import annotations

import math
import random


def mean(values: list[float]) -> float:
    return sum(values) / len(values) if values else 0.0


def sd(values: list[float]) -> float:
    if len(values) < 2:
        return 0.0
    m = mean(values)
    return math.sqrt(sum((value - m) ** 2 for value in values) / len(values))


def se(values: list[float]) -> float:
    return sd(values) / math.sqrt(len(values)) if values else 0.0


def ci95(values: list[float]) -> float:
    return 1.96 * se(values)


def paired_difference(a: list[float], b: list[float]) -> list[float]:
    if len(a) != len(b):
        raise ValueError("paired samples must have the same length")
    return [x - y for x, y in zip(a, b)]


def paired_ci95(a: list[float], b: list[float]) -> tuple[float, float, float]:
    diff = paired_difference(a, b)
    return mean(diff), ci95(diff), sd(diff)


def normal_cdf(value: float) -> float:
    return 0.5 * (1.0 + math.erf(value / math.sqrt(2.0)))


def p_value(mean_difference: float, standard_error: float) -> float:
    if standard_error <= 0:
        return 0.0 if mean_difference != 0 else 1.0
    return math.erfc(abs(mean_difference) / standard_error / math.sqrt(2.0))


def bootstrap_mean_ci(
    values: list[float],
    samples: int = 10_000,
    seed: int = 20261217,
    level: float = 0.95,
) -> tuple[float, float, float]:
    if not values:
        return 0.0, 0.0, 0.0
    rng = random.Random(seed)
    n = len(values)
    means = []
    for _ in range(samples):
        means.append(sum(values[rng.randrange(n)] for _ in range(n)) / n)
    means.sort()
    alpha = (1.0 - level) / 2.0
    low = means[int(alpha * (len(means) - 1))]
    high = means[int((1.0 - alpha) * (len(means) - 1))]
    return mean(values), low, high


def required_n(effect: float, outcome_sd: float, alpha: float = 0.05, power: float = 0.8) -> int:
    if effect <= 0 or outcome_sd <= 0:
        return 0
    z_alpha = 1.959963984540054 if alpha == 0.05 else _z_for(1.0 - alpha / 2.0)
    z_power = 0.8416212335729143 if power == 0.8 else _z_for(power)
    return math.ceil(((z_alpha + z_power) * outcome_sd / effect) ** 2)


def power_for_n(effect: float, outcome_sd: float, n: int, alpha: float = 0.05) -> float:
    if effect <= 0 or outcome_sd <= 0 or n <= 0:
        return 0.0
    z_alpha = 1.959963984540054 if alpha == 0.05 else _z_for(1.0 - alpha / 2.0)
    z = effect / (outcome_sd / math.sqrt(n))
    return normal_cdf(z - z_alpha)


def _z_for(probability: float) -> float:
    # Acklam's inverse normal approximation, enough for teaching curves.
    if not 0.0 < probability < 1.0:
        raise ValueError("probability must be in (0, 1)")
    a = (-3.969683028665376e01, 2.209460984245205e02, -2.759285104469687e02,
         1.383577518672690e02, -3.066479806614716e01, 2.506628277459239e00)
    b = (-5.447609879822406e01, 1.615858368580409e02, -1.556989798598866e02,
         6.680131188771972e01, -1.328068155288572e01)
    c = (-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e00,
         -2.549732539343734e00, 4.374664141464968e00, 2.938163982698783e00)
    d = (7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e00,
         3.754408661907416e00)
    plow, phigh = 0.02425, 1.0 - 0.02425
    if probability < plow:
        q = math.sqrt(-2.0 * math.log(probability))
        return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / (
            (((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1.0
        )
    if probability > phigh:
        q = math.sqrt(-2.0 * math.log(1.0 - probability))
        return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / (
            (((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1.0
        )
    q = probability - 0.5
    r = q * q
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (
        ((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1.0
    )


def win_rate_ci(bb_per_100: float, sd_bb_per_100: float, hands: int) -> tuple[float, float]:
    if hands <= 0:
        return bb_per_100, bb_per_100
    half = 1.96 * sd_bb_per_100 / math.sqrt(hands / 100.0)
    return bb_per_100 - half, bb_per_100 + half


def sample_paths(
    values: list[float],
    paths: int = 500,
    hands: int = 1000,
    seed: int = 20261217,
) -> list[list[float]]:
    """Bootstrap bankroll paths from per-hand payoff samples."""
    if not values:
        return []
    rng = random.Random(seed)
    n = len(values)
    out = []
    for _ in range(paths):
        total = 0.0
        path = [0.0]
        for _ in range(hands):
            total += values[rng.randrange(n)]
            path.append(total)
        out.append(path)
    return out
