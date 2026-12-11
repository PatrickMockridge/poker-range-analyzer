import { describe, expect, it } from 'vitest';
import {
  BINOMIAL,
  comboCountFor,
  comboCardsOf,
  comboRank,
  comboUnrank,
  cardMasks,
} from './combinadics';

describe('combinadics', () => {
  it('uses the expected combo counts', () => {
    expect(comboCountFor(2)).toBe(1326);
    expect(comboCountFor(3)).toBe(22100);
    expect(comboCountFor(4)).toBe(270725);
    expect(comboCountFor(5)).toBe(2598960);
    expect(BINOMIAL[52][5]).toBe(2598960);
  });

  it('ranks boundary two-card combos', () => {
    expect(comboRank([0, 1])).toBe(0);
    expect(comboRank([1, 0])).toBe(0);
    expect(comboRank([50, 51])).toBe(1325);
  });

  it('round-trips sampled four-card combos', () => {
    for (let id = 0; id < comboCountFor(4); id += 997) {
      const cards = comboCardsOf(id, 4);
      expect(comboRank(cards)).toBe(id);
    }
    const last = comboCountFor(4) - 1;
    expect(comboRank(comboCardsOf(last, 4))).toBe(last);
  });

  it('round-trips sampled five-card combos', () => {
    for (let id = 0; id < comboCountFor(5); id += 7919) {
      const cards = comboCardsOf(id, 5);
      expect(comboRank(cards)).toBe(id);
    }
    const last = comboCountFor(5) - 1;
    expect(comboRank(comboCardsOf(last, 5))).toBe(last);
  });

  it('unranks into the supplied buffer in ascending order', () => {
    const out = new Int32Array(5);
    comboUnrank(123456, 5, out);
    expect([...out]).toEqual([...out].sort((a, b) => a - b));
    expect(comboRank([...out])).toBe(123456);
  });

  it('builds two-word card masks', () => {
    expect(cardMasks([0, 31])).toEqual({ lo: (1 | (1 << 31)) >>> 0, hi: 0 });
    expect(cardMasks([32, 51])).toEqual({ lo: 0, hi: (1 | (1 << 19)) >>> 0 });
  });
});
