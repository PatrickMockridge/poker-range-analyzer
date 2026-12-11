import { describe, expect, it } from 'vitest';
import { classWeightsToComboWeights } from '../belief/comboRange';
import { parseCards } from '../cards';
import { parseRange } from '../notation';
import {
  runSidePotEquity,
  SidePotEquityError,
  type SidePotEquityConfig,
  type SidePotErrorCode,
  type SidePotLayerSpec,
  type SidePotPlayerSpec,
} from './sidePotEquity';

const fixed = (id: number, label: string, text: string): SidePotPlayerSpec => {
  const [a, b] = parseCards(text);
  return { id, label, fixedHand: [a, b] };
};

const belief = (id: number, label: string, notation: string): SidePotPlayerSpec => ({
  id,
  label,
  belief: classWeightsToComboWeights(parseRange(notation).weights),
});

const layer = (amount: number, ids: number[]): SidePotLayerSpec => ({
  amount,
  eligiblePlayerIds: ids,
});

const config = (
  over: Partial<SidePotEquityConfig> & Pick<SidePotEquityConfig, 'players' | 'potLayers'>,
): SidePotEquityConfig => ({
  board: [],
  trials: 20_000,
  seed: 1,
  ...over,
});

function expectCode(fn: () => unknown, code: SidePotErrorCode): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(SidePotEquityError);
    expect((error as SidePotEquityError).code).toBe(code);
    return;
  }
  throw new Error(`Expected SidePotEquityError ${code}`);
}

describe('side-pot equity', () => {
  it('matches AA vs KK heads-up', () => {
    const result = runSidePotEquity(
      config({
        players: [fixed(0, 'AA', 'Ac Ad'), fixed(1, 'KK', 'Kc Kd')],
        potLayers: [layer(200, [0, 1])],
        trials: 50_000,
      }),
    );
    expect(result.players[0].equity).toBeGreaterThan(0.8);
    expect(result.players[0].equity).toBeLessThan(0.84);
    expect(result.players.reduce((sum, p) => sum + p.equity, 0)).toBeCloseTo(1, 6);
    expect(result.players.reduce((sum, p) => sum + p.chipsEv, 0)).toBeCloseTo(200, 4);
  });

  it('works from per-combo beliefs', () => {
    const result = runSidePotEquity(
      config({
        players: [belief(0, 'AA', 'AA'), belief(1, 'KK', 'KK')],
        potLayers: [layer(200, [0, 1])],
        trials: 30_000,
      }),
    );
    expect(result.players[0].equity).toBeGreaterThan(0.8);
    expect(result.players.reduce((sum, p) => sum + p.equity, 0)).toBeCloseTo(1, 6);
  });

  it('awards main and side pots to the correct eligible seats', () => {
    const board = parseCards('As Ks Qs Js Ts');
    const result = runSidePotEquity(
      config({
        players: [fixed(0, 'P0', '2c 3d'), fixed(1, 'P1', '4h 5s'), fixed(2, 'P2', '6c 7d')],
        board,
        potLayers: [layer(150, [0, 1, 2]), layer(100, [0, 2])],
        trials: 1000,
      }),
    );
    expect(result.totalPot).toBe(250);
    expect(result.players[0].equity).toBeCloseTo(0.4, 9);
    expect(result.players[1].equity).toBeCloseTo(0.2, 9);
    expect(result.players[2].equity).toBeCloseTo(0.4, 9);
    expect(result.players[0].chipsEv).toBeCloseTo(100, 9);
    expect(result.players[1].chipsEv).toBeCloseTo(50, 9);
    expect(result.players[2].chipsEv).toBeCloseTo(100, 9);
    expect(result.players[0].byLayer[0]).toBeCloseTo(50, 9);
    expect(result.players[0].byLayer[1]).toBeCloseTo(50, 9);
  });

  it('splits a four-way tied board equally', () => {
    const board = parseCards('As Ks Qs Js Ts');
    const result = runSidePotEquity(
      config({
        players: [
          fixed(0, 'P0', '2c 3d'),
          fixed(1, 'P1', '4h 5d'),
          fixed(2, 'P2', '6c 7d'),
          fixed(3, 'P3', '8c 9d'),
        ],
        board,
        potLayers: [layer(100, [0, 1, 2, 3])],
        trials: 1000,
      }),
    );
    for (const player of result.players) expect(player.equity).toBeCloseTo(0.25, 9);
  });

  it('includes folded dead money already present in the layer amounts', () => {
    const board = parseCards('As Ks Qs Js Ts');
    const result = runSidePotEquity(
      config({
        players: [fixed(0, 'P0', '2c 3d'), fixed(1, 'P1', '4h 5d')],
        board,
        potLayers: [layer(100, [0, 1])],
        trials: 1000,
      }),
    );
    expect(result.players[0].chipsEv).toBeCloseTo(50, 9);
    expect(result.players[1].chipsEv).toBeCloseTo(50, 9);
  });

  it('is deterministic for a fixed seed and narrows with more trials', () => {
    const players = [belief(0, 'AA', 'AA'), belief(1, 'KK', 'KK')];
    const a = runSidePotEquity(
      config({ players, potLayers: [layer(200, [0, 1])], trials: 3000, seed: 99 }),
    );
    const b = runSidePotEquity(
      config({ players, potLayers: [layer(200, [0, 1])], trials: 3000, seed: 99 }),
    );
    expect(a.players.map((p) => p.equity)).toEqual(b.players.map((p) => p.equity));

    const small = runSidePotEquity(
      config({ players, potLayers: [layer(200, [0, 1])], trials: 2000, seed: 3 }),
    );
    const large = runSidePotEquity(
      config({ players, potLayers: [layer(200, [0, 1])], trials: 20_000, seed: 3 }),
    );
    expect(small.players[0].ci95).toBeGreaterThan(large.players[0].ci95);
  });
});

