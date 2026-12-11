import { describe, expect, it } from 'vitest';
import { COMBO_COUNT, classIdFromRanks, parseCard } from '../cards';
import { parseRange } from '../notation';
import { fullRange } from '../range';
import { UsedCards } from '../sampling';
import {
  blendPosterior,
  classAverageWeight,
  classShares,
  classWeightsToComboWeights,
  comboShares,
  effectiveCombos,
  filterDead,
  normalizeToMass,
  totalMass,
} from './comboRange';

const aaClass = classIdFromRanks(12, 12, false);

describe('class to combo beliefs', () => {
  it('converts a full range to 1326 fully-weighted combos', () => {
    const weights = classWeightsToComboWeights(fullRange());
    expect(totalMass(weights)).toBe(1326 * 100);
    expect(effectiveCombos(weights)).toBe(1326);
  });

  it('expands a class across its concrete combos', () => {
    const weights = classWeightsToComboWeights(parseRange('AA').weights);
    expect(effectiveCombos(weights)).toBe(6);
    const shares = comboShares(weights);
    let sum = 0;
    for (let i = 0; i < COMBO_COUNT; i++) {
      if (weights[i] > 0) expect(weights[i]).toBe(100);
      sum += shares[i];
    }
    expect(sum).toBeCloseTo(1, 6);
    expect(classShares(weights)[aaClass]).toBeCloseTo(1, 6);
    expect(classAverageWeight(weights)[aaClass]).toBeCloseTo(100, 6);
  });

  it('honours partial class weights', () => {
    const weights = classWeightsToComboWeights(parseRange('AA:50').weights);
    expect(effectiveCombos(weights)).toBe(3);
    expect(classAverageWeight(weights)[aaClass]).toBeCloseTo(50, 9);
  });

  it('removes combos containing dead cards', () => {
    const dead = new UsedCards();
    dead.add(parseCard('As'));
    const weights = classWeightsToComboWeights(parseRange('AA').weights, dead);
    expect(effectiveCombos(weights)).toBe(3);
    expect(weights.filter((w) => w > 0)).toHaveLength(3);

    const filtered = filterDead(classWeightsToComboWeights(fullRange()), dead);
    expect(effectiveCombos(filtered)).toBe(1275); // C(51,2)
  });

  it('rescales masses', () => {
    const weights = classWeightsToComboWeights(parseRange('AA').weights);
    const scaled = normalizeToMass(weights, 6);
    expect(totalMass(scaled)).toBeCloseTo(6, 9);
  });
});

describe('posterior blending', () => {
  const prior = new Float32Array(COMBO_COUNT);
  const likelihood = new Float32Array(COMBO_COUNT);
  prior[0] = prior[1] = prior[2] = 100;

  it('narrows the range by the likelihood and keeps weights in 0–100', () => {
    likelihood[0] = 1;
    likelihood[1] = 1;
    likelihood[2] = 0;
    const { weights, warning } = blendPosterior(prior, likelihood, 1);
    expect(warning).toBeNull();
    expect(totalMass(weights)).toBeCloseTo(200, 9);
    expect(weights[0]).toBeCloseTo(100, 9);
    expect(weights[1]).toBeCloseTo(100, 9);
    expect(weights[2]).toBeCloseTo(0, 9);
  });

  it('falls back to the prior at zero trust', () => {
    likelihood[0] = 0;
    likelihood[1] = 0;
    likelihood[2] = 1;
    const { weights } = blendPosterior(prior, likelihood, 0);
    for (let i = 0; i < 3; i++) expect(weights[i]).toBeCloseTo(100, 9);
  });

  it('keeps the prior and warns when the action has no likelihood', () => {
    const zero = new Float32Array(COMBO_COUNT);
    const { weights, warning } = blendPosterior(prior, zero, 1);
    expect(warning).toMatch(/near-zero/);
    expect(weights[0]).toBe(100);
  });
});
