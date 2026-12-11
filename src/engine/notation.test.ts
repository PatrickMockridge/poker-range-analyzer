import { describe, expect, it } from 'vitest';
import { classIdFromRanks, CLASS_COUNT } from './cards';
import { formatRange, parseRange } from './notation';
import { PRESETS } from './presets';
import { getClass, nonzeroClassCount, rangeEquals, type RangeWeights } from './range';

const suited = (hi: number, lo: number): number => classIdFromRanks(hi, lo, true);
const offsuit = (hi: number, lo: number): number => classIdFromRanks(hi, lo, false);
const pair = (rank: number): number => classIdFromRanks(rank, rank, false);

const weightsOf = (text: string): RangeWeights => {
  const { weights, errors } = parseRange(text);
  expect(errors, text).toEqual([]);
  return weights;
};

describe('parseRange expansion', () => {
  it('expands pair plus from the named pair to aces', () => {
    const w = weightsOf('99+');
    // Ranks are 0..12 for 2..A, so 99 is rank 7.
    for (const r of [7, 8, 9, 10, 11, 12]) expect(w[pair(r)]).toBe(100);
    expect(w[pair(6)]).toBe(0); // 88
    expect(nonzeroClassCount(w)).toBe(6);
  });

  it('expands suited ace plus across every lower kicker', () => {
    const w = weightsOf('A2s+');
    expect(nonzeroClassCount(w)).toBe(12);
    for (let lo = 0; lo < 12; lo++) expect(w[suited(12, lo)]).toBe(100);
    expect(w[offsuit(12, 0)]).toBe(0);
  });

  it('expands offsuit plus keeping the high card fixed', () => {
    const w = weightsOf('KTo+');
    expect(w[offsuit(11, 8)]).toBe(100); // KTo
    expect(w[offsuit(11, 9)]).toBe(100); // KJo
    expect(w[offsuit(11, 10)]).toBe(100); // KQo
    expect(w[offsuit(11, 7)]).toBe(0); // K9o not included
    expect(nonzeroClassCount(w)).toBe(3);
  });

  it('expands descending intervals', () => {
    const w = weightsOf('A5s-A2s');
    for (let lo = 0; lo <= 3; lo++) expect(w[suited(12, lo)]).toBe(100);
    expect(w[suited(12, 4)]).toBe(0);
    expect(nonzeroClassCount(w)).toBe(4);
  });

  it('expands pair intervals', () => {
    const w = weightsOf('55-22');
    for (let r = 0; r <= 3; r++) expect(w[pair(r)]).toBe(100);
    expect(w[pair(4)]).toBe(0);
  });

  it('applies a weight suffix to every expanded class', () => {
    const w = weightsOf('A5s-A2s:50,AKo:25');
    for (let lo = 0; lo <= 3; lo++) expect(w[suited(12, lo)]).toBe(50);
    expect(w[offsuit(12, 11)]).toBe(25);
  });

  it('lets later tokens overwrite earlier weights', () => {
    const w = weightsOf('AA:50,AA:75');
    expect(w[pair(12)]).toBe(75);
  });

  it('accepts lowercase ranks and suits', () => {
    const w = weightsOf('aks');
    expect(w[suited(12, 11)]).toBe(100);
  });
});

describe('parseRange modes', () => {
  it('replaces by default', () => {
    const base = weightsOf('99+');
    const { weights } = parseRange('AA:50', { mode: 'replace', base });
    expect(weights[pair(11)]).toBe(0);
    expect(weights[pair(12)]).toBe(50);
  });

  it('merges over a base range', () => {
    const base = weightsOf('99+');
    const { weights } = parseRange('AA:50', { mode: 'merge', base });
    expect(weights[pair(11)]).toBe(100);
    expect(weights[pair(12)]).toBe(50);
  });

  it('keeps valid tokens when other tokens fail', () => {
    const { weights, errors } = parseRange('AA, NOTAHAND, KK');
    expect(errors).toHaveLength(1);
    expect(weights[pair(12)]).toBe(100);
    expect(weights[pair(11)]).toBe(100);
  });
});

describe('parseRange errors', () => {
  const errorFor = (text: string): string => {
    const { errors } = parseRange(text);
    expect(errors.length, text).toBeGreaterThan(0);
    return errors[0].message;
  };

  it('rejects ambiguous non-pairs', () => {
    expect(errorFor('AK')).toMatch(/Invalid hand/);
  });

  it('rejects suited pairs', () => {
    expect(errorFor('AAs')).toMatch(/Invalid hand/);
  });

  it('rejects an invalid suitedness suffix', () => {
    expect(errorFor('A2x')).toMatch(/Invalid hand/);
  });

  it('rejects mixed intervals', () => {
    expect(errorFor('A5s-A2o')).toMatch(/share the same high card and suitedness/);
  });

  it('rejects repeated plus signs', () => {
    expect(errorFor('99++')).toMatch(/Invalid hand before/);
  });

  it('rejects out-of-range weights', () => {
    expect(errorFor('A2s:101')).toMatch(/between 0 and 100/);
  });

  it('rejects reversed intervals', () => {
    expect(errorFor('22-55')).toMatch(/higher to lower/);
  });

  it('reports a token index and offset', () => {
    const { errors } = parseRange('AA, AK');
    expect(errors[0].token).toBe(1);
    expect(errors[0].offset).toBe(4);
  });
});

describe('formatRange', () => {
  it('round-trips every preset', () => {
    for (const preset of PRESETS) {
      const first = weightsOf(preset.notation);
      const second = weightsOf(formatRange(first));
      expect(rangeEquals(first, second), preset.id).toBe(true);
    }
  });

  it('writes weights only when not 100', () => {
    const w = weightsOf('AA:50,KK');
    const text = formatRange(w);
    expect(text).toContain('AA:50');
    expect(text).toContain('KK');
    expect(text).not.toContain('KK:100');
  });

  it('emits exactly 169 classes worth of round-trip data for a full range', () => {
    const full = new Uint8Array(CLASS_COUNT).fill(100);
    const reparsed = weightsOf(formatRange(full));
    expect(rangeEquals(full, reparsed)).toBe(true);
    for (let id = 0; id < CLASS_COUNT; id++) expect(getClass(reparsed, id)).toBe(100);
  });
});
