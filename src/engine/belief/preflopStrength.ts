import { CLASS_COUNT, getClassRanks } from '../cards';
import { bucketForPreflopPercentile, type Bucket } from './buckets';

/**
 * Heuristic preflop strength ordering. It feeds the computed opening-range model as a small
 * tie-breaker on top of chart inclusion, and the preflop feature buckets; it only needs a
 * sensible, deterministic ordering rather than exact equity.
 */
function classScore(id: number): number {
  const { hi, lo, suited, pair } = getClassRanks(id);
  if (pair) return 60 + hi * 2.2;
  let score = hi * 2.8 + lo * 1.0;
  const gap = hi - lo - 1;
  score -= gap * 1.5;
  if (suited) score += 5;
  if (hi === 12) score += 2;
  return score;
}

const PERCENTILES = (() => {
  const ids = Array.from({ length: CLASS_COUNT }, (_, id) => id);
  ids.sort((a, b) => classScore(b) - classScore(a) || a - b);
  const out = new Float32Array(CLASS_COUNT);
  for (let rank = 0; rank < ids.length; rank++) {
    out[ids[rank]] = 1 - rank / (ids.length - 1);
  }
  return out;
})();

export function preflopPercentile(classId: number): number {
  return PERCENTILES[classId] ?? 0;
}

export function preflopBucket(classId: number): Bucket {
  return bucketForPreflopPercentile(preflopPercentile(classId));
}
