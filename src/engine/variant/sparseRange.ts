import type { Card } from '../cards';
import { comboCountFor, comboCardsOf, comboUnrank, comboRank } from './combinadics';
import { classKeyOfCards, expandClass, expandPattern } from './classes';
import type { Rng } from '../rng';
import { UsedCards } from '../sampling';
import {
  MAX_ACTIVE_COMBOS,
  type SparseBelief,
  type SparseSampler,
  type VariantRange,
} from './types';

export class RangeExpansionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RangeExpansionError';
  }
}

const clampWeight = (weight: number): number => Math.max(0, Math.min(100, weight));

/** Expand an editable class/combo range into its concrete combos. */
export function expandVariantRange(range: VariantRange, holeSize: number): SparseBelief {
  const weights = new Map<number, number>();
  for (const entry of range.entries) {
    if (entry.kind === 'class') {
      const ids = expandClass(entry.classKey);
      if (ids.length > 0) {
        const parsedHoleSize = entry.classKey.split('|')[0].length;
        if (parsedHoleSize !== holeSize) {
          throw new RangeExpansionError(
            `Class ${entry.classKey} has ${parsedHoleSize} cards; expected ${holeSize}`,
          );
        }
      }
      for (const id of ids) {
        const weight = clampWeight(entry.weight);
        if (weight <= 0) weights.delete(id);
        else {
          const previous = weights.get(id) ?? 0;
          if (weight > previous) weights.set(id, weight);
        }
        if (weights.size > MAX_ACTIVE_COMBOS) {
          throw new RangeExpansionError(
            `Range expands past ${MAX_ACTIVE_COMBOS} combos; narrow the classes or notation. The cap is below a full Omaha (270,725) or draw (2,598,960) range.`,
          );
        }
      }
    } else if (entry.kind === 'pattern') {
      if (entry.pattern.length !== holeSize) {
        throw new RangeExpansionError(
          `Pattern ${entry.pattern} has ${entry.pattern.length} slots; expected ${holeSize}`,
        );
      }
      const weight = clampWeight(entry.weight);
      // Zero-weight patterns stay in the editable range but contribute no combos.
      if (weight <= 0) continue;
      for (const id of expandPattern(entry.pattern, entry.shape)) {
        const previous = weights.get(id) ?? 0;
        if (weight > previous) weights.set(id, weight);
        if (weights.size > MAX_ACTIVE_COMBOS) {
          throw new RangeExpansionError(
            `Range expands past ${MAX_ACTIVE_COMBOS} combos; narrow the patterns or notation. The cap is below a full Omaha (270,725) or draw (2,598,960) range.`,
          );
        }
      }
    } else {
      if (entry.comboId < 0 || entry.comboId >= comboCountFor(holeSize)) {
        throw new RangeExpansionError(
          `Combo ${entry.comboId} is outside the ${holeSize}-card space`,
        );
      }
      const weight = clampWeight(entry.weight);
      if (weight <= 0) weights.delete(entry.comboId);
      else weights.set(entry.comboId, weight);
    }
  }
  return fromWeightMap(holeSize, weights);
}

export function fromWeightMap(holeSize: number, weights: Map<number, number>): SparseBelief {
  const ids = [...weights.keys()].filter((id) => weights.get(id)! > 0).sort((a, b) => a - b);
  const comboIds = new Uint32Array(ids.length);
  const outWeights = new Float32Array(ids.length);
  for (let i = 0; i < ids.length; i++) {
    comboIds[i] = ids[i];
    outWeights[i] = weights.get(ids[i])!;
  }
  return { holeSize, comboIds, weights: outWeights };
}

export function makeSparseBelief(
  holeSize: number,
  comboIds: readonly number[],
  weights: readonly number[],
): SparseBelief {
  const map = new Map<number, number>();
  for (let i = 0; i < comboIds.length; i++) {
    const weight = clampWeight(weights[i] ?? 0);
    if (weight > 0) map.set(comboIds[i], weight);
  }
  return fromWeightMap(holeSize, map);
}

export function cloneSparse(belief: SparseBelief): SparseBelief {
  return {
    holeSize: belief.holeSize,
    comboIds: belief.comboIds.slice(),
    weights: belief.weights.slice(),
  };
}

export function sparseMass(belief: SparseBelief): number {
  let total = 0;
  for (let i = 0; i < belief.weights.length; i++) total += belief.weights[i];
  return total;
}

