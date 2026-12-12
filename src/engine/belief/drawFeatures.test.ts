import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { BUCKET } from './buckets';
import { drawFeatureOf } from './drawFeatures';

describe('drawFeatureOf bucket mapping', () => {
  it('separates queens-or-better pairs into Value for Composition', () => {
    expect(drawFeatureOf(parseCards('Qh Qd 7c 5d 3s')).bucket).toBe(BUCKET.VALUE);
    expect(drawFeatureOf(parseCards('Jh Jd 7c 5d 3s')).bucket).toBe(BUCKET.MEDIUM);
    expect(drawFeatureOf(parseCards('7h 7d Qc 5d 3s')).bucket).toBe(BUCKET.MEDIUM);
  });

  it('keeps two pair and better in Value and unmade draws in Draw', () => {
    expect(drawFeatureOf(parseCards('Qh Qd 7c 7d 3s')).bucket).toBe(BUCKET.VALUE);
    expect(drawFeatureOf(parseCards('7h 7d 7c 5d 3s')).bucket).toBe(BUCKET.VALUE);
    expect(drawFeatureOf(parseCards('Qh 9h 7h 5h 3s')).bucket).toBe(BUCKET.DRAW);
    expect(drawFeatureOf(parseCards('Qh Jd 7c 5d 3s')).bucket).toBe(BUCKET.AIR);
  });
});
