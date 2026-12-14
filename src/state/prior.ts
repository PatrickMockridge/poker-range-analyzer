import type { Position, RangeValue } from '../engine/hand/types';
import { PRESETS_BY_ID } from '../engine/presets';
import type { PriorAction } from '../engine/range/priorModel';
import { variantPresetById } from '../engine/variant/presets';
import type { VariantId } from '../engine/variant/types';

export type { PriorAction, RangeValue };

export type PriorBasis = 'model' | 'chart' | 'manual' | 'scenario';

/**
 * The single prior state for a seat.
 *
 * Design: `basis` selects which canonical input drives the prior; the inputs are fields of the
 * same record, not snapshots or caches. Weights are derived by `resolvePriorRange` and are only
 * stored in `weights` for manual/scenario. Switching basis never discards the other inputs
 * (`L-ONE`, `L-PRIOR`).
 *
 * @spec L-ONE, L-PRIOR
 */
export interface PriorState {
  basis: PriorBasis;
  /** Preflop role input; always present and preserved across basis changes. */
  action: PriorAction;
  vs?: Position;
  /** Selected chart; always present and preserved across basis changes. */
  chartId: string | null;
  /** Sole stored range value; used only when basis is manual or scenario. */
  weights: RangeValue | null;
}

/** Canonical position order used by the prior UI and validation. @spec L-PRIOR */
export const POSITIONS: readonly Position[] = [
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
];

/** The canonical prior bases in display order. @spec L-ONE, L-PRIOR */
export const PRIOR_BASES: readonly PriorBasis[] = ['model', 'chart', 'manual', 'scenario'];

/**
 * Position-based default role.
 *
 * @spec L-PRIOR
 */
export function defaultActionFor(position: Position): {
  action: PriorAction;
  vs?: Position;
} {
  if (position === 'BB') return { action: 'defend', vs: 'BTN' };
  return { action: 'open' };
}

/**
 * Default prior state for a seat entering a hand.
 *
 * @spec L-PRIOR
 */
export function defaultPriorFor(variant: VariantId, position: Position): PriorState {
  const role = defaultActionFor(position);
  return {
    basis: 'model',
    action: role.action,
    ...(role.vs ? { vs: role.vs } : {}),
    chartId: chartPresetIdFor(variant, position),
    weights: null,
  };
}

/**
 * The chart that best matches a position when the user chooses the Chart source.
 *
 * @spec L-PRIOR
 */
export function presetIdForPosition(position: Position): string {
  if (position === 'BB') return 'BB_defend_vs_BTN';
  if (position === 'SB') return 'SB_open';
  return `${position}_open`;
}

/**
 * The chart id for a variant and position, namespaced like the variant presets.
 *
 * @spec L-PRIOR
 */
export function chartPresetIdFor(variant: VariantId, position: Position): string {
  const base = presetIdForPosition(position);
  if (variant === 'holdem') return base;
  const prefix = variant === 'omaha-hilo' ? 'omaha' : 'draw';
  return `${prefix}_${base}`;
}

/**
 * Whether a chart id belongs to the active variant.
 *
 * @spec L-PRIOR
 */
export function isChartIdFor(variant: VariantId, chartId: string): boolean {
  if (variant === 'holdem') return PRESETS_BY_ID.has(chartId);
  const preset = variantPresetById(chartId);
  return preset !== undefined && preset.variant === variant;
}

function isPosition(value: unknown): value is Position {
  return typeof value === 'string' && (POSITIONS as readonly string[]).includes(value);
}

/**
 * Short user-facing label for a seat's prior source.
 *
 * @spec L-PRIOR
 */
export function priorSourceLabel(prior: PriorState): string {
  if (prior.basis === 'model') {
    return prior.action === 'open'
      ? 'Computed · open'
      : `Computed · ${prior.action} vs ${prior.vs ?? 'BTN'}`;
  }
  if (prior.basis === 'chart') return `Chart · ${prior.chartId ?? 'default'}`;
  if (prior.basis === 'scenario') return 'Scenario';
  return 'Manual';
}

/**
 * Validate a serialized or in-memory prior state shape.
 *
 * Design: the caller (spotFormat) converts serialized range arrays into typed values; this guard
 * checks the structural invariant used by the state and tests.
 *
 * @spec L-ONE, L-PRIOR, L-LOAD
 */
export function isPriorState(value: unknown): value is PriorState {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (
    record.basis !== 'model' &&
    record.basis !== 'chart' &&
    record.basis !== 'manual' &&
    record.basis !== 'scenario'
  ) {
    return false;
  }
  if (record.action !== 'open' && record.action !== 'defend' && record.action !== '3bet') {
    return false;
  }
  if (record.vs !== undefined && !isPosition(record.vs)) return false;
  if (record.chartId !== null && typeof record.chartId !== 'string') return false;
  if (record.weights !== null) {
    if (typeof record.weights !== 'object' || record.weights === null) return false;
    const rangeValue = record.weights as Record<string, unknown>;
    if (
      rangeValue.variant !== 'holdem' &&
      rangeValue.variant !== 'omaha-hilo' &&
      rangeValue.variant !== 'five-card-draw'
    ) {
      return false;
    }
  }
  return true;
}
