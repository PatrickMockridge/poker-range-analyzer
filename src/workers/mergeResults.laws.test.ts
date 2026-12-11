// @spec P-MERGE P-SEED
import { describe, expect, it } from 'vitest';
import type { EquityResult } from '../engine/equity';
import type { SidePotEquityResult } from '../engine/equity/sidePotEquity';
import type { VariantEquityResult } from '../engine/equity/variantEquity';
import type { CandidateEvReport } from '../engine/ev/candidateEv';
import type { VariantEvReport } from '../engine/ev/variantCandidateEv';
import type { JobRequest } from './protocol';
import type { JobResult } from './workerClient';
import { deriveShardSeed, mergeJobResults, shardCountFor, shardTrials } from './mergeResults';

function numbers(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(numbers);
  if (value && typeof value === 'object') return Object.values(value).flatMap(numbers);
  return [];
}

function expectClose(actual: unknown, expected: unknown): void {
  const a = numbers(actual);
  const b = numbers(expected);
  expect(a).toHaveLength(b.length);
  for (let index = 0; index < a.length; index++) {
    expect(a[index]).toBeCloseTo(b[index]!, 9);
  }
}

function permutation<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  return items.flatMap((item, index) =>
    permutation([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [
      item,
      ...rest,
    ]),
  );
}

function equity(trials: number, hero: number, warning = ''): EquityResult {
  return {
    method: 'monte-carlo',
    trials,
    elapsedMs: 0,
    seed: 5,
    players: [
      { label: 'a', equity: hero, win: hero, tie: 0, ci95: 0.01 },
      { label: 'b', equity: 1 - hero, win: 1 - hero, tie: 0, ci95: 0.01 },
    ],
    warnings: warning ? [warning] : [],
  };
}

function sidePot(trials: number, hero: number): SidePotEquityResult {
  return {
    method: 'monte-carlo',
    trials,
    totalPot: 100,
    seed: 5,
    elapsedMs: 0,
    players: [
      {
        id: 0,
        label: 'a',
        equity: hero,
        chipsEv: hero * 100,
        win: hero,
        tie: 0,
        ci95: 0.01,
        byLayer: [hero, hero],
      },
      {
        id: 1,
        label: 'b',
        equity: 1 - hero,
        chipsEv: (1 - hero) * 100,
        win: 1 - hero,
        tie: 0,
        ci95: 0.01,
        byLayer: [1 - hero, 1 - hero],
      },
    ],
    warnings: [],
  };
}

function variantEquity(trials: number, hero: number): VariantEquityResult {
  return {
    variant: 'omaha-hilo',
    players: [
      {
        id: 0,
        label: 'a',
        equity: hero,
        chipsEv: hero * 60,
        win: hero,
        tie: 0,
        ci95: 0.01,
        highEquity: hero,
        lowEquity: hero / 2,
        scoop: hero / 3,
        quartered: 0.1,
        byLayer: [hero],
      },
      {
        id: 1,
        label: 'b',
        equity: 1 - hero,
        chipsEv: (1 - hero) * 60,
        win: 1 - hero,
        tie: 0,
        ci95: 0.01,
        highEquity: 1 - hero,
        lowEquity: (1 - hero) / 2,
        scoop: (1 - hero) / 3,
        quartered: 0.2,
        byLayer: [1 - hero],
      },
    ],
    totalPot: 60,
    trials,
    seed: 5,
    hiLo: true,
    notes: ['note'],
  };
}

function candidateEv(trials: number, ev: number): CandidateEvReport {
  return {
    totalPot: 50,
    trials,
    seed: 5,
    elapsedMs: 0,
    candidates: [
      {
        candidate: { kind: 'bet', amount: 10 },
        ev,
        ci95: 0.5,
        foldEquity: 0.4,
        foldEv: 20,
        calledEv: ev,
        callProbability: 0.6,
        requiredEquity: 0.3,
        showdownShare: 0.5,
        breakdown: [
          { outcome: 'all-fold', probability: 0.4, averagePayoff: 50 },
          { outcome: 'called', probability: 0.6, averagePayoff: ev },
        ],
        assumptions: ['a'],
      },
    ],
    warnings: ['w'],
  };
}

