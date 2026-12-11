import { describe, expect, it } from 'vitest';
import { buildPotLayers, totalContributions } from './pots';

describe('pot layers', () => {
  it('builds a single pot for equal contributions', () => {
    const pot = buildPotLayers([100, 100], [false, false]);
    expect(pot.layers).toEqual([{ amount: 200, eligibleSeatIds: [0, 1] }]);
    expect(pot.returns).toEqual([0, 0]);
    expect(pot.totalPot).toBe(200);
  });

  it('splits main and side pots by contribution level', () => {
    const pot = buildPotLayers([100, 50, 100], [false, false, false]);
    expect(pot.layers).toEqual([
      { amount: 150, eligibleSeatIds: [0, 1, 2] },
      { amount: 100, eligibleSeatIds: [0, 2] },
    ]);
    expect(pot.totalPot).toBe(250);
  });

  it('keeps folded chips as dead money without eligibility', () => {
    const pot = buildPotLayers([100, 100, 20], [false, false, true]);
    expect(pot.layers).toEqual([
      { amount: 60, eligibleSeatIds: [0, 1] },
      { amount: 160, eligibleSeatIds: [0, 1] },
    ]);
  });

  it('returns an uncalled excess instead of making it a pot', () => {
    const pot = buildPotLayers([100, 50], [false, false]);
    expect(pot.layers).toEqual([{ amount: 100, eligibleSeatIds: [0, 1] }]);
    expect(pot.returns).toEqual([50, 0]);
    expect(pot.totalPot).toBe(100);
  });

  it('lets a live player win a folded player’s dead money', () => {
    const pot = buildPotLayers([100, 50], [true, false]);
    expect(pot.layers).toEqual([{ amount: 100, eligibleSeatIds: [1] }]);
    expect(pot.returns).toEqual([50, 0]);
  });

  it('throws when arrays disagree in length', () => {
    expect(() => buildPotLayers([10, 10], [false])).toThrow();
  });

  it('conserves chips on random contribution vectors', () => {
    let seed = 0x1234;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let trial = 0; trial < 500; trial++) {
      const n = 2 + Math.floor(rand() * 9);
      const contributions = Array.from({ length: n }, () => 5 * Math.floor(rand() * 21));
      let folded = contributions.map(() => rand() < 0.35);
      if (folded.every(Boolean)) folded = folded.map(() => false);
      const pot = buildPotLayers(contributions, folded);
      const total = totalContributions(contributions);
      expect(pot.totalPot + pot.returns.reduce((a, b) => a + b, 0) + pot.dead).toBe(total);
      for (const layer of pot.layers) {
        expect(layer.amount).toBeGreaterThan(0);
        expect(layer.eligibleSeatIds.length).toBeGreaterThan(0);
      }
    }
  });
});
