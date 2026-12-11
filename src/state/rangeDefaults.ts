import type { Position } from '../engine/hand/types';
import { parseRange } from '../engine/notation';
import { presetRange } from '../engine/presets';
import type { RangeWeights } from '../engine/range';
import { variantPresetAsRange, variantPresetsFor } from '../engine/variant/presets';
import type { VariantId, VariantRange } from '../engine/variant/types';

export const DEFAULT_NEW_SEAT_RANGE = '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+';

/** Position-based Hold'em starting range used by the analyzer and simulator. */
export function holdemRangeFor(position: Position): RangeWeights {
  if (position === 'BB') {
    try {
      return presetRange('BB_defend_vs_BTN');
    } catch {
      return parseRange(DEFAULT_NEW_SEAT_RANGE).weights;
    }
  }
  if (position === 'SB') {
    try {
      return presetRange('SB_open');
    } catch {
      return parseRange(DEFAULT_NEW_SEAT_RANGE).weights;
    }
  }
  try {
    return presetRange(`${position}_open`);
  } catch {
    return parseRange(DEFAULT_NEW_SEAT_RANGE).weights;
  }
}

/** Position-based Omaha/draw starting range used by the analyzer and simulator. */
export function variantRangeFor(variant: VariantId, position: Position): VariantRange | null {
  if (variant === 'holdem') return null;
  const prefix = variant === 'omaha-hilo' ? 'omaha' : 'draw';
  const presets = variantPresetsFor(variant);
  let id: string;
  if (position === 'BB') id = `${prefix}_BB_defend_vs_BTN`;
  else if (position === 'SB') id = `${prefix}_SB_open`;
  else id = `${prefix}_${position}_open`;
  const preset =
    presets.find((entry) => entry.id === id) ??
    presets.find((entry) => entry.action === 'open') ??
    presets[0];
  return preset ? variantPresetAsRange(preset) : null;
}
