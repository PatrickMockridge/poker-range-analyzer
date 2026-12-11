import { describe, expect, it } from 'vitest';
import { COMBO_CARDS, COMBO_COUNT, parseCard } from './cards';
import { classWeightsToComboWeights } from './belief/comboRange';
import { parseRange } from './notation';
import { Rng } from './rng';
import { buildBeliefSampler, sampleBeliefCombo, UsedCards } from './sampling';

const beliefOf = (notation: string): Float32Array =>
  classWeightsToComboWeights(parseRange(notation).weights);

describe('belief sampler', () => {
  it('contains the nonzero combos of the belief', () => {
    expect(buildBeliefSampler(beliefOf('AA')).comboIds.length).toBe(6);
    expect(buildBeliefSampler(beliefOf('AKs')).comboIds.length).toBe(4);
    expect(buildBeliefSampler(beliefOf('AKs,AKo')).comboIds.length).toBe(16);
  });

  it('is deterministic for a fixed seed', () => {
    const sampler = buildBeliefSampler(beliefOf('22+,A2s+'));
    const a = new Rng(11);
    const b = new Rng(11);
    const usedA = new UsedCards();
    const usedB = new UsedCards();
    for (let i = 0; i < 40; i++) {
      expect(sampleBeliefCombo(a, sampler, usedA)).toBe(sampleBeliefCombo(b, sampler, usedB));
    }
  });

  it('never samples blocked combos and returns -1 when fully blocked', () => {
    const rng = new Rng(7);
    const sampler = buildBeliefSampler(beliefOf('AA'));
    const used = new UsedCards();
    used.add(parseCard('As'));
    for (let i = 0; i < 300; i++) {
      const combo = sampleBeliefCombo(rng, sampler, used);
      expect(combo).toBeGreaterThanOrEqual(0);
      const [a, b] = COMBO_CARDS[combo];
      expect(a).not.toBe(parseCard('As'));
      expect(b).not.toBe(parseCard('As'));
    }

    const blocked = new UsedCards();
    for (const card of ['As', 'Ah', 'Ad', 'Ac']) blocked.add(parseCard(card));
    expect(sampleBeliefCombo(rng, sampler, blocked)).toBe(-1);
  });

  it('uses the filtered fallback when rejection is forced off', () => {
    const rng = new Rng(9);
    const sampler = buildBeliefSampler(beliefOf('AA'));
    const used = new UsedCards();
    used.add(parseCard('As'));
    used.add(parseCard('Ah'));
    const combo = sampleBeliefCombo(rng, sampler, used, 0);
    const [a, b] = COMBO_CARDS[combo];
    expect(new Set([a, b])).toEqual(new Set([parseCard('Ad'), parseCard('Ac')]));
  });

  it('samples in proportion to float weights', () => {
    const rng = new Rng(2025);
    const sampler = buildBeliefSampler(beliefOf('AA:100,KK:50'));
    const used = new UsedCards();
    let aces = 0;
    const n = 5000;
    for (let i = 0; i < n; i++) {
      const combo = sampleBeliefCombo(rng, sampler, used);
      const [a, b] = COMBO_CARDS[combo];
      if (a >> 2 === 12 && b >> 2 === 12) aces++;
    }
    const rate = aces / n;
    expect(rate).toBeGreaterThan(0.63);
    expect(rate).toBeLessThan(0.7);
  });

  it('has the expected total mass', () => {
    const sampler = buildBeliefSampler(beliefOf('AA'));
    expect(sampler.totalWeight).toBeCloseTo(600, 6);
    expect(sampler.comboIds.length).toBeGreaterThan(0);
    expect(COMBO_COUNT).toBe(1326);
  });
});
