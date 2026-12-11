import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { classKeyOfCards, expandClass } from './classes';
import { comboRank } from './combinadics';
import {
  blendSparse,
  buildSparseSampler,
  cloneSparse,
  expandVariantRange,
  filterSparseDead,
  fromWeightMap,
  makeSparseBelief,
  mapSparseWeights,
  paintSparseClass,
  rankKeyOfCombo,
  sampleSparse,
  setSparseComboWeight,
  sparseClassMass,
  sparseClassShares,
  sparseEquivalentCombos,
  sparseMass,
  sparseRankShares,
  sparseWeightOf,
} from './sparseRange';

const beliefOf = (text: string) => {
  const cards = parseCards(text);
  return makeSparseBelief(4, [comboRank(cards)], [100]);
};

describe('sparse range edge cases', () => {
  it('clones, reads, maps, and normalizes sparse weights', () => {
    const belief = makeSparseBelief(4, [0, 1, 2], [0, 50, 200]);
    expect(belief.comboIds).toHaveLength(2);
    expect(sparseWeightOf(belief, 1)).toBe(50);
    expect(sparseWeightOf(belief, 99)).toBe(0);
    expect(sparseMass(belief)).toBe(150);
    expect(sparseEquivalentCombos(belief)).toBe(1.5);
    const clone = cloneSparse(belief);
    expect(clone).not.toBe(belief);
    expect([...clone.comboIds]).toEqual([...belief.comboIds]);
    const halved = mapSparseWeights(belief, (_, weight) => weight / 2);
    expect(sparseMass(halved)).toBe(75);
    const removed = mapSparseWeights(belief, () => 0);
    expect(removed.comboIds).toHaveLength(0);
  });

  it('falls back to the prior when every likelihood is zero', () => {
    const prior = beliefOf('As Ks Qs Js');
    const blended = blendSparse(prior, Float32Array.of(0), 1);
    expect(sparseMass(blended)).toBe(100);
    const partial = blendSparse(prior, Float32Array.of(0.5), 1);
    expect(sparseMass(partial)).toBe(50);
  });

  it('handles empty beliefs and dead-card filtering', () => {
    const empty = fromWeightMap(4, new Map());
    expect(empty.comboIds).toHaveLength(0);
    expect(sparseClassShares(empty)).toEqual([]);
    expect(sparseRankShares(empty)).toEqual([]);
    expect(sparseClassMass(empty).size).toBe(0);
    const belief = beliefOf('As Ks Qs Js');
    const used = new UsedCards();
    used.add(parseCards('As')[0]);
    expect(filterSparseDead(belief, used).comboIds).toHaveLength(0);
    expect(sampleSparse(new Rng(1), buildSparseSampler(belief), used)).toBe(-1);
    expect(sampleSparse(new Rng(1), buildSparseSampler(empty), used)).toBe(-1);
  });

  it('paints classes and exact combos, including deletion', () => {
    const belief = beliefOf('As Ks Qs Js');
    const key = classKeyOfCards(parseCards('2c 3d 4h 5s'));
    const painted = paintSparseClass(belief, key, 40);
    expect(sparseMass(painted)).toBe(100 + expandClass(key).length * 40);
    const cleared = paintSparseClass(painted, key, 0);
    expect(sparseMass(cleared)).toBe(100);
    const exact = comboRank(parseCards('2c 3d 4h 5s'));
    const pinned = setSparseComboWeight(belief, exact, 75);
    expect(sparseWeightOf(pinned, exact)).toBe(75);
    const unpinned = setSparseComboWeight(pinned, exact, 0);
    expect(sparseWeightOf(unpinned, exact)).toBe(0);
    expect(() => setSparseComboWeight(belief, -1, 10)).toThrow();
  });

  it('exposes rank keys and rank shares', () => {
    const belief = beliefOf('As Ks Qs Js');
    const shares = sparseRankShares(belief);
    expect(shares[0].rankKey).toBe('AKQJ');
    expect(shares[0].share).toBeCloseTo(1, 10);
    expect(rankKeyOfCombo(belief.comboIds[0], 4)).toBe('AKQJ');
  });

  it('rejects invalid range expansions', () => {
    expect(() =>
      expandVariantRange(
        { variant: 'omaha-hilo', entries: [{ kind: 'class', classKey: 'AKQJ|5', weight: 100 }] },
        4,
      ),
    ).toThrow();
    expect(() =>
      expandVariantRange(
        { variant: 'omaha-hilo', entries: [{ kind: 'combo', comboId: 999999, weight: 100 }] },
        4,
      ),
    ).toThrow();
  });
});
