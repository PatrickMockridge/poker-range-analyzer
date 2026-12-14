import type { EquityResult } from '../engine/equity';
import type { SidePotEquityResult } from '../engine/equity/sidePotEquity';
import type { VariantEquityResult } from '../engine/equity/variantEquity';
import type { CandidateEv, CandidateEvReport, OutcomeBreakdown } from '../engine/ev/candidateEv';
import type { VariantCandidateResult, VariantEvReport } from '../engine/ev/variantCandidateEv';
import type { JobRequest } from './protocol';
import type { JobResult } from './workerClient';

/**
 * Choose the number of shards for a job from its kind and trial budget.
 *
 * Design: a pure size lookup capped at the pool maximum; shard seeds are deterministic and the
 * per-shard trial counts partition the total exactly.
 *
 * @spec P-MERGE, P-SEED
 */
export function shardCountFor(type: JobRequest['type'], trials: number): number {
  if (type === 'outs' || type === 'coverage') return 1;
  const perShard =
    type === 'equity' || type === 'sidepot-equity'
      ? 1000
      : type === 'ev'
        ? 500
        : type === 'variant-equity'
          ? 250
          : 200;
  return Math.max(1, Math.min(32, Math.floor(trials / perShard)));
}

/**
 * Derive a deterministic seed for shard `index` from the job's base seed.
 *
 * Design: shard zero reuses the base stream and later shards hash the index, so splitting never
 * aliases streams and shard trials partition the total exactly.
 *
 * @spec P-MERGE, P-SEED
 */
export function deriveShardSeed(baseSeed: number, index: number): number {
  if (index === 0) return baseSeed >>> 0;
  let z = (baseSeed ^ Math.imul(index, 0x9e3779b9)) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x21f0aaad);
  z = Math.imul(z ^ (z >>> 15), 0x735a2d97);
  return (z ^ (z >>> 15)) >>> 0;
}

/**
 * Split a total trial count across shards, distributing the remainder to the first shards.
 *
 * Design: every shard gets its floor share and the first `total % count` add one, so the parts sum
 * exactly to the requested total regardless of shard count.
 *
 * @spec P-MERGE, P-SEED
 */
export function shardTrials(total: number, index: number, count: number): number {
  return Math.floor(total / count) + (index < total % count ? 1 : 0);
}

