import { describe, expect, it } from 'vitest';
import { parseCard, parseCards } from './cards';
import {
  EquityError,
  runEquity,
  type EquityConfig,
  type EquityErrorCode,
  type PlayerSpec,
} from './equity';
import { parseRange } from './notation';
import { emptyRange, fullRange } from './range';

const fixed = (label: string, text: string): PlayerSpec => {
  const [a, b] = parseCards(text);
  return { label, weights: emptyRange(), fixedHand: [a, b] };
};

const ranged = (label: string, notation: string): PlayerSpec => ({
  label,
  weights: parseRange(notation).weights,
});

const config = (over: Partial<EquityConfig> & Pick<EquityConfig, 'players'>): EquityConfig => ({
  board: [],
  trials: 20_000,
  seed: 12345,
  ...over,
});

function expectCode(fn: () => unknown, code: EquityErrorCode): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(EquityError);
    expect((error as EquityError).code).toBe(code);
    return;
  }
  throw new Error(`Expected EquityError ${code}`);
}

describe('published heads-up matchups', () => {
  it('AA vs KK is about 82/18', () => {
    const result = runEquity(
      config({ players: [fixed('AA', 'As Ad'), fixed('KK', 'Ks Kd')], trials: 100_000 }),
    );
    expect(result.method).toBe('monte-carlo');
    expect(result.players[0].equity).toBeGreaterThan(0.8);
    expect(result.players[0].equity).toBeLessThan(0.84);
  });

  it('AKs vs QQ is about 46/54', () => {
    const result = runEquity(
      config({ players: [fixed('AKs', 'As Ks'), fixed('QQ', 'Qh Qd')], trials: 100_000 }),
    );
    expect(result.players[0].equity).toBeGreaterThan(0.44);
    expect(result.players[0].equity).toBeLessThan(0.48);
  });

  it('AA vs 72o is about 88/12', () => {
    const result = runEquity(
      config({ players: [fixed('AA', 'As Ad'), fixed('72o', '7h 2c')], trials: 60_000 }),
    );
    expect(result.players[0].equity).toBeGreaterThan(0.86);
  });

  it('AKs vs AKo is a huge tie rate', () => {
    const result = runEquity(
      config({ players: [fixed('AKs', 'As Ks'), fixed('AKo', 'Ah Kd')], trials: 20_000 }),
    );
    expect(result.players[0].tie).toBeGreaterThan(0.9);
    expect(result.players[0].equity).toBeCloseTo(0.5, 1);
    expect(result.players[0].equity + result.players[1].equity).toBeCloseTo(1, 9);
  });
});

describe('multiway equities', () => {
  it('splits a board-locked royal flush evenly three ways', () => {
    const board = parseCards('As Ks Qs Js Ts');
    const result = runEquity(
      config({
        players: [fixed('P1', '2c 3d'), fixed('P2', '4h 5s'), fixed('P3', '6c 7d')],
        board,
        trials: 3000,
      }),
    );
    for (const player of result.players) expect(player.equity).toBeCloseTo(1 / 3, 10);
    const sum = result.players.reduce((acc, p) => acc + p.equity, 0);
    expect(sum).toBeCloseTo(1, 9);
  });

  it('gives ten players 10% each on a board royal flush', () => {
    const board = parseCards('As Ks Qs Js Ts');
    const hands = [
      '2c 3c',
      '4c 5c',
      '6c 7c',
      '8c 9c',
      '2d 3d',
      '4d 5d',
      '6d 7d',
      '8d 9d',
      '2h 3h',
      '4h 5h',
    ];
    const result = runEquity(
      config({
        players: hands.map((hand, i) => fixed(`P${i + 1}`, hand)),
        board,
        trials: 2000,
      }),
    );
    expect(result.players).toHaveLength(10);
    for (const player of result.players) expect(player.equity).toBeCloseTo(0.1, 10);
  });

  it('runs a ten-player preflop range simulation with no card conflicts', () => {
    const players = Array.from({ length: 10 }, (_, i) =>
      ranged(`Seat ${i + 1}`, i % 2 === 0 ? '22+,A2s+,K9s+,QTs+' : '22+,A8s+,KTs+,QJs'),
    );
    const result = runEquity(config({ players, trials: 3000, seed: 77 }));
    expect(result.players).toHaveLength(10);
    const sum = result.players.reduce((acc, p) => acc + p.equity, 0);
    expect(sum).toBeCloseTo(1, 6);
    for (const player of result.players) {
      expect(player.equity).toBeGreaterThanOrEqual(0);
      expect(player.equity).toBeLessThanOrEqual(1);
    }
  });

  it('keeps equities summing to one for four ranges', () => {
    const board = parseCards('Ah 7c 2s');
    const players = ['Seat 1', 'Seat 2', 'Seat 3', 'Seat 4'].map((label) => ({
      label,
      weights: fullRange(),
    }));
    const result = runEquity(config({ players, board, trials: 4000 }));
    const sum = result.players.reduce((acc, p) => acc + p.equity, 0);
    expect(sum).toBeCloseTo(1, 6);
  });
});

describe('card removal', () => {
  it('respects hero blockers against a villain AA range', () => {
    const result = runEquity(
      config({
        players: [fixed('Hero', 'As Ks'), ranged('Villain', 'AA')],
        trials: 8000,
        seed: 9,
      }),
    );
    expect(result.players[1].equity).toBeGreaterThan(0.72);
    expect(result.players[0].equity).toBeLessThan(0.28);
  });

  it('rejects fully blocked ranges with a seat-specific error', () => {
    expectCode(
      () =>
        runEquity(
          config({
            players: [fixed('Hero', 'Ks Kd'), ranged('Villain', 'AA')],
            board: parseCards('As Ad Ah Ac 2c'),
            trials: 1000,
          }),
        ),
      'RANGE_FULLY_BLOCKED',
    );
  });
});

