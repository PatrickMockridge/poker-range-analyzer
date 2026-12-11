import { CATEGORY } from '../evaluator';
import type { DrawShape } from '../draws';

export const BUCKET = {
  VALUE: 0,
  MEDIUM: 1,
  DRAW: 2,
  AIR: 3,
} as const;

export type Bucket = (typeof BUCKET)[keyof typeof BUCKET];

export const BUCKET_LABELS: readonly string[] = [
  'Value',
  'Medium',
  'Draw / semi-bluff',
  'Air / bluff',
];

export const bucketLabel = (bucket: number): string => BUCKET_LABELS[bucket] ?? 'Unknown';

export function hasStrongDraw(shape: DrawShape): boolean {
  return (
    shape.flushDraw ||
    shape.straightDraw === 'oesd' ||
    shape.straightDraw === 'double-gutshot' ||
    shape.straightDraw === 'gutshot'
  );
}

/**
 * Postflop buckets. Made-hand percentile is the combo's rank among all possible
 * two-card hands on this board, so "strong pair" is board-specific.
 */
export function bucketForPostflop(category: number, percentile: number, hasDraw: boolean): Bucket {
  if (category >= CATEGORY.TWO_PAIR) return BUCKET.VALUE;
  if (category === CATEGORY.PAIR) {
    return percentile >= 0.8 ? BUCKET.VALUE : BUCKET.MEDIUM;
  }
  if (category === CATEGORY.HIGH_CARD && hasDraw) return BUCKET.DRAW;
  return BUCKET.AIR;
}

/** Preflop has no draws; speculative hands occupy the semi-bluff bucket. */
export function bucketForPreflopPercentile(percentile: number): Bucket {
  if (percentile >= 0.85) return BUCKET.VALUE;
  if (percentile >= 0.55) return BUCKET.MEDIUM;
  if (percentile >= 0.25) return BUCKET.DRAW;
  return BUCKET.AIR;
}
