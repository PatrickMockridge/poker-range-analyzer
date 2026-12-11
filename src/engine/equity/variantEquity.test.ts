import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { parseVariantRange } from '../variant/notation';
import { expandVariantRange } from '../variant/sparseRange';
import { runVariantEquity, type VariantEquityConfig } from './variantEquity';

const fixed = (text: string) => parseCards(text);

const config = (over: Partial<VariantEquityConfig>): VariantEquityConfig => ({
  variant: 'omaha-hilo',
  players: [],
  board: [],
  potLayers: [],
  trials: 20,
  seed: 12345,
  ...over,
});

describe('Omaha hi-lo equity', () => {
  it('splits a pot between a high winner and a low winner', () => {
    const result = runVariantEquity(
      config({
        board: fixed('2c 3d 4h 5s Kc'),
        players: [
          { id: 0, label: 'Low', fixedHand: fixed('As 6d Qd Jd') },
          { id: 1, label: 'High', fixedHand: fixed('Ad 7h Ks Kd') },
        ],
        potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
      }),
    );
    expect(result.players[0].equity).toBeCloseTo(0.5, 12);
    expect(result.players[1].equity).toBeCloseTo(0.5, 12);
    expect(result.players[0].lowEquity).toBeCloseTo(0.5, 12);
    expect(result.players[1].highEquity).toBeCloseTo(0.5, 12);
    expect(result.players[0].scoop).toBe(0);
  });

  it('scoops when one hand wins both halves', () => {
    const result = runVariantEquity(
      config({
        board: fixed('2c 3d 4h 8s Kc'),
        players: [
          { id: 0, label: 'Scoop', fixedHand: fixed('As 5d 6c 7c') },
          { id: 1, label: 'Air', fixedHand: fixed('Kd Qh Js Td') },
        ],
        potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
      }),
    );
    expect(result.players[0].equity).toBeCloseTo(1, 12);
    expect(result.players[0].scoop).toBeCloseTo(1, 12);
    expect(result.players[1].equity).toBeCloseTo(0, 12);
  });

  it('quarters a tied low against a high winner', () => {
    const result = runVariantEquity(
      config({
        board: fixed('2c 3d 4h 8s Kc'),
        players: [
          { id: 0, label: 'High+low', fixedHand: fixed('As 5d 6c 7c') },
          { id: 1, label: 'Low', fixedHand: fixed('Ac 5h 9d Td') },
          { id: 2, label: 'Trips', fixedHand: fixed('Kd Kh Qs Js') },
        ],
        potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1, 2] }],
      }),
    );
    expect(result.players[0].equity).toBeCloseTo(0.75, 12);
    expect(result.players[1].equity).toBeCloseTo(0.25, 12);
    expect(result.players[1].quartered).toBeCloseTo(1, 12);
    expect(result.players[2].equity).toBeCloseTo(0, 12);
  });

  it('samples sparse Omaha ranges and sums equities to one', () => {
    const aces = expandVariantRange(parseVariantRange('AA**', 'omaha-hilo', 4).range, 4);
    const kings = expandVariantRange(parseVariantRange('KK**', 'omaha-hilo', 4).range, 4);
    const result = runVariantEquity(
      config({
        board: fixed('Ah 7d 2c'),
        players: [
          { id: 0, label: 'Aces', belief: aces },
          { id: 1, label: 'Kings', belief: kings },
        ],
        potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
        trials: 300,
      }),
    );
    expect(result.players[0].equity + result.players[1].equity).toBeCloseTo(1, 10);
    for (const player of result.players) {
      expect(player.highEquity + player.lowEquity).toBeCloseTo(player.equity, 10);
    }
    expect(result.players[0].equity).toBeGreaterThan(result.players[1].equity);
  });

  it('validates boards, beliefs, and layers', () => {
    expect(() =>
      runVariantEquity(
        config({
          board: fixed('Ah 7d'),
          players: [
            { id: 0, label: 'A', fixedHand: fixed('As Ks Qs Js') },
            { id: 1, label: 'B', fixedHand: fixed('2s 3s 4s 5s') },
          ],
          potLayers: [{ amount: 10, eligiblePlayerIds: [0, 1] }],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantEquity(
        config({
          players: [
            { id: 0, label: 'A', fixedHand: fixed('As Ks Qs') },
            { id: 1, label: 'B', fixedHand: fixed('2s 3s 4s 5s') },
          ],
          potLayers: [{ amount: 10, eligiblePlayerIds: [0, 1] }],
        }),
      ),
    ).toThrow();
  });
});

describe('variant equity preflop', () => {
  it('runs Omaha hi-lo from an empty board', () => {
    const aces = expandVariantRange(parseVariantRange('AA**', 'omaha-hilo', 4).range, 4);
    const kings = expandVariantRange(parseVariantRange('KK**', 'omaha-hilo', 4).range, 4);
    const result = runVariantEquity(
      config({
        players: [
          { id: 0, label: 'Aces', belief: aces },
          { id: 1, label: 'Kings', belief: kings },
        ],
        potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
        trials: 200,
      }),
    );
    expect(result.players[0].equity + result.players[1].equity).toBeCloseTo(1, 10);
    expect(result.players[0].equity).toBeGreaterThan(result.players[1].equity);
  });
});
