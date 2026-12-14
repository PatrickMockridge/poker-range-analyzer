import type { Position } from '../engine/hand/types';
import { parseRange } from '../engine/notation';
import { presetRange } from '../engine/presets';
import { deriveHoldemPrior, deriveVariantPrior, type PriorMeta } from '../engine/range/priorModel';
import type { RangeWeights } from '../engine/range';
import {
  variantPresetAsRange,
  variantPresetById,
  variantPresetsFor,
} from '../engine/variant/presets';
import type { VariantId, VariantRange } from '../engine/variant/types';
import type { PriorSpec } from './prior';

/**
 * Fallback Hold'em range string for new seats and missing position presets.
 *
 * Design: a fixed literal keeps default seat construction deterministic and independent of
 * preset availability.
 *
 * @spec L-SEAT, L-PROFILE
 */
export const DEFAULT_NEW_SEAT_RANGE = '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+';

/**
 * Position-based Hold'em starting range used by the analyzer and simulator.
 *
 * Design: deterministic per position, falling back to a fixed default when the preset is missing
 * so seat setup never fails or varies between runs.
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
 * Position-based Omaha/draw starting range used by the analyzer and simulator.
 *
 * Design: deterministic per variant and position, choosing a fixed fallback preset when the exact
 * id is absent; Hold'em returns null because it uses the 169-class range instead.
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

/**
 * Resolve the weights for a seat from its prior provenance.
 *
 * Design: computed priors are a pure function of position, role, and stack-in-BB; chart priors
 * use the named chart; manual and scenario priors keep the stored weights. The resolved output
 * is what the belief engine already consumes, so `L-PROJ` and the math pipeline are unchanged.
 *
 * @spec L-PRIOR, L-PROJ
 */
export function resolveSeatPrior({
  variant,
  seat,
  position,
  bigBlind,
  players,
}: {
  variant: VariantId;
  seat: {
    prior: PriorSpec;
    stack: number;
    startingRange: RangeWeights;
    variantRange: VariantRange | null;
  };
  position: Position;
  bigBlind: number;
  players: number;
}): { startingRange: RangeWeights; variantRange: VariantRange | null } {
  const prior = seat.prior;
  if (prior.kind === 'manual' || prior.kind === 'scenario') {
    return { startingRange: seat.startingRange, variantRange: seat.variantRange };
  }

  const stackBb = seat.stack / Math.max(1, bigBlind);
  const inputs = {
    variant,
    position,
    action: prior.kind === 'computed' ? prior.action : ('open' as const),
    vs: prior.kind === 'computed' ? prior.vs : undefined,
    stackBb,
    players,
  };

  if (prior.kind === 'computed') {
    if (variant === 'holdem') {
      const derived = deriveHoldemPrior(inputs);
      return { startingRange: derived.weights, variantRange: null };
    }
    const derived = deriveVariantPrior(inputs);
    return { startingRange: seat.startingRange, variantRange: derived.range };
  }

  if (variant === 'holdem') {
    try {
      return { startingRange: presetRange(prior.presetId), variantRange: null };
    } catch {
      return { startingRange: holdemRangeFor(position), variantRange: null };
    }
  }

  const preset = variantPresetById(prior.presetId);
  if (preset && preset.variant === variant) {
    return { startingRange: seat.startingRange, variantRange: variantPresetAsRange(preset) };
  }
  return { startingRange: seat.startingRange, variantRange: variantRangeFor(variant, position) };
}

/**
 * Metadata for the UI summary of a computed prior.
 *
 * Design: the meta is recomputed from the same pure inputs as the resolver; chart, manual, and
 * scenario priors have no computed meta.
 *
 * @spec L-PRIOR
 */
export function seatPriorMeta({
  variant,
  seat,
  position,
  bigBlind,
  players,
}: {
  variant: VariantId;
  seat: {
    prior: PriorSpec;
    stack: number;
  };
  position: Position;
  bigBlind: number;
  players: number;
}): PriorMeta | null {
  if (seat.prior.kind !== 'computed') return null;
  const inputs = {
    variant,
    position,
    action: seat.prior.action,
    vs: seat.prior.vs,
    stackBb: seat.stack / Math.max(1, bigBlind),
    players,
  };
  return variant === 'holdem' ? deriveHoldemPrior(inputs).meta : deriveVariantPrior(inputs).meta;
}
