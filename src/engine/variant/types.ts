/** Variant-neutral types shared by the Hold'em and sparse variant pipelines. */

export type VariantId = 'holdem' | 'omaha-hilo' | 'five-card-draw';

export type BettingStructure = 'no-limit' | 'pot-limit' | 'fixed-limit';

export interface FixedLimitConfig {
  /** Bet size on preflop/predraw and flop. */
  smallBet: number;
  /** Bet size on turn/river/postdraw. */
  bigBet: number;
  /** Total bets allowed in one betting round, including the opening bet. */
  raiseCap: number;
}

/** A canonical rank pattern with an optional suit-shape partition. */
export type VariantPatternEntry = {
  kind: 'pattern';
  /** Fixed ranks sorted descending, wildcards last, e.g. `AA**` or `AKQJ`. */
  pattern: string;
  /** Canonical shape key such as `2,2`; omitted means any suit shape. */
  shape?: string;
  weight: number;
};

/** One editable starting-range entry: a pattern, a legacy class, or an exact combo pin. */
export type VariantRangeEntry =
  | VariantPatternEntry
  | { kind: 'class'; classKey: string; weight: number }
  | { kind: 'combo'; comboId: number; weight: number };

export interface VariantRange {
  variant: VariantId;
  entries: VariantRangeEntry[];
}

/**
 * A sparse per-combo belief over N-card hands. Weight scale matches the
 * analyzer's Hold'em beliefs: each weight is 0..100 and the mass divided by 100
 * is the equivalent number of combos.
 */
export interface SparseBelief {
  holeSize: number;
  comboIds: Uint32Array;
  weights: Float32Array;
}

export interface SparseSampler {
  holeSize: number;
  comboIds: Uint32Array;
  weights: Float64Array;
  cumulative: Float64Array;
  totalWeight: number;
}

export const MAX_ACTIVE_COMBOS = 250_000;
