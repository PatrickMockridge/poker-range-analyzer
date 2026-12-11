import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { BUCKET } from './buckets';
import { omahaFeatureOf, OmahaFeatureCache } from './omahaFeatures';

const cards = (text: string) => parseCards(text);

describe('Omaha hand features', () => {
  it('classifies a premium low-oriented preflop hand', () => {
    const feature = omahaFeatureOf(cards('As Ad 2c 3c'), []);
    expect(feature.highBucket).toBe('value');
    expect(feature.lowBucket).toBe('draw');
    expect(feature.twoWay).toBe(true);
    expect(feature.policyBucket).toBe(BUCKET.VALUE);
  });

  it('recognises a made wheel low and a high hand', () => {
    const feature = omahaFeatureOf(cards('As 2d Kc Qc'), cards('3h 4s 5d Kd 9c'));
    expect(feature.lowBucket).toBe('made');
    expect(feature.lowScore).toBeGreaterThan(0);
    expect(feature.highCategory).toBeGreaterThanOrEqual(2);
  });

  it('does not count a board-only low', () => {
    const feature = omahaFeatureOf(cards('Ks Qd Jc Th'), cards('Ac 2d 3h 4s 8c'));
    expect(feature.lowBucket).toBe('none');
    expect(feature.lowScore).toBe(0);
  });

  it('detects Omaha flush draws using exactly two hole cards', () => {
    const feature = omahaFeatureOf(cards('As Ks 2d 3d'), cards('Qs Js 7h'));
    expect(feature.highDrawQuality).toBeGreaterThanOrEqual(0.9);
    expect(feature.highBucket).toBe('draw');
  });

  it('detects straight draws across hole pairs', () => {
    const feature = omahaFeatureOf(cards('8s 9d 2c 3c'), cards('6h 7d Kc'));
    expect(feature.highDrawQuality).toBeGreaterThanOrEqual(0.9);
  });

  it('separates medium made pairs from value hands', () => {
    const medium = omahaFeatureOf(cards('8s 9d 2c 3c'), cards('8h Kd 7c'));
    expect(medium.highBucket).toBe('medium');
    const value = omahaFeatureOf(cards('Ks Kd 2c 3c'), cards('8h 7d 2s'));
    expect(value.highBucket).toBe('value');
  });

  it('caches features by board and combo', () => {
    const cache = new OmahaFeatureCache();
    const hole = cards('As Ks Qd Jd');
    const board = cards('Th 9h 2c');
    const first = cache.get(hole, board);
    const second = cache.get([...hole].reverse(), board);
    expect(second).toBe(first);
  });
});
