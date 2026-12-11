import {
  COMBO_CARDS,
  COMBO_CLASS,
  COMBO_COUNT,
  COMBO_MASK_HI,
  COMBO_MASK_LO,
  type Card,
} from './cards';
import type { RangeWeights } from './range';
import type { Rng } from './rng';

const DEFAULT_RETRY_ATTEMPTS = 48;

/** Two 32-bit masks of dead cards (card < 32 uses lo, else hi). */
export class UsedCards {
  lo = 0;
  hi = 0;

  clear(): void {
    this.lo = 0;
    this.hi = 0;
  }

  add(card: Card): void {
    if (card < 32) this.lo = (this.lo | (1 << card)) >>> 0;
    else this.hi = (this.hi | (1 << (card - 32))) >>> 0;
  }

  remove(card: Card): void {
    if (card < 32) this.lo = (this.lo & ~(1 << card)) >>> 0;
    else this.hi = (this.hi & ~(1 << (card - 32))) >>> 0;
  }

  has(card: Card): boolean {
    return card < 32 ? ((this.lo >>> card) & 1) !== 0 : ((this.hi >>> (card - 32)) & 1) !== 0;
  }

  /** True when the 2-card combo mask has no overlap with dead cards. */
  allows(comboId: number): boolean {
    return (this.lo & COMBO_MASK_LO[comboId]) === 0 && (this.hi & COMBO_MASK_HI[comboId]) === 0;
  }
}

export interface ComboSampler {
  comboIds: Uint16Array;
  weights: Uint32Array;
  cumulative: Uint32Array;
  totalWeight: number;
}

/** Build a weighted sampler over the concrete combos of a 169-class range. */
export function buildSampler(range: RangeWeights): ComboSampler {
  const ids: number[] = [];
  const weights: number[] = [];
  let totalWeight = 0;
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    const w = range[COMBO_CLASS[combo]];
    if (w !== 0) {
      ids.push(combo);
      weights.push(w);
      totalWeight += w;
    }
  }
  const combos = new Uint16Array(ids);
  const ws = new Uint32Array(weights);
  const cumulative = new Uint32Array(ids.length);
  let running = 0;
  for (let i = 0; i < ids.length; i++) {
    running += ws[i];
    cumulative[i] = running;
  }
  return { comboIds: combos, weights: ws, cumulative, totalWeight };
}

/**
 * Sample a combo weighted by range weight, conditioned on the dead cards.
 * Tries rejection sampling first, then falls back to a single weighted pick
 * among combos that do not collide. Returns -1 when no combo is available.
 */
export function sampleCombo(
  rng: Rng,
  sampler: ComboSampler,
  used: UsedCards,
  maxAttempts: number = DEFAULT_RETRY_ATTEMPTS,
): number {
  const { comboIds, weights, cumulative, totalWeight } = sampler;
  if (totalWeight === 0) return -1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const target = rng.nextInt(totalWeight);
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumulative[mid] <= target) lo = mid + 1;
      else hi = mid;
    }
    const combo = comboIds[lo];
    if (used.allows(combo)) return combo;
  }

  // Filtered fallback: one weighted pick over non-colliding combos.
  let total = 0;
  for (let i = 0; i < comboIds.length; i++) {
    if (used.allows(comboIds[i])) total += weights[i];
  }
  if (total === 0) return -1;

  let target = rng.nextInt(total);
  for (let i = 0; i < comboIds.length; i++) {
    if (!used.allows(comboIds[i])) continue;
    target -= weights[i];
    if (target < 0) return comboIds[i];
  }
  return -1;
}

export function comboCardPair(comboId: number): readonly [Card, Card] {
  return COMBO_CARDS[comboId];
}

/** Float-weight sampler for per-combo beliefs. */
export interface BeliefSampler {
  comboIds: Uint16Array;
  weights: Float64Array;
  cumulative: Float64Array;
  totalWeight: number;
}

export function buildBeliefSampler(belief: Float32Array): BeliefSampler {
  const ids: number[] = [];
  const weights: number[] = [];
  let totalWeight = 0;
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    const weight = belief[combo];
    if (weight > 0) {
      ids.push(combo);
      weights.push(weight);
      totalWeight += weight;
    }
  }
  const cumulative = new Float64Array(ids.length);
  let running = 0;
  for (let i = 0; i < ids.length; i++) {
    running += weights[i];
    cumulative[i] = running;
  }
  return {
    comboIds: new Uint16Array(ids),
    weights: new Float64Array(weights),
    cumulative,
    totalWeight,
  };
}

/**
 * Sample a combo from a float belief, conditioned on dead cards. Mirrors
 * sampleCombo: weighted rejection, then a filtered weighted fallback.
 */
export function sampleBeliefCombo(
  rng: Rng,
  sampler: BeliefSampler,
  used: UsedCards,
  maxAttempts: number = DEFAULT_RETRY_ATTEMPTS,
): number {
  const { comboIds, weights, cumulative, totalWeight } = sampler;
  if (totalWeight <= 0) return -1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const target = rng.next() * totalWeight;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumulative[mid] <= target) lo = mid + 1;
      else hi = mid;
    }
    const combo = comboIds[lo];
    if (used.allows(combo)) return combo;
  }

  let total = 0;
  for (let i = 0; i < comboIds.length; i++) {
    if (used.allows(comboIds[i])) total += weights[i];
  }
  if (total <= 0) return -1;

  let target = rng.next() * total;
  for (let i = 0; i < comboIds.length; i++) {
    if (!used.allows(comboIds[i])) continue;
    target -= weights[i];
    if (target < 0) return comboIds[i];
  }
  return -1;
}
