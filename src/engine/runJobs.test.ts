import { describe, expect, it } from 'vitest';
import { parseCards } from './cards';
import { CancelledError, EquityError, type PlayerSpec } from './equity';
import { parseRange } from './notation';
import { emptyRange } from './range';
import {
  runEquityJob,
  runEvJob,
  runOutsJob,
  runSidePotEquityJob,
  runVariantEquityJob,
  runVariantEvJob,
} from './runJobs';
import type { SidePotPlayerSpec } from './equity/sidePotEquity';
import { DEFAULT_PROFILES } from './belief/policy';

const fixed = (label: string, text: string): PlayerSpec => {
  const [a, b] = parseCards(text);
  return { label, weights: emptyRange(), fixedHand: [a, b] };
};

describe('runEquityJob', () => {
  it('emits progress and a final result', async () => {
    const progress: number[] = [];
    const result = await runEquityJob(
      {
        players: [fixed('AA', 'As Ad'), fixed('KK', 'Ks Kd')],
        board: [],
        trials: 2000,
        seed: 1,
      },
      { onProgress: (p) => progress.push(p.done) },
    );
    expect(result.trials).toBe(2000);
    expect(progress.length).toBeGreaterThan(0);
    expect(result.players[0].equity).toBeGreaterThan(0.75);
  });

  it('takes the exact path when eligible', async () => {
    const result = await runEquityJob({
      players: [fixed('Hero', 'Ks Kd'), fixed('Villain', 'Qs Qd')],
      board: parseCards('2c 3d 4h 5s 9c'),
      trials: 1000,
      seed: 1,
    });
    expect(result.method).toBe('exact');
    expect(result.trials).toBe(1);
  });

  it('honours cancellation before the first slice', async () => {
    await expect(
      runEquityJob(
        {
          players: [fixed('AA', 'As Ad'), fixed('KK', 'Ks Kd')],
          board: [],
          trials: 100_000,
          seed: 1,
        },
        { isCancelled: () => true },
      ),
    ).rejects.toBeInstanceOf(CancelledError);
  });

  it('surfaces validation errors', async () => {
    await expect(
      runEquityJob({
        players: [fixed('AA', 'As Ad')],
        board: [],
        trials: 100,
        seed: 1,
      }),
    ).rejects.toBeInstanceOf(EquityError);
  });
});

const sideFixed = (id: number, label: string, text: string): SidePotPlayerSpec => {
  const [a, b] = parseCards(text);
  return { id, label, fixedHand: [a, b] };
};

describe('runSidePotEquityJob', () => {
  it('emits progress and a final result', async () => {
    const progress: number[] = [];
    const result = await runSidePotEquityJob(
      {
        players: [sideFixed(0, 'AA', 'As Ad'), sideFixed(1, 'KK', 'Ks Kd')],
        board: [],
        potLayers: [{ amount: 200, eligiblePlayerIds: [0, 1] }],
        trials: 2000,
        seed: 1,
      },
      { onProgress: (p) => progress.push(p.done) },
    );
    expect(result.trials).toBe(2000);
    expect(progress.length).toBeGreaterThan(0);
    expect(result.players[0].equity).toBeGreaterThan(0.75);
  });

  it('honours cancellation', async () => {
    await expect(
      runSidePotEquityJob(
        {
          players: [sideFixed(0, 'AA', 'As Ad'), sideFixed(1, 'KK', 'Ks Kd')],
          board: [],
          potLayers: [{ amount: 200, eligiblePlayerIds: [0, 1] }],
          trials: 100_000,
          seed: 1,
        },
        { isCancelled: () => true },
      ),
    ).rejects.toBeInstanceOf(CancelledError);
  });
});

describe('runEvJob', () => {
  const evConfig = () => {
    const [heroA, heroB] = parseCards('Ac Ah');
    const [villainA, villainB] = parseCards('Kc Kh');
    return {
      heroId: 0,
      players: [
        {
          id: 0,
          label: 'Hero',
          profileId: 'balanced',
          fixedHand: [heroA, heroB] as [number, number],
          stack: 1000,
          totalCommitted: 50,
          committedStreet: 0,
          allIn: false,
          folded: false,
        },
        {
          id: 1,
          label: 'Villain',
          profileId: 'balanced',
          fixedHand: [villainA, villainB] as [number, number],
          stack: 1000,
          totalCommitted: 50,
          committedStreet: 0,
          allIn: false,
          folded: false,
        },
      ],
      board: parseCards('As Kd 7c 2h 3s'),
      deadCards: [],
      currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
      currentBet: 0,
      profiles: DEFAULT_PROFILES,
      candidates: [{ kind: 'check' as const }],
      trials: 1000,
      seed: 1,
    };
  };

  it('emits progress and a result', async () => {
    const progress: number[] = [];
    const result = await runEvJob(evConfig(), {
      onProgress: (p) => progress.push(p.done),
    });
    expect(result.trials).toBe(1000);
    expect(result.candidates).toHaveLength(1);
    expect(progress.length).toBeGreaterThan(0);
  });

  it('honours cancellation', async () => {
    await expect(runEvJob(evConfig(), { isCancelled: () => true })).rejects.toBeInstanceOf(
      CancelledError,
    );
  });
});

