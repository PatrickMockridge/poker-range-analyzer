import type { Position } from '../engine/hand/types';
import { parseRange } from '../engine/notation';
import { presetRange } from '../engine/presets';
import {
  deriveChartPrior,
  deriveHoldemPrior,
  derivePrior,
  deriveVariantPrior,
  type PriorInputs,
  type PriorMeta,
} from '../engine/range/priorModel';
import type { RangeWeights } from '../engine/range';
import { variantPresetAsRange, variantPresetsFor } from '../engine/variant/presets';
import type { VariantId, VariantRange } from '../engine/variant/types';
import { chartPresetIdFor, type PriorState, type RangeValue } from './prior';

/**
 * Fallback Hold'em range string for new seats and missing position presets.
 *
 * Design: a fixed literal keeps fallback chart construction deterministic and independent of
 * preset availability.
 *
 * @spec L-SEAT, L-PROFILE
 */
export const DEFAULT_NEW_SEAT_RANGE = '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+';

/**
 * Position-based Hold'em chart used by fallback paths and tests.
 *
 * @spec L-SEAT, L-PROFILE
 */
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

/**
 * Position-based variant chart used by fallback paths and tests.
 *
 * @spec L-SEAT, L-PROFILE
 */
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

function priorInputs({
  variant,
  prior,
  position,
  stack,
  bigBlind,
}: {
  variant: VariantId;
  prior: PriorState;
  position: Position;
  stack: number;
  bigBlind: number;
}): PriorInputs {
  return {
    variant,
    position,
    action: prior.action,
    vs: prior.vs,
    stackBb: stack / Math.max(1, bigBlind),
  };
}

/**
 * Derive the one canonical range value for a seat's prior state.
 *
 * Design: this is the only producer of starting-range weights. `toHandState` and UI selectors
 * call it; no resolved range is stored on the seat (`L-ONE`, `L-PRIOR`, `L-PROJ`).
 *
 * @spec L-ONE, L-PRIOR, L-PROJ
 */
export function resolvePriorRange({
  variant,
  prior,
  position,
  stack,
  bigBlind,
}: {
  variant: VariantId;
  prior: PriorState;
  position: Position;
  stack: number;
  bigBlind: number;
}): RangeValue {
  if (prior.basis === 'manual' || prior.basis === 'scenario') {
    if (prior.weights && prior.weights.variant === variant) return prior.weights;
    const inputs = priorInputs({ variant, prior, position, stack, bigBlind });
    return variant === 'holdem'
      ? { variant: 'holdem', weights: deriveHoldemPrior(inputs).weights }
      : { variant, range: deriveVariantPrior(inputs).range };
  }

  const inputs = priorInputs({ variant, prior, position, stack, bigBlind });
  if (prior.basis === 'chart') {
    const chartId = prior.chartId ?? chartPresetIdFor(variant, position);
    const derived = deriveChartPrior(inputs, chartId);
    return variant === 'holdem'
      ? { variant: 'holdem', weights: (derived as { weights: RangeWeights }).weights }
      : { variant, range: (derived as { range: VariantRange }).range };
  }

  const derived = derivePrior(inputs);
  return variant === 'holdem'
    ? { variant: 'holdem', weights: (derived as { weights: RangeWeights }).weights }
    : { variant, range: (derived as { range: VariantRange }).range };
}

/**
 * Metadata for the prior summary. Manual and scenario priors have no computed meta.
 *
 * @spec L-ONE, L-PRIOR
 */
export function resolvePriorMeta({
  variant,
  prior,
  position,
  stack,
  bigBlind,
}: {
  variant: VariantId;
  prior: PriorState;
  position: Position;
  stack: number;
  bigBlind: number;
}): PriorMeta | null {
  if (prior.basis === 'manual' || prior.basis === 'scenario') return null;
  const inputs = priorInputs({ variant, prior, position, stack, bigBlind });
  if (prior.basis === 'chart') {
    const chartId = prior.chartId ?? chartPresetIdFor(variant, position);
    return deriveChartPrior(inputs, chartId).meta;
  }
  return variant === 'holdem' ? deriveHoldemPrior(inputs).meta : deriveVariantPrior(inputs).meta;
}
