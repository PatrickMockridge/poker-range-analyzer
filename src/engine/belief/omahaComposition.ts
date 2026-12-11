import { comboCardsOf } from '../variant/combinadics';
import { sparseClassShares, sparseMass } from '../variant/sparseRange';
import type { SparseBelief } from '../variant/types';
import { OmahaFeatureCache } from './omahaFeatures';

export interface OmahaComposition {
  highValue: number;
  highMedium: number;
  highDraw: number;
  highAir: number;
  lowMade: number;
  lowDraw: number;
  lowNone: number;
  /** Share of hands with both high and low potential/made hands. */
  twoWay: number;
  mass: number;
  equivalentCombos: number;
}

const ZERO: OmahaComposition = {
  highValue: 0,
  highMedium: 0,
  highDraw: 0,
  highAir: 0,
  lowMade: 0,
  lowDraw: 0,
  lowNone: 0,
  twoWay: 0,
  mass: 0,
  equivalentCombos: 0,
};

export function omahaCompositionOf(
  belief: SparseBelief,
  board: readonly number[],
  cache: OmahaFeatureCache,
): OmahaComposition {
  const total = sparseMass(belief);
  if (total <= 0) return { ...ZERO };
  cache.prefetch(belief.comboIds, belief.holeSize, board);
  const sums = {
    highValue: 0,
    highMedium: 0,
    highDraw: 0,
    highAir: 0,
    lowMade: 0,
    lowDraw: 0,
    lowNone: 0,
    twoWay: 0,
  };
  for (let i = 0; i < belief.comboIds.length; i++) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    const cards = comboCardsOf(belief.comboIds[i], belief.holeSize);
    const feature = cache.get(cards, board);
    switch (feature.highBucket) {
      case 'value':
        sums.highValue += weight;
        break;
      case 'medium':
        sums.highMedium += weight;
        break;
      case 'draw':
        sums.highDraw += weight;
        break;
      default:
        sums.highAir += weight;
    }
    if (feature.lowBucket === 'made') sums.lowMade += weight;
    else if (feature.lowBucket === 'draw') sums.lowDraw += weight;
    else sums.lowNone += weight;
    if (feature.twoWay) sums.twoWay += weight;
  }
  return {
    highValue: sums.highValue / total,
    highMedium: sums.highMedium / total,
    highDraw: sums.highDraw / total,
    highAir: sums.highAir / total,
    lowMade: sums.lowMade / total,
    lowDraw: sums.lowDraw / total,
    lowNone: sums.lowNone / total,
    twoWay: sums.twoWay / total,
    mass: 1,
    equivalentCombos: total / 100,
  };
}

/**
 * Sampled variant of the composition summary for large seat-strip ranges.
 * Deterministic stride sampling keeps ten-player boards responsive.
 */
export function omahaCompositionSampled(
  belief: SparseBelief,
  board: readonly number[],
  cache: OmahaFeatureCache,
  maxCombos = 2000,
): OmahaComposition {
  const count = belief.comboIds.length;
  if (count <= maxCombos) return omahaCompositionOf(belief, board, cache);
  const stride = Math.ceil(count / maxCombos);
  const sampledIds = new Uint32Array(Math.ceil(count / stride));
  let sampledCount = 0;
  for (let i = 0; i < count; i += stride) sampledIds[sampledCount++] = belief.comboIds[i];
  cache.prefetch(sampledIds.subarray(0, sampledCount), belief.holeSize, board);
  const sums = {
    highValue: 0,
    highMedium: 0,
    highDraw: 0,
    highAir: 0,
    lowMade: 0,
    lowDraw: 0,
    lowNone: 0,
    twoWay: 0,
  };
  let total = 0;
  for (let i = 0; i < count; i += stride) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    total += weight;
    const cards = comboCardsOf(belief.comboIds[i], belief.holeSize);
    const feature = cache.get(cards, board);
    switch (feature.highBucket) {
      case 'value':
        sums.highValue += weight;
        break;
      case 'medium':
        sums.highMedium += weight;
        break;
      case 'draw':
        sums.highDraw += weight;
        break;
      default:
        sums.highAir += weight;
    }
    if (feature.lowBucket === 'made') sums.lowMade += weight;
    else if (feature.lowBucket === 'draw') sums.lowDraw += weight;
    else sums.lowNone += weight;
    if (feature.twoWay) sums.twoWay += weight;
  }
  if (total <= 0) return { ...ZERO };
  return {
    highValue: sums.highValue / total,
    highMedium: sums.highMedium / total,
    highDraw: sums.highDraw / total,
    highAir: sums.highAir / total,
    lowMade: sums.lowMade / total,
    lowDraw: sums.lowDraw / total,
    lowNone: sums.lowNone / total,
    twoWay: sums.twoWay / total,
    mass: 1,
    equivalentCombos: (total / 100) * stride,
  };
}

export interface VariantClassDelta {
  classKey: string;
  delta: number;
}

export function variantClassDeltas(
  prior: SparseBelief,
  posterior: SparseBelief,
): { kept: VariantClassDelta[]; dropped: VariantClassDelta[] } {
  const before = new Map(sparseClassShares(prior).map((entry) => [entry.classKey, entry.share]));
  const after = new Map(sparseClassShares(posterior).map((entry) => [entry.classKey, entry.share]));
  const keys = new Set([...before.keys(), ...after.keys()]);
  const deltas: VariantClassDelta[] = [];
  for (const classKey of keys) {
    const delta = (after.get(classKey) ?? 0) - (before.get(classKey) ?? 0);
    if (Math.abs(delta) > 1e-6) deltas.push({ classKey, delta });
  }
  const kept = deltas
    .filter((entry) => entry.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);
  const dropped = deltas
    .filter((entry) => entry.delta < 0)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 5);
  return { kept, dropped };
}
