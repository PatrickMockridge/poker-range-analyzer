import { CLASS_COUNT, COMBO_CLASS, COMBO_COUNT, classComboCount } from '../cards';
import type { RangeWeights } from '../range';
import type { UsedCards } from '../sampling';

/** Beliefs use the same scale as range weights: 100 = the combo is fully in. */
export const COMBO_MASS_SCALE = 100;

export function classWeightsToComboWeights(range: RangeWeights, dead?: UsedCards): Float32Array {
  const out = new Float32Array(COMBO_COUNT);
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    if (dead && !dead.allows(combo)) continue;
    out[combo] = range[COMBO_CLASS[combo]];
  }
  return out;
}

export function filterDead(weights: Float32Array, dead: UsedCards): Float32Array {
  const out = new Float32Array(weights.length);
  for (let combo = 0; combo < weights.length; combo++) {
    if (dead.allows(combo)) out[combo] = weights[combo];
  }
  return out;
}

export function totalMass(weights: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < weights.length; i++) sum += weights[i];
  return sum;
}

/** Weighted combo count (a full range is 1326). */
export function effectiveCombos(weights: Float32Array): number {
  return totalMass(weights) / COMBO_MASS_SCALE;
}

/** Normalized probability of each combo; zeros if the mass is zero. */
export function comboShares(weights: Float32Array): Float32Array {
  const out = new Float32Array(weights.length);
  const mass = totalMass(weights);
  if (mass <= 0) return out;
  for (let i = 0; i < weights.length; i++) out[i] = weights[i] / mass;
  return out;
}

export function classMass(weights: Float32Array): Float32Array {
  const out = new Float32Array(CLASS_COUNT);
  for (let combo = 0; combo < weights.length; combo++) {
    out[COMBO_CLASS[combo]] += weights[combo];
  }
  return out;
}

/** Share of total belief mass held by each of the 169 classes. */
export function classShares(weights: Float32Array): Float32Array {
  const mass = classMass(weights);
  const total = totalMass(weights);
  if (total <= 0) return mass;
  for (let id = 0; id < CLASS_COUNT; id++) mass[id] /= total;
  return mass;
}

/** Share of total belief mass for a 169-class starting range. */
export function classSharesFromWeights(range: RangeWeights): Float32Array {
  return classShares(classWeightsToComboWeights(range));
}

/** Average weight per combo in each class, on the 0..100 scale. */
export function classAverageWeight(weights: Float32Array): Float32Array {
  const mass = classMass(weights);
  for (let id = 0; id < CLASS_COUNT; id++) mass[id] /= classComboCount(id);
  return mass;
}

export function normalizeToMass(weights: Float32Array, targetMass: number): Float32Array {
  const out = new Float32Array(weights.length);
  const mass = totalMass(weights);
  if (mass <= 0) return out;
  const scale = targetMass / mass;
  for (let i = 0; i < out.length; i++) out[i] = weights[i] * scale;
  return out;
}

export interface BeliefBlend {
  weights: Float32Array;
  warning: string | null;
}

/**
 * Posterior ∝ prior × likelihood, rescaled to the prior's mass, then blended
 * with the prior by trust. A likelihood that kills all mass falls back to the
 * prior rather than collapsing the range.
 */
export function blendPosterior(
  prior: Float32Array,
  likelihood: Float32Array,
  trust: number,
): BeliefBlend {
  const priorMass = totalMass(prior);
  if (priorMass <= 0) {
    return { weights: new Float32Array(prior.length), warning: 'Prior range is empty' };
  }
  let rawMass = 0;
  for (let i = 0; i < prior.length; i++) {
    rawMass += prior[i] * (likelihood[i] ?? 0);
  }
  if (rawMass < 1e-9) {
    return {
      weights: new Float32Array(prior),
      warning: 'The profile assigns near-zero probability to this action; range left unchanged',
    };
  }

  // Retain absolute likelihood scale: an action removes mass (narrows the
  // range) rather than renormalizing back to the prior. Combining the value
  // with the prior's weight keeps every per-hand weight within 0..100.
  const t = Math.max(0, Math.min(1, trust));
  const out = new Float32Array(prior.length);
  for (let i = 0; i < out.length; i++) {
    out[i] = prior[i] * (1 - t + t * (likelihood[i] ?? 0));
  }
  return { weights: out, warning: null };
}
