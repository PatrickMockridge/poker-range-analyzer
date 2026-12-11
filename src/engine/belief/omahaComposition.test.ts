import { describe, expect, it } from 'vitest';
import { parseVariantRange } from '../variant/notation';
import { expandVariantRange } from '../variant/sparseRange';
import { OmahaFeatureCache } from './omahaFeatures';
import { omahaCompositionOf, omahaCompositionSampled } from './omahaComposition';

const belief = expandVariantRange(parseVariantRange('AA**', 'omaha-hilo', 4).range, 4);

describe('Omaha composition summaries', () => {
  it('computes full and sampled compositions', () => {
    const cache = new OmahaFeatureCache();
    const full = omahaCompositionOf(belief, [], cache);
    expect(full.mass).toBe(1);
    expect(full.highValue + full.highMedium + full.highDraw + full.highAir).toBeCloseTo(1, 6);
    expect(full.lowMade + full.lowDraw + full.lowNone).toBeCloseTo(1, 6);
    expect(full.twoWay).toBeGreaterThan(0);
    const sampled = omahaCompositionSampled(belief, [], cache, 100);
    expect(sampled.mass).toBe(1);
    expect(sampled.highValue + sampled.highMedium + sampled.highDraw + sampled.highAir).toBeCloseTo(
      1,
      6,
    );
    expect(sampled.equivalentCombos).toBeGreaterThan(0);
  });

  it('handles empty beliefs', () => {
    const cache = new OmahaFeatureCache();
    const empty = { holeSize: 4, comboIds: new Uint32Array(0), weights: new Float32Array(0) };
    expect(omahaCompositionOf(empty, [], cache).mass).toBe(0);
    expect(omahaCompositionSampled(empty, [], cache).mass).toBe(0);
  });
});
