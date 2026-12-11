import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { classifyDrawShape } from '../draws';
import { CATEGORY } from '../evaluator';
import {
  BUCKET,
  bucketForPostflop,
  bucketForPreflopPercentile,
  bucketLabel,
  hasStrongDraw,
} from './buckets';

describe('postflop buckets', () => {
  it('classifies made hands by category and percentile', () => {
    expect(bucketForPostflop(CATEGORY.TRIPS, 0.99, false)).toBe(BUCKET.VALUE);
    expect(bucketForPostflop(CATEGORY.PAIR, 0.9, false)).toBe(BUCKET.VALUE);
    expect(bucketForPostflop(CATEGORY.PAIR, 0.5, false)).toBe(BUCKET.MEDIUM);
    expect(bucketForPostflop(CATEGORY.HIGH_CARD, 0.2, true)).toBe(BUCKET.DRAW);
    expect(bucketForPostflop(CATEGORY.HIGH_CARD, 0.2, false)).toBe(BUCKET.AIR);
  });

  it('treats flush and straight draws as strong draws', () => {
    const flush = classifyDrawShape(parseCards('9h 8h'), parseCards('Ah 7h 2c'));
    expect(hasStrongDraw(flush)).toBe(true);
    const gutshot = classifyDrawShape(parseCards('Qh Jh'), parseCards('Ah Kd 7c'));
    expect(hasStrongDraw(gutshot)).toBe(true);
    const air = classifyDrawShape(parseCards('2d 3d'), parseCards('Ah Kd 7c'));
    expect(hasStrongDraw(air)).toBe(false);
  });

  it('maps preflop percentiles to buckets', () => {
    expect(bucketForPreflopPercentile(0.95)).toBe(BUCKET.VALUE);
    expect(bucketForPreflopPercentile(0.7)).toBe(BUCKET.MEDIUM);
    expect(bucketForPreflopPercentile(0.4)).toBe(BUCKET.DRAW);
    expect(bucketForPreflopPercentile(0.1)).toBe(BUCKET.AIR);
  });

  it('has readable labels', () => {
    expect(bucketLabel(BUCKET.DRAW)).toBe('Draw / semi-bluff');
  });
});