export const sparseEquivalentCombos = (belief: SparseBelief): number => sparseMass(belief) / 100;

export function sparseWeightOf(belief: SparseBelief, comboId: number): number {
  const index = binarySearch(belief.comboIds, comboId);
  return index < 0 ? 0 : belief.weights[index];
}

function binarySearch(ids: Uint32Array, target: number): number {
  let lo = 0;
  let hi = ids.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (ids[mid] === target) return mid;
    if (ids[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

export function filterSparseDead(belief: SparseBelief, used: UsedCards): SparseBelief {
  const buffer = new Int32Array(belief.holeSize);
  const map = new Map<number, number>();
  for (let i = 0; i < belief.comboIds.length; i++) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    comboUnrank(belief.comboIds[i], belief.holeSize, buffer);
    let dead = false;
    for (let j = 0; j < belief.holeSize; j++) {
      if (used.has(buffer[j])) {
        dead = true;
        break;
      }
    }
    if (!dead) map.set(belief.comboIds[i], weight);
  }
  return fromWeightMap(belief.holeSize, map);
}

export function mapSparseWeights(
  belief: SparseBelief,
  mapWeight: (comboId: number, weight: number) => number,
): SparseBelief {
  const weights = new Map<number, number>();
  for (let i = 0; i < belief.comboIds.length; i++) {
    const next = clampWeight(mapWeight(belief.comboIds[i], belief.weights[i]));
    if (next > 0) weights.set(belief.comboIds[i], next);
  }
  return fromWeightMap(belief.holeSize, weights);
}

/**
 * Apply the analyzer's trust-weighted belief update to aligned weights.
 * Returns the prior when every hand's posterior is empty.
 */
export function blendSparse(
  prior: SparseBelief,
  likelihood: ArrayLike<number>,
  trust: number,
): SparseBelief {
  const t = Math.max(0, Math.min(1, trust));
  const map = new Map<number, number>();
  let any = false;
  for (let i = 0; i < prior.comboIds.length; i++) {
    const weight = prior.weights[i] * (1 - t + t * Math.max(0, Math.min(1, likelihood[i])));
    if (weight > 0) {
      map.set(prior.comboIds[i], weight);
      any = true;
    }
  }
  if (!any) return cloneSparse(prior);
  return fromWeightMap(prior.holeSize, map);
}

/** Set the weight of every combo in a class, adding missing combos. */
export function paintSparseClass(
  belief: SparseBelief,
  classKey: string,
  weight: number,
): SparseBelief {
  const map = new Map<number, number>();
  for (let i = 0; i < belief.comboIds.length; i++) map.set(belief.comboIds[i], belief.weights[i]);
  const value = clampWeight(weight);
  for (const id of expandClass(classKey)) {
    if (value <= 0) map.delete(id);
    else map.set(id, value);
  }
  if (map.size > MAX_ACTIVE_COMBOS) {
    throw new RangeExpansionError(
      `Painting past ${MAX_ACTIVE_COMBOS} combos is not supported. The cap is below a full Omaha (270,725) or draw (2,598,960) range.`,
    );
  }
  return fromWeightMap(belief.holeSize, map);
}

export function setSparseComboWeight(
  belief: SparseBelief,
  comboId: number,
  weight: number,
): SparseBelief {
  if (comboId < 0 || comboId >= comboCountFor(belief.holeSize)) {
    throw new RangeExpansionError(`Combo ${comboId} is outside the ${belief.holeSize}-card space`);
  }
  const map = new Map<number, number>();
  for (let i = 0; i < belief.comboIds.length; i++) map.set(belief.comboIds[i], belief.weights[i]);
  const value = clampWeight(weight);
  if (value <= 0) map.delete(comboId);
  else map.set(comboId, value);
  return fromWeightMap(belief.holeSize, map);
}

/** Build a cumulative weighted sampler over a sparse belief. */
export function buildSparseSampler(belief: SparseBelief): SparseSampler {
  const cumulative = new Float64Array(belief.weights.length);
  let running = 0;
  for (let i = 0; i < belief.weights.length; i++) {
    running += belief.weights[i];
    cumulative[i] = running;
  }
  return {
    holeSize: belief.holeSize,
    comboIds: belief.comboIds,
    weights: Float64Array.from(belief.weights),
    cumulative,
    totalWeight: running,
  };
}

/** Sample a combo conditioned on dead cards: rejection first, then a filtered pick. */
export function sampleSparse(
  rng: Rng,
  sampler: SparseSampler,
  used: UsedCards,
  maxAttempts = 48,
): number {
  const { comboIds, weights, cumulative, totalWeight, holeSize } = sampler;
  if (totalWeight <= 0 || comboIds.length === 0) return -1;

  const buffer = tempBufferFor(holeSize);
  const allows = (id: number): boolean => {
    comboUnrank(id, holeSize, buffer);
    for (let i = 0; i < holeSize; i++) if (used.has(buffer[i])) return false;
    return true;
  };

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const target = rng.next() * totalWeight;
    let lo = 0;
    let hi = cumulative.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cumulative[mid] <= target) lo = mid + 1;
      else hi = mid;
    }
    const id = comboIds[lo];
    if (allows(id)) return id;
  }

  let total = 0;
  for (let i = 0; i < comboIds.length; i++) if (allows(comboIds[i])) total += weights[i];
  if (total <= 0) return -1;
  let target = rng.next() * total;
  for (let i = 0; i < comboIds.length; i++) {
    const id = comboIds[i];
    if (!allows(id)) continue;
    target -= weights[i];
    if (target < 0) return id;
  }
  return -1;
}

