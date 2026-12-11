import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { drawFeatureOf } from './drawFeatures';
import {
  buildPostDrawBelief,
  canonicalDiscards,
  canonicalKeep,
  drawCountDistribution,
  drawCountLikelihood,
  simulateFinalHand,
} from './drawModel';

const cards = (text: string) => parseCards(text);

describe('draw model edge cases', () => {
  it('builds distributions for every hand shape and clamps tendency', () => {
    const shapes = [
      'As Ks Qs Js 9s',
      'As Ad Ks Kh 2c',
      'As Ad Ah Ks Qh',
      'As Ad Ks Qh 9c',
      'As Ks Qs Js 9d',
      '8s 9d 6h 7c 2s',
      'As Kd 9h 6c 3s',
    ];
    for (const text of shapes) {
      const feature = drawFeatureOf(cards(text));
      const distribution = drawCountDistribution(feature, 2);
      expect([...distribution].reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 5);
      expect(drawCountLikelihood(feature, 0, -2)).toBeGreaterThan(0);
      expect(drawCountLikelihood(feature, 9)).toBeGreaterThan(0);
    }
  });

  it('keeps made hands and draws with the right sizes', () => {
    expect(canonicalKeep(cards('As Ks Qs Js 9s'), 0)).toHaveLength(5);
    expect(canonicalKeep(cards('As Ad Ah Ks Qh'), 2)).toHaveLength(3);
    expect(canonicalKeep(cards('As Ad Ks Kh 2c'), 1)).toHaveLength(4);
    expect(canonicalKeep(cards('As Ad Ks Qh 9c'), 3)).toHaveLength(2);
    expect(canonicalKeep(cards('8s 9d 6h 7c 2s'), 1)).toHaveLength(4);
    expect(canonicalKeep(cards('As Kd 9h 6c 3s'), 5)).toHaveLength(0);
    expect(canonicalKeep(cards('As Kd 9h 6c 3s'), 3)).toHaveLength(2);
    expect(canonicalDiscards(cards('As Ad Ks Qh 9c'), 3)).toHaveLength(3);
  });

  it('simulates a draw and tracks used cards', () => {
    const rng = new Rng(5);
    const used = new UsedCards();
    const final = simulateFinalHand(cards('As Ad Ks Qh 9c'), 3, used, rng);
    expect(final).toHaveLength(5);
    expect(new Set(final).size).toBe(5);
    const standPat = new UsedCards();
    expect(simulateFinalHand(cards('As Ad Ks Qh 9c'), 0, standPat, rng)).toEqual(
      cards('As Ad Ks Qh 9c'),
    );
  });

  it('builds empty post-draw beliefs and validates sizes', () => {
    const rng = new Rng(1);
    expect(() =>
      buildPostDrawBelief(
        { holeSize: 4, comboIds: Uint32Array.of(0), weights: Float32Array.of(100) },
        3,
        new UsedCards(),
        10,
        rng,
      ),
    ).toThrow();
    const empty = buildPostDrawBelief(
      { holeSize: 5, comboIds: new Uint32Array(0), weights: new Float32Array(0) },
      3,
      new UsedCards(),
      10,
      rng,
    );
    expect(empty.comboIds).toHaveLength(0);
  });
});
