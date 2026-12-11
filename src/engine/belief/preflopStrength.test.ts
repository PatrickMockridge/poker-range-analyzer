import { describe, expect, it } from 'vitest';
import { classIdFromRanks } from '../cards';
import { BUCKET } from './buckets';
import { preflopBucket, preflopPercentile } from './preflopStrength';

const pair = (rank: number): number => classIdFromRanks(rank, rank, false);
const suited = (hi: number, lo: number): number => classIdFromRanks(hi, lo, true);
const offsuit = (hi: number, lo: number): number => classIdFromRanks(hi, lo, false);

describe('preflop heuristic strength', () => {
  it('orders premium hands above speculative hands', () => {
    expect(preflopPercentile(pair(12))).toBeGreaterThan(preflopPercentile(pair(11)));
    expect(preflopPercentile(pair(11))).toBeGreaterThan(preflopPercentile(offsuit(5, 0)));
    expect(preflopPercentile(suited(12, 11))).toBeGreaterThan(preflopPercentile(offsuit(12, 11)));
  });

  it('buckets aces as value and 72o as air', () => {
    expect(preflopBucket(pair(12))).toBe(BUCKET.VALUE);
    expect(preflopBucket(offsuit(5, 0))).toBe(BUCKET.AIR);
  });

  it('keeps percentiles in range', () => {
    for (let id = 0; id < 169; id++) {
      const p = preflopPercentile(id);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
});
