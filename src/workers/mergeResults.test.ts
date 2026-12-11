import { describe, expect, it } from 'vitest';
import type { EquityResult } from '../engine/equity';
import type { CandidateEvReport } from '../engine/ev/candidateEv';
import type { VariantEvReport } from '../engine/ev/variantCandidateEv';
import {
  deriveShardSeed,
  mergeJobResults,
  pooledCi95,
  shardCountFor,
  shardTrials,
} from './mergeResults';

function equity(trials: number, values: number[]): EquityResult {
  return {
    method: 'monte-carlo',
    trials,
    elapsedMs: 0,
    seed: 1,
    players: values.map((equityValue, index) => ({
      label: `P${index}`,
      equity: equityValue,
      win: equityValue,
      tie: 0,
      ci95: 0.01,
    })),
    warnings: [],
  };
}

describe('sharding plan', () => {
  it('derives shard counts and trials from the job only', () => {
    expect(shardCountFor('equity', 500)).toBe(1);
    expect(shardCountFor('equity', 5_000)).toBe(5);
    expect(shardCountFor('variant-ev', 2_000)).toBe(10);
    expect(shardCountFor('outs', 10_000)).toBe(1);
  });

  it('splits trials without loss', () => {
    const count = 7;
    const trials = Array.from({ length: count }, (_, index) => shardTrials(1_000, index, count));
    expect(trials.reduce((sum, value) => sum + value, 0)).toBe(1_000);
    expect(shardTrials(10, 0, 7)).toBe(2);
  });

  it('derives stable shard seeds and preserves the base seed for shard 0', () => {
    expect(deriveShardSeed(42, 0)).toBe(42);
    expect(deriveShardSeed(42, 3)).toBe(deriveShardSeed(42, 3));
    expect(deriveShardSeed(42, 3)).not.toBe(deriveShardSeed(42, 4));
  });
});

describe('result merging', () => {
  it('weights equity shards by trials and pools the interval', () => {
    const merged = mergeJobResults(
      'equity',
      [equity(1_000, [0.6, 0.4]), equity(3_000, [0.5, 0.5])],
      7,
      12,
    ) as EquityResult;
    expect(merged.trials).toBe(4_000);
    expect(merged.seed).toBe(7);
    expect(merged.players[0].equity).toBeCloseTo(0.525, 12);
    expect(merged.players[1].equity).toBeCloseTo(0.475, 12);
    expect(merged.players[0].ci95).toBeGreaterThan(0);
  });

  it('pools conditional EV means with the right weights', () => {
    const report = (
      trials: number,
      calledEv: number,
      callProbability: number,
    ): CandidateEvReport => ({
      totalPot: 100,
      trials,
      seed: 1,
      elapsedMs: 0,
      candidates: [
        {
          candidate: { kind: 'bet', amount: 50 },
          ev: calledEv * callProbability,
          ci95: 0.1,
          foldEquity: 1 - callProbability,
          foldEv: (1 - callProbability) * 100,
          calledEv,
          callProbability,
          breakdown: [],
          assumptions: [],
        },
      ],
      warnings: [],
    });
    // Shard 1: 1000 trials, 50% called at 200. Shard 2: 3000 trials, 10%
    // called at 0. Called EV should weight 500 vs 300 calls, not 1:3 trials.
    const merged = mergeJobResults(
      'ev',
      [report(1_000, 200, 0.5), report(3_000, 0, 0.1)],
      3,
      5,
    ) as CandidateEvReport;
    const candidate = merged.candidates[0];
    expect(candidate.callProbability).toBeCloseTo(0.2, 12);
    expect(candidate.calledEv).toBeCloseTo((500 * 200) / 800, 12);
    expect(candidate.foldEquity).toBeCloseTo(0.8, 12);
  });

  it('weights variant fold EV by fold counts', () => {
    const report = (trials: number, folds: number, foldEv: number): VariantEvReport => ({
      variant: 'omaha-hilo',
      heroId: 0,
      candidates: [
        {
          id: 'bet',
          label: 'Bet 50',
          kind: 'bet',
          ev: 10,
          ci95: 1,
          foldEquity: folds / trials,
          foldEv,
          calledEv: 5,
          callProbability: 1 - folds / trials,
          heroHighShare: 5,
          heroLowShare: 5,
        },
      ],
      trials,
      seed: 1,
      hiLo: true,
      notes: [],
    });
    const merged = mergeJobResults(
      'variant-ev',
      [report(1_000, 500, 100), report(1_000, 100, 40)],
      9,
      1,
    ) as VariantEvReport;
    expect(merged.candidates[0].foldEv).toBeCloseTo((500 * 100 + 100 * 40) / 600, 12);
  });

  it('pooled interval handles degenerate samples', () => {
    expect(pooledCi95([0.5], [0.1], [0])).toBe(0);
    expect(pooledCi95([0.5, 0.5], [0, 0], [10, 10])).toBe(0);
  });
});
