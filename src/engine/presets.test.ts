import { describe, expect, it } from 'vitest';
import { parseRange } from './notation';
import { PRESETS, PRESETS_BY_ID, presetRange } from './presets';
import { weightedComboCount } from './range';

describe('presets', () => {
  it('have unique ids', () => {
    const ids = PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PRESETS_BY_ID.size).toBe(PRESETS.length);
  });

  it('all parse with no errors and contain hands', () => {
    for (const preset of PRESETS) {
      const { errors } = parseRange(preset.notation);
      expect(errors, preset.id).toEqual([]);
      const weights = presetRange(preset.id);
      const combos = weightedComboCount(weights);
      expect(combos, preset.id).toBeGreaterThan(0);
      expect(combos, preset.id).toBeLessThanOrEqual(1326);
    }
  });

  it('cover all ten-handed positions and widen as position improves', () => {
    const opens = [
      'UTG_open',
      'UTG1_open',
      'UTG2_open',
      'MP_open',
      'MP1_open',
      'HJ_open',
      'CO_open',
      'BTN_open',
    ];
    for (let i = 1; i < opens.length; i++) {
      expect(weightedComboCount(presetRange(opens[i - 1])), opens[i]).toBeLessThan(
        weightedComboCount(presetRange(opens[i])),
      );
    }
    expect(PRESETS.some((preset) => preset.label.includes('UTG+1'))).toBe(true);
    expect(PRESETS.some((preset) => preset.label.includes('MP+1'))).toBe(true);
  });

  it('rejects unknown preset ids', () => {
    expect(() => presetRange('nope')).toThrow(/Unknown preset/);
  });
});
