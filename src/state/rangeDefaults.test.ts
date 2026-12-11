import { describe, expect, it } from 'vitest';
import { DEFAULT_NEW_SEAT_RANGE, holdemRangeFor, variantRangeFor } from './rangeDefaults';

describe('position range defaults', () => {
  it('uses the button open range and the big-blind defend range', () => {
    const button = holdemRangeFor('BTN');
    const bigBlind = holdemRangeFor('BB');
    expect(button.some((weight) => weight > 0)).toBe(true);
    expect(bigBlind.some((weight) => weight > 0)).toBe(true);
    expect(button).not.toEqual(bigBlind);
  });

  it("falls back to a playable range for every Hold'em position", () => {
    for (const position of [
      'UTG',
      'UTG1',
      'UTG2',
      'MP',
      'MP1',
      'HJ',
      'CO',
      'BTN',
      'SB',
      'BB',
    ] as const) {
      const range = holdemRangeFor(position);
      expect(range).toHaveLength(169);
      expect(range.some((weight) => weight > 0)).toBe(true);
    }
  });

  it('provides variant ranges only for Omaha and draw', () => {
    expect(variantRangeFor('holdem', 'BTN')).toBeNull();
    const omaha = variantRangeFor('omaha-hilo', 'BTN');
    const draw = variantRangeFor('five-card-draw', 'BTN');
    expect(omaha?.entries.length).toBeGreaterThan(0);
    expect(draw?.entries.length).toBeGreaterThan(0);
    expect(omaha?.variant).toBe('omaha-hilo');
    expect(draw?.variant).toBe('five-card-draw');
  });

  it('exports the default new-seat notation', () => {
    expect(DEFAULT_NEW_SEAT_RANGE).toContain('22+');
  });
});
