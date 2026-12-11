import { describe, expect, it } from 'vitest';
import { COMBO_CARDS, COMBO_CLASS, parseCard } from './cards';
import { parseRange } from './notation';
import { fullRange } from './range';
import { Rng } from './rng';
import { buildSampler, sampleCombo, UsedCards } from './sampling';

const weights = (text: string) => parseRange(text).weights;

describe('combo sampler', () => {
  it('contains exactly the concrete combos of the range', () => {
    expect(buildSampler(weights('AA')).comboIds.length).toBe(6);
    expect(buildSampler(weights('AKs')).comboIds.length).toBe(4);
    expect(buildSampler(weights('AKo')).comboIds.length).toBe(12);
    expect(buildSampler(weights('AKs,AKo')).comboIds.length).toBe(16);
  });

  it('is deterministic for a given seed', () => {
    const sampler = buildSampler(fullRange());
    const a = new Rng(7);
    const b = new Rng(7);
    const usedA = new UsedCards();
    const usedB = new UsedCards();
    for (let i = 0; i < 50; i++) {
      expect(sampleCombo(a, sampler, usedA)).toBe(sampleCombo(b, sampler, usedB));
    }
  });

  it('never samples a combo that collides with dead cards', () => {
    const rng = new Rng(123);
    const sampler = buildSampler(weights('AA'));
    const used = new UsedCards();
    used.add(parseCard('As'));
    for (let i = 0; i < 500; i++) {
      const combo = sampleCombo(rng, sampler, used);
      expect(combo).toBeGreaterThanOrEqual(0);
      const [a, b] = COMBO_CARDS[combo];
      expect(a).not.toBe(parseCard('As'));
      expect(b).not.toBe(parseCard('As'));
    }
  });

  it('falls back to a filtered pick when rejection is forced to zero attempts', () => {
    const rng = new Rng(99);
    const sampler = buildSampler(weights('AA'));
    const used = new UsedCards();
    used.add(parseCard('As'));
    used.add(parseCard('Ah'));
    const combo = sampleCombo(rng, sampler, used, 0);
    expect(combo).toBeGreaterThanOrEqual(0);
    const [a, b] = COMBO_CARDS[combo];
    expect(new Set([a, b])).toEqual(new Set([parseCard('Ad'), parseCard('Ac')]));
  });

  it('returns -1 when every combo is blocked', () => {
    const rng = new Rng(5);
    const sampler = buildSampler(weights('AA'));
    const used = new UsedCards();
    for (const card of ['As', 'Ah', 'Ad', 'Ac']) used.add(parseCard(card));
    expect(sampleCombo(rng, sampler, used)).toBe(-1);
  });

  it('samples in proportion to combo weights', () => {
    const rng = new Rng(2024);
    const sampler = buildSampler(weights('AA:100,KK:50'));
    const used = new UsedCards();
    const aaClass = weights('AA').findIndex((w) => w === 100);
    let aces = 0;
    const n = 6000;
    for (let i = 0; i < n; i++) {
      const combo = sampleCombo(rng, sampler, used);
      if (COMBO_CLASS[combo] === aaClass) aces++;
    }
    const rate = aces / n;
    expect(rate).toBeGreaterThan(0.63);
    expect(rate).toBeLessThan(0.7);
  });

  it('deals 10 distinct hands sequentially from a full range', () => {
    const rng = new Rng(31415);
    const sampler = buildSampler(fullRange());
    const used = new UsedCards();
    const dealt = new Set<number>();
    for (let seat = 0; seat < 10; seat++) {
      const combo = sampleCombo(rng, sampler, used);
      expect(combo).toBeGreaterThanOrEqual(0);
      const [a, b] = COMBO_CARDS[combo];
      expect(used.has(a)).toBe(false);
      expect(used.has(b)).toBe(false);
      used.add(a);
      used.add(b);
      dealt.add(a);
      dealt.add(b);
    }
    expect(dealt.size).toBe(20);
  });
});