function variantEv(trials: number, ev: number): VariantEvReport {
  return {
    variant: 'five-card-draw',
    heroId: 0,
    candidates: [
      {
        id: 'bet',
        label: 'Bet',
        kind: 'bet',
        ev,
        ci95: 0.5,
        foldEquity: 0.4,
        foldEv: 20,
        calledEv: ev,
        callProbability: 0.6,
        requiredEquity: 0.3,
        heroHighShare: 0.5,
        heroLowShare: 0.25,
      },
    ],
    trials,
    seed: 5,
    hiLo: false,
    notes: ['n'],
  };
}

const CASES: Array<{
  type: JobRequest['type'];
  shards: JobResult[];
  seed: number;
}> = [
  {
    type: 'equity',
    shards: [equity(100, 0.6, 'dup'), equity(200, 0.5, 'dup'), equity(300, 0.4)],
    seed: 5,
  },
  {
    type: 'sidepot-equity',
    shards: [sidePot(100, 0.6), sidePot(200, 0.5), sidePot(300, 0.4)],
    seed: 5,
  },
  {
    type: 'variant-equity',
    shards: [variantEquity(100, 0.6), variantEquity(200, 0.5), variantEquity(300, 0.4)],
    seed: 5,
  },
  { type: 'ev', shards: [candidateEv(100, 6), candidateEv(200, 5), candidateEv(300, 4)], seed: 5 },
  {
    type: 'variant-ev',
    shards: [variantEv(100, 6), variantEv(200, 5), variantEv(300, 4)],
    seed: 5,
  },
];

describe('shard planning laws', () => {
  it('P-SEED partitions trials exactly', () => {
    for (let total = 0; total <= 1000; total += 7) {
      for (let count = 1; count <= 32; count++) {
        const parts = Array.from({ length: count }, (_, index) => shardTrials(total, index, count));
        expect(parts.reduce((sum, value) => sum + value, 0)).toBe(total);
        expect(Math.max(...parts) - Math.min(...parts)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('P-SEED derives deterministic, distinct seeds and preserves shard zero', () => {
    for (let index = 0; index < 10; index++) {
      expect(deriveShardSeed(12345, index)).toBe(deriveShardSeed(12345, index));
    }
    expect(deriveShardSeed(12345, 0)).toBe(12345);
    const seeds = Array.from({ length: 10 }, (_, index) => deriveShardSeed(12345, index));
    expect(new Set(seeds).size).toBe(seeds.length);
  });

  it('P-SEED picks shard counts by job kind', () => {
    expect(shardCountFor('outs', 100000)).toBe(1);
    expect(shardCountFor('equity', 10000)).toBe(10);
    expect(shardCountFor('sidepot-equity', 10000)).toBe(10);
    expect(shardCountFor('ev', 10000)).toBe(20);
    expect(shardCountFor('variant-equity', 10000)).toBe(32);
    expect(shardCountFor('variant-ev', 10000)).toBe(32);
    expect(shardCountFor('equity', 10)).toBe(1);
  });
});

describe('merge algebra laws', () => {
  for (const testCase of CASES) {
    it(`P-MERGE is order independent for ${testCase.type}`, () => {
      const baseline = mergeJobResults(testCase.type, testCase.shards, testCase.seed, 0);
      for (const order of permutation(testCase.shards)) {
        const merged = mergeJobResults(testCase.type, order, testCase.seed, 0);
        expectClose(merged, baseline);
        expect((merged as { trials?: number }).trials).toBe(
          testCase.shards.reduce(
            (sum, shard) => sum + ((shard as { trials?: number }).trials ?? 0),
            0,
          ),
        );
      }
    });

    it(`P-MERGE is associative for ${testCase.type}`, () => {
      const [a, b, c] = testCase.shards;
      const left = mergeJobResults(
        testCase.type,
        [mergeJobResults(testCase.type, [a!, b!], testCase.seed, 0), c!],
        testCase.seed,
        0,
      );
      const right = mergeJobResults(
        testCase.type,
        [a!, mergeJobResults(testCase.type, [b!, c!], testCase.seed, 0)],
        testCase.seed,
        0,
      );
      expectClose(left, right);
    });

    it(`P-MERGE preserves a single shard for ${testCase.type}`, () => {
      const only = testCase.shards[0]!;
      const merged = mergeJobResults(testCase.type, [only], testCase.seed, 0);
      expectClose(merged, only);
    });
  }

  it('P-MERGE dedupes warnings and sums trials', () => {
    const merged = mergeJobResults('equity', CASES[0]!.shards, 5, 0) as EquityResult;
    expect(merged.trials).toBe(600);
    expect(merged.warnings).toEqual(['dup']);
  });
});
