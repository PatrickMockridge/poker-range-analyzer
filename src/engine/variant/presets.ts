import type { Position } from '../hand/types';
import { parseVariantRange } from './notation';
import { expandVariantRange } from './sparseRange';
import type { SparseBelief, VariantId, VariantRange } from './types';

export interface VariantPreset {
  id: string;
  variant: VariantId;
  position: Position;
  action: 'open' | 'defend' | '3bet';
  vs?: Position;
  label: string;
  notation: string;
}

const OMAHA_TIGHT = 'AA**, A2**, A3**, KK**, QQ**, AKK*, AQQ*, AKQJ, KQJT/ds, QJT9/ds';
const OMAHA_TIGHT_PLUS = `${OMAHA_TIGHT}, A4**, JJ**`;
const OMAHA_MID = `${OMAHA_TIGHT_PLUS}, A5**, JT98/ds`;
const OMAHA_WIDE = `${OMAHA_MID}, TT**, 99**, T987/ds, 9876/ds`;
const OMAHA_PREMIUM = 'AA**, A2**, A3**, AAKK/ds, KK**, AKQJ, KQJT/ds';

const DRAW_TIGHT = 'AAK**, AAQ**, KKA**, QQK**, AKQJ9/flush, AKQJT';
const DRAW_MID = `${DRAW_TIGHT}, AAJ**, KKAQ*, JJK**, AKQJ*/4flush, KQJT*/4flush`;
const DRAW_WIDE = `${DRAW_MID}, QQA**, TTA**, T9876/flush, QJT9*/4flush, JT98*/4flush`;
const DRAW_PREMIUM = 'AAK**, AAKK*, KKA**, AAKQ*, AKQJ9/flush';

function positionLabel(position: Position): string {
  if (position === 'UTG1') return 'UTG+1';
  if (position === 'MP1') return 'MP+1';
  return position;
}

function omahaPreset(
  position: Position,
  action: VariantPreset['action'],
  notation: string,
  vs?: Position,
): VariantPreset {
  const id = `omaha_${position}_${action}${vs ? `_vs_${vs}` : ''}`;
  const suffix =
    action === 'open' ? 'open' : action === 'defend' ? `defend vs ${vs}` : `3-bet vs ${vs}`;
  return {
    id,
    variant: 'omaha-hilo',
    position,
    action,
    vs,
    label: `Omaha Hi-Lo · ${positionLabel(position)} ${suffix}`,
    notation,
  };
}

function drawPreset(
  position: Position,
  action: VariantPreset['action'],
  notation: string,
  vs?: Position,
): VariantPreset {
  const id = `draw_${position}_${action}${vs ? `_vs_${vs}` : ''}`;
  const suffix =
    action === 'open' ? 'open' : action === 'defend' ? `defend vs ${vs}` : `3-bet vs ${vs}`;
  return {
    id,
    variant: 'five-card-draw',
    position,
    action,
    vs,
    label: `5-Card Draw · ${positionLabel(position)} ${suffix}`,
    notation,
  };
}

export const VARIANT_PRESETS: readonly VariantPreset[] = [
  omahaPreset('UTG', 'open', OMAHA_TIGHT),
  omahaPreset('UTG1', 'open', OMAHA_TIGHT_PLUS),
  omahaPreset('UTG2', 'open', OMAHA_TIGHT_PLUS),
  omahaPreset('MP', 'open', OMAHA_MID),
  omahaPreset('MP1', 'open', OMAHA_MID),
  omahaPreset('HJ', 'open', OMAHA_WIDE),
  omahaPreset('CO', 'open', OMAHA_WIDE),
  omahaPreset('BTN', 'open', OMAHA_WIDE),
  omahaPreset('SB', 'open', OMAHA_MID),
  omahaPreset('BB', 'defend', OMAHA_WIDE, 'BTN'),
  omahaPreset('BB', '3bet', OMAHA_PREMIUM, 'BTN'),
  omahaPreset('SB', '3bet', OMAHA_PREMIUM, 'BTN'),
  omahaPreset('BB', 'defend', OMAHA_WIDE, 'SB'),
  omahaPreset('BB', '3bet', OMAHA_PREMIUM, 'SB'),
  drawPreset('UTG', 'open', DRAW_TIGHT),
  drawPreset('UTG1', 'open', DRAW_TIGHT),
  drawPreset('UTG2', 'open', DRAW_TIGHT),
  drawPreset('MP', 'open', DRAW_MID),
  drawPreset('MP1', 'open', DRAW_MID),
  drawPreset('HJ', 'open', DRAW_MID),
  drawPreset('CO', 'open', DRAW_WIDE),
  drawPreset('BTN', 'open', DRAW_WIDE),
  drawPreset('SB', 'open', DRAW_MID),
  drawPreset('BB', 'defend', DRAW_WIDE, 'BTN'),
  drawPreset('BB', '3bet', DRAW_PREMIUM, 'BTN'),
  drawPreset('SB', '3bet', DRAW_PREMIUM, 'BTN'),
  drawPreset('BB', 'defend', DRAW_WIDE, 'SB'),
  drawPreset('BB', '3bet', DRAW_PREMIUM, 'SB'),
];

export const VARIANT_PRESETS_BY_ID: ReadonlyMap<string, VariantPreset> = new Map(
  VARIANT_PRESETS.map((preset) => [preset.id, preset]),
);

const compiled = new Map<string, SparseBelief>();

export function variantPresetById(id: string): VariantPreset | undefined {
  return VARIANT_PRESETS_BY_ID.get(id);
}

export function variantPresetRange(id: string): SparseBelief {
  const cached = compiled.get(id);
  if (cached)
    return {
      holeSize: cached.holeSize,
      comboIds: cached.comboIds.slice(),
      weights: cached.weights.slice(),
    };
  const preset = VARIANT_PRESETS_BY_ID.get(id);
  if (!preset) throw new Error(`Unknown variant preset: ${id}`);
  const holeSize = preset.variant === 'omaha-hilo' ? 4 : 5;
  const parsed = parseVariantRange(preset.notation, preset.variant, holeSize);
  if (parsed.errors.length > 0) {
    throw new Error(`Variant preset ${id} has invalid notation: ${parsed.errors[0].message}`);
  }
  const belief = expandVariantRange(parsed.range, holeSize);
  compiled.set(id, belief);
  return {
    holeSize: belief.holeSize,
    comboIds: belief.comboIds.slice(),
    weights: belief.weights.slice(),
  };
}

export function variantPresetRangeOf(preset: VariantPreset): SparseBelief {
  return variantPresetRange(preset.id);
}

export function variantPresetsFor(variant: VariantId): readonly VariantPreset[] {
  return VARIANT_PRESETS.filter((preset) => preset.variant === variant);
}

export function variantPresetAsRange(preset: VariantPreset): VariantRange {
  const holeSize = preset.variant === 'omaha-hilo' ? 4 : 5;
  const parsed = parseVariantRange(preset.notation, preset.variant, holeSize, { trusted: true });
  return parsed.range;
}