function weightedMean(values: number[], weights: number[]): number {
  let sum = 0;
  let totalWeight = 0;
  for (let index = 0; index < values.length; index++) {
    const weight = weights[index];
    if (weight <= 0) continue;
    sum += values[index] * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? sum / totalWeight : 0;
}

/**
 * Pooled 95% interval across shard means. Each shard reports ci95 for its own
 * mean; recover the sample variance, combine within- and between-shard
 * variance, then scale by the pooled sample size.
 *
 * @spec P-MERGE, P-SEED
 */
export function pooledCi95(means: number[], cis: number[], ns: number[]): number {
  const total = ns.reduce((sum, n) => sum + n, 0);
  if (total <= 1) return 0;
  const grand = weightedMean(means, ns);
  let pooled = 0;
  for (let index = 0; index < means.length; index++) {
    const n = ns[index];
    if (n <= 0) continue;
    const std = (cis[index] * Math.sqrt(n)) / 1.96;
    pooled += (n - 1) * std * std + n * (means[index] - grand) * (means[index] - grand);
  }
  pooled /= total - 1;
  return 1.96 * Math.sqrt(pooled / total);
}

function dedupe(values: string[]): string[] {
  return [...new Set(values)];
}

function mergeEquity(results: EquityResult[], seed: number, elapsedMs: number): EquityResult {
  const ns = results.map((result) => result.trials);
  const first = results[0];
  const players = first.players.map((player, index) => {
    const means = results.map((result) => result.players[index]);
    return {
      label: player.label,
      equity: weightedMean(
        means.map((entry) => entry.equity),
        ns,
      ),
      win: weightedMean(
        means.map((entry) => entry.win),
        ns,
      ),
      tie: weightedMean(
        means.map((entry) => entry.tie),
        ns,
      ),
      ci95: pooledCi95(
        means.map((entry) => entry.equity),
        means.map((entry) => entry.ci95),
        ns,
      ),
    };
  });
  const sum = players.reduce((acc, player) => acc + player.equity, 0);
  const warnings = dedupe(results.flatMap((result) => result.warnings));
  if (results.some((result) => result.trials > 0) && Math.abs(sum - 1) > 1e-6) {
    warnings.push(`Equities sum to ${sum.toFixed(9)} instead of 1`);
  }
  return {
    method: 'monte-carlo',
    trials: ns.reduce((sum, n) => sum + n, 0),
    elapsedMs,
    seed,
    players,
    warnings,
  };
}

function mergeSidePot(
  results: SidePotEquityResult[],
  seed: number,
  elapsedMs: number,
): SidePotEquityResult {
  const ns = results.map((result) => result.trials);
  const first = results[0];
  const players = first.players.map((player, index) => {
    const entries = results.map((result) => result.players[index]);
    const byLayer = player.byLayer.map((_, layer) =>
      weightedMean(
        entries.map((entry) => entry.byLayer[layer] ?? 0),
        ns,
      ),
    );
    return {
      id: player.id,
      label: player.label,
      equity: weightedMean(
        entries.map((entry) => entry.equity),
        ns,
      ),
      chipsEv: weightedMean(
        entries.map((entry) => entry.chipsEv),
        ns,
      ),
      win: weightedMean(
        entries.map((entry) => entry.win),
        ns,
      ),
      tie: weightedMean(
        entries.map((entry) => entry.tie),
        ns,
      ),
      ci95: pooledCi95(
        entries.map((entry) => entry.equity),
        entries.map((entry) => entry.ci95),
        ns,
      ),
      byLayer,
    };
  });
  const sum = players.reduce((acc, player) => acc + player.equity, 0);
  const warnings = dedupe(results.flatMap((result) => result.warnings));
  if (results.some((result) => result.trials > 0) && Math.abs(sum - 1) > 1e-6) {
    warnings.push(`Equities sum to ${sum.toFixed(9)} instead of 1`);
  }
  return {
    method: 'monte-carlo',
    trials: ns.reduce((sum, n) => sum + n, 0),
    totalPot: first.totalPot,
    seed,
    elapsedMs,
    players,
    warnings,
  };
}

function mergeVariantEquity(results: VariantEquityResult[], seed: number): VariantEquityResult {
  const ns = results.map((result) => result.trials);
  const first = results[0];
  const players = first.players.map((player, index) => {
    const entries = results.map((result) => result.players[index]);
    const byLayer = player.byLayer.map((_, layer) =>
      weightedMean(
        entries.map((entry) => entry.byLayer[layer] ?? 0),
        ns,
      ),
    );
    return {
      id: player.id,
      label: player.label,
      equity: weightedMean(
        entries.map((entry) => entry.equity),
        ns,
      ),
      chipsEv: weightedMean(
        entries.map((entry) => entry.chipsEv),
        ns,
      ),
      win: weightedMean(
        entries.map((entry) => entry.win),
        ns,
      ),
      tie: weightedMean(
        entries.map((entry) => entry.tie),
        ns,
      ),
      ci95: pooledCi95(
        entries.map((entry) => entry.equity),
        entries.map((entry) => entry.ci95),
        ns,
      ),
      highEquity: weightedMean(
        entries.map((entry) => entry.highEquity),
        ns,
      ),
      lowEquity: weightedMean(
        entries.map((entry) => entry.lowEquity),
        ns,
      ),
      scoop: weightedMean(
        entries.map((entry) => entry.scoop),
        ns,
      ),
      quartered: weightedMean(
        entries.map((entry) => entry.quartered),
        ns,
      ),
      byLayer,
    };
  });
  return {
    variant: first.variant,
    players,
    totalPot: first.totalPot,
    trials: ns.reduce((sum, n) => sum + n, 0),
    seed,
    hiLo: first.hiLo,
    notes: dedupe(results.flatMap((result) => result.notes)),
  };
}

function mergeCandidateEv(
  results: CandidateEvReport[],
  seed: number,
  elapsedMs: number,
): CandidateEvReport {
  const ns = results.map((result) => result.trials);
  const first = results[0];
  const candidates: CandidateEv[] = first.candidates.map((candidate, index) => {
    const entries = results.map((result) => result.candidates[index]);
    const callWeights = entries.map((entry, shard) => entry.callProbability * ns[shard]);
    const ev = weightedMean(
      entries.map((entry) => entry.ev),
      ns,
    );
    const calledEv =
      callWeights.reduce((sum, weight) => sum + weight, 0) > 0
        ? weightedMean(
            entries.map((entry) => entry.calledEv),
            callWeights,
          )
        : weightedMean(
            entries.map((entry) => entry.calledEv),
            ns,
          );
    const foldEquity = weightedMean(
      entries.map((entry) => entry.foldEquity),
      ns,
    );
    const callProbability = weightedMean(
      entries.map((entry) => entry.callProbability),
      ns,
    );
    const showdownValues = entries
      .map((entry) => entry.showdownShare)
      .filter((value): value is number => value !== undefined);
    const showdownShare =
      showdownValues.length > 0
        ? weightedMean(
            entries.map((entry) => entry.showdownShare ?? 0),
            callWeights,
          )
        : undefined;
    const aggressive = candidate.candidate.kind === 'bet' || candidate.candidate.kind === 'raise';
    const breakdown: OutcomeBreakdown[] = aggressive
      ? [
          {
            outcome: 'all-fold',
            probability: 1 - callProbability,
            averagePayoff: first.totalPot,
          },
          { outcome: 'called', probability: callProbability, averagePayoff: calledEv },
        ]
      : [];
    return {
      candidate: candidate.candidate,
      ev,
      ci95: pooledCi95(
        entries.map((entry) => entry.ev),
        entries.map((entry) => entry.ci95),
        ns,
      ),
      foldEquity,
      foldEv: foldEquity * first.totalPot,
      calledEv,
      callProbability,
      requiredEquity: entries.find((entry) => entry.requiredEquity !== undefined)?.requiredEquity,
      showdownShare,
      breakdown,
      assumptions: candidate.assumptions,
    };
  });
  return {
    totalPot: first.totalPot,
    trials: ns.reduce((sum, n) => sum + n, 0),
    seed,
    elapsedMs,
    candidates,
    warnings: dedupe(results.flatMap((result) => result.warnings)),
  };
}

function mergeVariantEv(results: VariantEvReport[], seed: number): VariantEvReport {
  const ns = results.map((result) => result.trials);
  const first = results[0];
  const candidates: VariantCandidateResult[] = first.candidates.map((candidate, index) => {
    const entries = results.map((result) => result.candidates[index]);
    const foldWeights = entries.map((entry, shard) => entry.foldEquity * ns[shard]);
    const callWeights = entries.map((entry, shard) => entry.callProbability * ns[shard]);
    return {
      id: candidate.id,
      label: candidate.label,
      kind: candidate.kind,
      ev: weightedMean(
        entries.map((entry) => entry.ev),
        ns,
      ),
      ci95: pooledCi95(
        entries.map((entry) => entry.ev),
        entries.map((entry) => entry.ci95),
        ns,
      ),
      foldEquity: weightedMean(
        entries.map((entry) => entry.foldEquity),
        ns,
      ),
      foldEv: weightedMean(
        entries.map((entry) => entry.foldEv),
        foldWeights,
      ),
      calledEv: weightedMean(
        entries.map((entry) => entry.calledEv),
        callWeights,
      ),
      callProbability: weightedMean(
        entries.map((entry) => entry.callProbability),
        ns,
      ),
      requiredEquity: entries.find((entry) => entry.requiredEquity !== undefined)?.requiredEquity,
      heroHighShare: weightedMean(
        entries.map((entry) => entry.heroHighShare),
        ns,
      ),
      heroLowShare: weightedMean(
        entries.map((entry) => entry.heroLowShare),
        ns,
      ),
    };
  });
  return {
    variant: first.variant,
    heroId: first.heroId,
    candidates,
    trials: ns.reduce((sum, n) => sum + n, 0),
    seed,
    hiLo: first.hiLo,
    notes: dedupe(results.flatMap((result) => result.notes)),
  };
}

/**
 * Merge shard results into one job result with trial-weighted, order-independent statistics.
 *
 * Design: every aggregate weights by shard trials and deduplicates warnings, so shard completion
 * order cannot change the output; the job seed is preserved for provenance.
 *
 * @spec P-MERGE, P-SEED
 */
export function mergeJobResults(
  type: JobRequest['type'],
  results: JobResult[],
  seed: number,
  elapsedMs: number,
): JobResult {
  switch (type) {
    case 'equity':
      return mergeEquity(results as EquityResult[], seed, elapsedMs);
    case 'sidepot-equity':
      return mergeSidePot(results as SidePotEquityResult[], seed, elapsedMs);
    case 'variant-equity':
      return mergeVariantEquity(results as VariantEquityResult[], seed);
    case 'ev':
      return mergeCandidateEv(results as CandidateEvReport[], seed, elapsedMs);
    case 'variant-ev':
      return mergeVariantEv(results as VariantEvReport[], seed);
    default:
      return results[0];
  }
}
