import { describe, expect, it } from 'vitest';
import {
  VARIANT_PRESETS,
  variantPresetById,
  variantPresetRange,
  variantPresetsFor,
} from './presets';
import { MAX_ACTIVE_COMBOS } from './types';

describe('variant presets', () => {
  it('covers all ten-handed positions for both variants', () => {
    const omaha = variantPresetsFor('omaha-hilo');
    const draw = variantPresetsFor('five-card-draw');
    expect(omaha.length).toBe(14);
    expect(draw.length).toBe(14);
    const omahaPositions = new Set(omaha.map((preset) => preset.position));
    expect([...omahaPositions].sort()).toEqual(
      ['BB', 'BTN', 'CO', 'HJ', 'MP', 'MP1', 'SB', 'UTG', 'UTG1', 'UTG2'].sort(),
    );
  });

  it('uses namespaced unique ids and 10-handed labels', () => {
    const ids = new Set(VARIANT_PRESETS.map((preset) => preset.id));
    expect(ids.size).toBe(VARIANT_PRESETS.length);
    expect(
      VARIANT_PRESETS.every(
        (preset) => preset.id.startsWith('omaha_') || preset.id.startsWith('draw_'),
      ),
    ).toBe(true);
    expect(VARIANT_PRESETS.some((preset) => preset.label.includes('UTG+1'))).toBe(true);
    expect(VARIANT_PRESETS.some((preset) => preset.label.includes('MP+1'))).toBe(true);
    expect(VARIANT_PRESETS.every((preset) => !preset.label.includes('6-max'))).toBe(true);
  });

  it('compiles every preset within the active-combo budget', () => {
    for (const preset of VARIANT_PRESETS) {
      expect(variantPresetById(preset.id)).toBe(preset);
      const belief = variantPresetRange(preset.id);
      expect(belief.comboIds.length).toBeGreaterThan(0);
      expect(belief.comboIds.length).toBeLessThanOrEqual(MAX_ACTIVE_COMBOS);
      expect(belief.holeSize).toBe(preset.variant === 'omaha-hilo' ? 4 : 5);
    }
  });
});