let buffer4: Int32Array | null = null;
let buffer5: Int32Array | null = null;

function tempBufferFor(holeSize: number): Int32Array {
  if (holeSize === 4) return (buffer4 ??= new Int32Array(4));
  if (holeSize === 5) return (buffer5 ??= new Int32Array(5));
  return new Int32Array(holeSize);
}

export interface ClassShare {
  classKey: string;
  share: number;
  mass: number;
}

/** Per-class mass shares, sorted descending. */
export function sparseClassShares(belief: SparseBelief): ClassShare[] {
  const totals = new Map<string, number>();
  let total = 0;
  const buffer = new Int32Array(belief.holeSize);
  const cards = new Array<number>(belief.holeSize);
  for (let i = 0; i < belief.comboIds.length; i++) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    total += weight;
    comboUnrank(belief.comboIds[i], belief.holeSize, buffer);
    for (let j = 0; j < belief.holeSize; j++) cards[j] = buffer[j];
    const key = classKeyOfCards(cards as Card[]);
    totals.set(key, (totals.get(key) ?? 0) + weight);
  }
  if (total <= 0) return [];
  return [...totals.entries()]
    .map(([classKey, mass]) => ({ classKey, mass, share: mass / total }))
    .sort((a, b) => b.share - a.share || a.classKey.localeCompare(b.classKey));
}

export interface RankShare {
  rankKey: string;
  share: number;
  mass: number;
}

/** Rank-only shares, useful for compact display when suit shapes are many. */
export function sparseRankShares(belief: SparseBelief): RankShare[] {
  const totals = new Map<string, number>();
  let total = 0;
  const buffer = new Int32Array(belief.holeSize);
  const cards = new Array<number>(belief.holeSize);
  for (let i = 0; i < belief.comboIds.length; i++) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    total += weight;
    comboUnrank(belief.comboIds[i], belief.holeSize, buffer);
    for (let j = 0; j < belief.holeSize; j++) cards[j] = buffer[j];
    const rankKey = classKeyOfCards(cards as Card[]).split('|')[0];
    totals.set(rankKey, (totals.get(rankKey) ?? 0) + weight);
  }
  if (total <= 0) return [];
  return [...totals.entries()]
    .map(([rankKey, mass]) => ({ rankKey, mass, share: mass / total }))
    .sort((a, b) => b.share - a.share || a.rankKey.localeCompare(b.rankKey));
}

/** Class weight map for a range (used by manual pinning and display). */
export function sparseClassMass(belief: SparseBelief): Map<string, number> {
  const totals = new Map<string, number>();
  const buffer = new Int32Array(belief.holeSize);
  const cards = new Array<number>(belief.holeSize);
  for (let i = 0; i < belief.comboIds.length; i++) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    comboUnrank(belief.comboIds[i], belief.holeSize, buffer);
    for (let j = 0; j < belief.holeSize; j++) cards[j] = buffer[j];
    const key = classKeyOfCards(cards as Card[]);
    totals.set(key, (totals.get(key) ?? 0) + weight);
  }
  return totals;
}

/** Rank-only view of a sparse belief, for search and compact display. */
export function rankKeyOfCombo(comboId: number, holeSize: number): string {
  const cards = comboCardsOf(comboId, holeSize);
  return classKeyOfCards(cards).split('|')[0];
}

export { comboRank };
