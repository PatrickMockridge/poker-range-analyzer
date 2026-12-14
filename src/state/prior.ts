import type { Position } from '../engine/hand/types';
import type { PriorAction } from '../engine/range/priorModel';
import type { VariantId } from '../engine/variant/types';

export type { PriorAction };

/**
 * Where a seat's starting range came from.
 *
 * Design: the resolved weights stay on the seat; this provenance decides whether structural
 * edits recompute the range or preserve a user override (`L-PRIOR`).
 *
 * @spec L-PRIOR
 */
export type PriorSpec =
  | { kind: 'computed'; action: PriorAction; vs?: Position }
  | { kind: 'chart'; presetId: string }
  | { kind: 'manual' }
  | { kind: 'scenario' };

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

/**
 * Default preflop role for a seat entering the hand.
 *
 * Design: blinds defend, everyone else opens. This matches the existing chart defaults while
 * making the role explicit and editable.
 *
 * @spec L-PRIOR
 */
export function defaultPriorFor(position: Position): PriorSpec {
  if (position === 'BB') return { kind: 'computed', action: 'defend', vs: 'BTN' };
  return { kind: 'computed', action: 'open' };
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

function isPosition(value: unknown): value is Position {
  return typeof value === 'string' && (POSITIONS as readonly string[]).includes(value);
}

/**
 * Short user-facing label for a seat's prior source.
 *
 * @spec L-PRIOR
 */
export function priorSourceLabel(prior: PriorSpec): string {
  if (prior.kind === 'computed') {
    return prior.action === 'open'
      ? 'Computed · open'
      : `Computed · ${prior.action} vs ${prior.vs ?? 'BTN'}`;
  }
  if (prior.kind === 'chart') return `Chart · ${prior.presetId}`;
  if (prior.kind === 'scenario') return 'Scenario';
  return 'Manual';
}

/**
 * Validate a serialized prior spec.
 *
 * @spec L-PRIOR, L-LOAD
 */
export function isPriorSpec(value: unknown): value is PriorSpec {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (record.kind === 'manual' || record.kind === 'scenario') return true;
  if (record.kind === 'chart') return typeof record.presetId === 'string';
  if (record.kind !== 'computed') return false;
  if (record.action !== 'open' && record.action !== 'defend' && record.action !== '3bet') {
    return false;
  }
  return record.vs === undefined || isPosition(record.vs);
}
