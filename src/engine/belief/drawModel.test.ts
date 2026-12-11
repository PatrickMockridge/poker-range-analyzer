import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { comboRank } from '../variant/combinadics';
import { BUCKET } from './buckets';
import { drawFeatureOf } from './drawFeatures';
import {
  buildPostDrawBelief,
  canonicalKeep,
  drawCountDistribution,
  drawCountLikelihood,
  simulateFinalHand,
} from './drawModel';

const cards = (text: string) => parseCards(text);

describe('draw hand features', () => {
  it('classifies pat hands, pairs, and draws', () => {
    const flush = drawFeatureOf(cards('As Ks Qs Js 9s'));
    expect(flush.bucket).toBe(BUCKET.VALUE);
    expect(flush.drawCountHint).toBe(0);

    const pair = drawFeatureOf(cards('As Ad Ks Qh 9c'));
    expect(pair.bucket).toBe(BUCKET.VALUE);
    expect(pair.pairRank).toBe(12);
    expect(pair.drawCountHint).toBe(3);

    const twoPair = drawFeatureOf(cards('As Ad Ks Kh 2c'));
    expect(twoPair.drawCountHint).toBe(1);

    const fourFlush = drawFeatureOf(cards('As Ks Qs Js 9d'));
    expect(fourFlush.flushDraw).toBe(true);
    expect(fourFlush.bucket).toBe(BUCKET.DRAW);
    expect(fourFlush.drawQuality).toBe(1);

    const oesd = drawFeatureOf(cards('8s 9d 6h 7c 2s'));
    expect(oesd.straightDraw).toBe('oesd');

    const gutshot = drawFeatureOf(cards('8s 9d Jh Qc 2s'));
    expect(gutshot.straightDraw).toBe('gutshot');
  });
});

describe('draw-count model', () => {
  it('produces normalized distributions and sensible peaks', () => {
    const pat = drawFeatureOf(cards('As Ks Qs Js 9s'));
    const dist = drawCountDistribution(pat);
    expect([...dist].reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 5);
    expect(dist[0]).toBeGreaterThan(0.5);

    const pair = drawFeatureOf(cards('As Ad Ks Qh 9c'));
    const pairDist = drawCountDistribution(pair);
    expect(pairDist[3]).toBeGreaterThan(pairDist[0]);
    expect(drawCountLikelihood(pair, 3)).toBeGreaterThan(0);

    const loose = drawCountDistribution(pair, 1);
    const tight = drawCountDistribution(pair, -1);
    expect(loose[3]).toBeGreaterThan(tight[3]);
  });

  it('keeps the right cards for common draw counts', () => {
    const pair = cards('As Ad Ks Qh 9c');
    expect(canonicalKeep(pair, 3)).toHaveLength(2);
    expect(canonicalKeep(pair, 3).every((card) => card >> 2 === 12)).toBe(true);
    expect(canonicalKeep(pair, 1)).toHaveLength(4);

    const twoPair = cards('As Ad Ks Kh 2c');
    const keep = canonicalKeep(twoPair, 1);
    expect(keep).toHaveLength(4);
    expect(keep.map((card) => card >> 2).sort()).toEqual([11, 11, 12, 12]);

    const fourFlush = cards('As Ks Qs Js 9d');
    const flushKeep = canonicalKeep(fourFlush, 1);
    expect(flushKeep).toHaveLength(4);
    expect(flushKeep.every((card) => (card & 3) === 3)).toBe(true);
  });

  it('samples hidden replacements and builds a post-draw belief', () => {
    const rng = new Rng(99);
    const used = new UsedCards();
    used.add(parseCards('2c')[0]);
    const final = simulateFinalHand(cards('As Ad Ks Qh 9c'), 3, used, rng);
    expect(final).toHaveLength(5);
    const pairCombo = comboRank(cards('As Ad Ks Qh 9c'));
    const belief = buildPostDrawBelief(
      { holeSize: 5, comboIds: Uint32Array.of(pairCombo), weights: Float32Array.of(100) },
      3,
      new UsedCards(),
      200,
      rng,
    );
    expect(belief.holeSize).toBe(5);
    expect(belief.comboIds.length).toBeGreaterThan(0);
  });
});