describe('runOutsJob', () => {
  it('returns a sampled outs report', async () => {
    const hero = parseCards('Ah Kh') as [number, number];
    const report = await runOutsJob({
      hero,
      board: parseCards('Qh Jh 7c'),
      villains: [
        { label: 'Villain', weights: parseRange('22+,A2s+,K9s+,QTs+,JTs,T9s,98s').weights },
      ],
      seed: 5,
      maxEvaluations: 60_000,
    });
    expect(report.baseline).toBeGreaterThan(0);
    expect(report.baseline).toBeLessThan(1);
    expect(report.outs.length).toBeGreaterThan(0);
  });
});

describe('variant job runners', () => {
  it('runs sliced Omaha hi-lo equity with progress', async () => {
    const progress: number[] = [];
    const result = await runVariantEquityJob(
      {
        variant: 'omaha-hilo',
        players: [
          { id: 0, label: 'Low', fixedHand: parseCards('As 6d Qd Jd') },
          { id: 1, label: 'High', fixedHand: parseCards('Ad 7h Ks Kd') },
        ],
        board: parseCards('2c 3d 4h 5s Kc'),
        potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
        trials: 40,
        seed: 2,
      },
      { onProgress: (p) => progress.push(p.done) },
    );
    expect(result.variant).toBe('omaha-hilo');
    expect(result.trials).toBe(40);
    expect(progress.length).toBeGreaterThan(0);
    expect(result.players[0].equity).toBeCloseTo(0.5, 10);
  });

  it('runs sliced post-draw equity', async () => {
    const result = await runVariantEquityJob({
      variant: 'five-card-draw',
      players: [
        { id: 0, label: 'You', fixedHand: parseCards('As Ad 2c 3d 4h') },
        { id: 1, label: 'Villain', fixedHand: parseCards('Ks Qh Js 9d 8c') },
      ],
      board: [],
      potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
      trials: 30,
      seed: 3,
    });
    expect(result.variant).toBe('five-card-draw');
    expect(result.players[0].equity).toBeCloseTo(1, 10);
  });

  it('runs sliced variant EV and honours cancellation', async () => {
    const report = await runVariantEvJob({
      variant: 'omaha-hilo',
      heroId: 0,
      players: [
        {
          id: 0,
          label: 'Hero',
          profileId: 'balanced',
          fixedHand: parseCards('As 5d 6c 7c'),
          stack: 1000,
          totalCommitted: 50,
          committedStreet: 0,
          allIn: false,
          folded: false,
        },
        {
          id: 1,
          label: 'Villain',
          profileId: 'balanced',
          fixedHand: parseCards('Kd Qh Js Td'),
          stack: 1000,
          totalCommitted: 50,
          committedStreet: 0,
          allIn: false,
          folded: false,
        },
      ],
      board: parseCards('2c 3d 4h 8s Kc'),
      currentBet: 0,
      profiles: DEFAULT_PROFILES,
      candidates: [
        { id: 'check', label: 'Check', kind: 'check', amount: 0 },
        { id: 'bet', label: 'Bet 50', kind: 'bet', amount: 50 },
      ],
      trials: 20,
      seed: 4,
    });
    expect(report.candidates).toHaveLength(2);
    expect(report.candidates[1].ev).toBeGreaterThan(100);

    await expect(
      runVariantEquityJob(
        {
          variant: 'omaha-hilo',
          players: [
            { id: 0, label: 'A', fixedHand: parseCards('As 5d 6c 7c') },
            { id: 1, label: 'B', fixedHand: parseCards('Kd Qh Js Td') },
          ],
          board: parseCards('2c 3d 4h 8s Kc'),
          potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
          trials: 100_000,
          seed: 1,
        },
        { isCancelled: () => true },
      ),
    ).rejects.toBeInstanceOf(CancelledError);
  });
});