describe('side-pot validation', () => {
  it('requires 2 to 10 players', () => {
    expectCode(
      () =>
        runSidePotEquity(
          config({ players: [fixed(0, 'A', 'Ac Ad')], potLayers: [layer(100, [0])] }),
        ),
      'INVALID_PLAYER_COUNT',
    );
  });

  it('requires a valid board', () => {
    expectCode(
      () =>
        runSidePotEquity(
          config({
            players: [fixed(0, 'A', 'Ac Ad'), fixed(1, 'B', 'Kc Kd')],
            board: parseCards('2c'),
            potLayers: [layer(100, [0, 1])],
          }),
        ),
      'INVALID_BOARD',
    );
  });

  it('rejects duplicate cards and unknown eligible ids', () => {
    expectCode(
      () =>
        runSidePotEquity(
          config({
            players: [fixed(0, 'A', 'Ac Ad'), fixed(1, 'B', 'Ac Kd')],
            potLayers: [layer(100, [0, 1])],
          }),
        ),
      'DUPLICATE_CARD',
    );
    expectCode(
      () =>
        runSidePotEquity(
          config({
            players: [fixed(0, 'A', 'Ac Ad'), fixed(1, 'B', 'Kc Kd')],
            potLayers: [layer(100, [0, 99])],
          }),
        ),
      'INVALID_LAYER',
    );
  });

  it('rejects empty beliefs and fully blocked beliefs', () => {
    expectCode(
      () =>
        runSidePotEquity(
          config({
            players: [
              { id: 0, label: 'empty', belief: new Float32Array(1326) },
              fixed(1, 'B', 'Kc Kd'),
            ],
            potLayers: [layer(100, [0, 1])],
          }),
        ),
      'INVALID_BELIEF',
    );
    expectCode(
      () =>
        runSidePotEquity(
          config({
            players: [belief(0, 'AA', 'AA'), fixed(1, 'B', 'Kc Kd')],
            deadCards: parseCards('As Ah Ad Ac'),
            potLayers: [layer(100, [0, 1])],
          }),
        ),
      'NO_VALID_COMBOS',
    );
  });

  it('requires exactly one of belief or fixed hand per player', () => {
    const both: SidePotPlayerSpec = {
      id: 0,
      label: 'both',
      belief: classWeightsToComboWeights(parseRange('AA').weights),
      fixedHand: parseCards('Kc Kd') as [number, number],
    };
    expectCode(
      () =>
        runSidePotEquity(
          config({
            players: [both, fixed(1, 'B', 'Qc Qd')],
            potLayers: [layer(100, [0, 1])],
          }),
        ),
      'INVALID_PLAYER',
    );
  });
});
