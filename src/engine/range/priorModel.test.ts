// @spec L-PRIOR
import { describe, expect, it } from 'vitest';
import { weightedComboCount } from '../range';
import { deriveHoldemPrior, deriveVariantPrior } from './priorModel';

const holdem = (
  position: Parameters<typeof deriveHoldemPrior>[0]['position'],
  action: 'open' | 'defend' | '3bet',
  stackBb = 50,
) => deriveHoldemPrior({ variant: 'holdem', position, action, vs: 'BTN', stackBb, players: 6 });

describe('L-PRIOR computed Hold’em priors', () => {
  it('calibrates the default opening ranges to their charts with mixed frequencies', () => {
    const btn = holdem('BTN', 'open');
    const bb = holdem('BB', 'defend');
    expect(btn.weights).toHaveLength(169);
    expect(weightedComboCount(btn.weights)).toBeGreaterThan(620);
    expect(weightedComboCount(btn.weights)).toBeLessThan(665);
    expect(btn.meta.mixed).toBeGreaterThan(5);
    expect(weightedComboCount(bb.weights)).toBeGreaterThan(530);
    expect(weightedComboCount(bb.weights)).toBeLessThan(570);
    expect(bb.meta.mixed).toBeGreaterThan(5);
  });

  it('widens from early to late position and keeps 3-bets tight', () => {
    const counts = (['UTG', 'MP', 'CO', 'BTN'] as const).map((position) =>
      weightedComboCount(holdem(position, 'open').weights),
    );
    for (let index = 1; index < counts.length; index++) {
      expect(counts[index]!).toBeGreaterThanOrEqual(counts[index - 1]!);
    }
    const threeBet = weightedComboCount(holdem('BTN', '3bet').weights);
    expect(threeBet).toBeLessThan(counts[counts.length - 1]!);
  });

  it('is deterministic and stack-aware', () => {
    const first = holdem('BTN', 'open');
    const second = holdem('BTN', 'open');
    expect([...first.weights]).toEqual([...second.weights]);
    expect(first.meta).toEqual(second.meta);
    const shallow = weightedComboCount(holdem('BTN', 'open', 40).weights);
    const deep = weightedComboCount(holdem('BTN', 'open', 200).weights);
    expect(deep).not.toBe(shallow);
  });

  it('derives a mixed variant range under the active-combo cap', () => {
    const omaha = deriveVariantPrior({
      variant: 'omaha-hilo',
      position: 'BTN',
      action: 'open',
      stackBb: 100,
      players: 6,
    });
    expect(omaha.range.entries.length).toBeGreaterThan(0);
    expect(omaha.meta.mixed).toBeGreaterThan(0);
    expect(omaha.meta.combos).toBeNull();

    const draw = deriveVariantPrior({
      variant: 'five-card-draw',
      position: 'BTN',
      action: 'open',
      stackBb: 100,
      players: 5,
    });
    expect(draw.meta.mixed).toBeGreaterThan(0);
    expect(draw.meta.combos).toBeNull();
  });
});