describe('exact enumeration', () => {
  it('solves a river heads-up spot exactly', () => {
    const result = runEquity(
      config({
        players: [fixed('Hero', 'Ks Kd'), fixed('Villain', 'Qs Qd')],
        board: parseCards('2c 3d 4h 5s 9c'),
      }),
    );
    expect(result.method).toBe('exact');
    expect(result.trials).toBe(1);
    expect(result.players[0].equity).toBe(1);
    expect(result.players[1].equity).toBe(0);
  });

  it('splits a tied board exactly', () => {
    const result = runEquity(
      config({
        players: [fixed('Hero', '2c 3d'), fixed('Villain', '4h 5s')],
        board: parseCards('As Ks Qs Js Ts'),
      }),
    );
    expect(result.method).toBe('exact');
    expect(result.players[0].equity).toBe(0.5);
    expect(result.players[1].equity).toBe(0.5);
  });

  it('enumerates 44 rivers for a fixed hand vs six AA combos', () => {
    const result = runEquity(
      config({
        players: [fixed('Hero', 'Ks Kd'), ranged('Villain', 'AA')],
        board: parseCards('2c 3d 4h 5s'),
      }),
    );
    expect(result.method).toBe('exact');
    expect(result.trials).toBe(6 * 44);
  });

  it('enumerates a flop with a small range exactly', () => {
    const result = runEquity(
      config({
        players: [fixed('Hero', 'Ks Kd'), ranged('Villain', 'AA')],
        board: parseCards('2c 3d 4h'),
      }),
    );
    expect(result.method).toBe('exact');
    expect(result.trials).toBe(6 * ((45 * 44) / 2));
  });

  it('falls back to Monte Carlo for range-vs-range flops', () => {
    const result = runEquity(
      config({
        players: [
          { label: 'Hero', weights: fullRange() },
          { label: 'Villain', weights: fullRange() },
        ],
        board: parseCards('Ah 7c 2s'),
        trials: 3000,
      }),
    );
    expect(result.method).toBe('monte-carlo');
  });

  it('never uses exact enumeration with three or more players', () => {
    const result = runEquity(
      config({
        players: [fixed('A', '2c 3d'), fixed('B', '4h 5s'), fixed('C', '6c 7d')],
        board: parseCards('As Ks Qs Js Ts'),
        trials: 1000,
      }),
    );
    expect(result.method).toBe('monte-carlo');
  });
});

describe('reliability', () => {
  it('reports a finite confidence interval that shrinks with trials', () => {
    const players = [fixed('AA', 'As Ad'), fixed('KK', 'Ks Kd')];
    const small = runEquity(config({ players, trials: 2000, seed: 42 }));
    const large = runEquity(config({ players, trials: 20_000, seed: 42 }));
    expect(Number.isFinite(small.players[0].ci95)).toBe(true);
    expect(small.players[0].ci95).toBeGreaterThan(large.players[0].ci95);
  });

  it('is deterministic for a fixed seed', () => {
    const players = [fixed('AKs', 'As Ks'), fixed('QQ', 'Qh Qd')];
    const a = runEquity(config({ players, trials: 5000, seed: 2026 }));
    const b = runEquity(config({ players, trials: 5000, seed: 2026 }));
    expect(a.players.map((p) => p.equity)).toEqual(b.players.map((p) => p.equity));
  });
});

describe('validation', () => {
  const anyRange = { label: 'X', weights: emptyRange() };

  it('requires 2 to 10 players', () => {
    expectCode(() => runEquity(config({ players: [anyRange] })), 'INVALID_PLAYER_COUNT');
    expectCode(
      () => runEquity(config({ players: Array.from({ length: 11 }, () => anyRange) })),
      'INVALID_PLAYER_COUNT',
    );
  });

  it('requires a 0, 3, 4, or 5 card board', () => {
    expectCode(
      () =>
        runEquity(
          config({
            players: [anyRange, fixed('B', 'As Kd')],
            board: parseCards('2c 3d'),
          }),
        ),
      'INVALID_BOARD',
    );
  });

  it('rejects duplicate board cards', () => {
    expectCode(
      () =>
        runEquity(
          config({
            players: [fixed('A', 'As Kd'), fixed('B', 'Qs Jd')],
            board: [parseCard('2c'), parseCard('2c'), parseCard('3d')],
          }),
        ),
      'DUPLICATE_CARD',
    );
  });

  it('rejects overlapping fixed hands', () => {
    expectCode(
      () => runEquity(config({ players: [fixed('A', 'As Ad'), fixed('B', 'As Kd')], trials: 100 })),
      'DUPLICATE_CARD',
    );
  });

  it('validates range length and weight bounds', () => {
    expectCode(
      () =>
        runEquity(
          config({
            players: [{ label: 'A', weights: new Uint8Array(168) }, fixed('B', 'As Kd')],
          }),
        ),
      'INVALID_RANGE_LENGTH',
    );
    const bad = fullRange();
    bad[0] = 101;
    expectCode(
      () => runEquity(config({ players: [{ label: 'A', weights: bad }, fixed('B', 'As Kd')] })),
      'INVALID_WEIGHT',
    );
  });
});
