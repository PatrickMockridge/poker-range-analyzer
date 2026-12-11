import { describe, expect, it } from 'vitest';
import { formatCard, parseCards } from '../cards';
import {
  canonicalRankPattern,
  canonicalShapeKey,
  classKeyOfCards,
  classLabel,
  expandClass,
  expandPattern,
  parseClassKey,
  rankMultisetsForPattern,
  shapeLabel,
  shapeOfCards,
  shapesForRanks,
} from './classes';
import { comboRank, comboCardsOf } from './combinadics';

describe('variant hand classes', () => {
  it('classifies a flush by rank multiset and suit shape', () => {
    const cards = parseCards('As Ks Qs Js 9s');
    expect(shapesForRanks([12, 11, 10, 9, 8])).toContain('5');
    expect(classKeyOfCards(cards)).toBe('AKQJ9|5');
    expect(classLabel('AKQJ9|5')).toBe('AKQJ9 · flush');
  });

  it('classifies double-suited and rainbow Omaha hands', () => {
    expect(classKeyOfCards(parseCards('As Ad Ks Kd'))).toBe('AAKK|2,2');
    expect(classKeyOfCards(parseCards('As Kd Qh Jc'))).toBe('AKQJ|1,1,1,1');
    expect(classLabel('AAKK|2,2')).toBe('AAKK · double-suited');
  });

  it('expands a class to exactly its combos', () => {
    const key = 'AAKK|2,2';
    const ids = expandClass(key);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const cards = comboCardsOf(id, 4);
      expect(classKeyOfCards(cards)).toBe(key);
    }
    expect(ids.length).toBe(expandClass(key).length);
  });

  it('expands all flush combos of a five-card flush class', () => {
    const ids = expandClass('AKQJ9|5');
    expect(ids.length).toBe(4);
    for (const id of ids) {
      const cards = comboCardsOf(id, 5);
      expect(shapeOfCards(cards)).toEqual([5]);
    }
  });

  it('parses rank patterns with wildcards', () => {
    const aces = rankMultisetsForPattern('AA**');
    expect(aces.length).toBe(91);
    expect(
      aces.every((ranks) => ranks.length === 4 && ranks.filter((r) => r === 12).length >= 2),
    ).toBe(true);
    expect(rankMultisetsForPattern('*****').length).toBe(6188);
  });

  it('canonicalizes rank patterns and suit shapes', () => {
    expect(canonicalRankPattern('kqja')).toBe('AKQJ');
    expect(canonicalRankPattern('A*A*')).toBe('AA**');
    expect(canonicalRankPattern('99**')).toBe('99**');
    expect(canonicalShapeKey('1,2')).toBe('2,1');
    expect(canonicalShapeKey([1, 1, 2])).toBe('2,1,1');
    expect(() => canonicalRankPattern('ZZ**')).toThrow();
    expect(() => canonicalShapeKey('2,0')).toThrow();
  });

  it('expands a pattern with an optional suit shape', () => {
    expect([...expandPattern('AAKK', '2,2')]).toEqual([...expandClass('AAKK|2,2')]);
    expect(expandPattern('AAAA').length).toBe(1);
    expect(expandPattern('AAKK', '4').length).toBe(0);
    expect(() => expandPattern('AAKK', '5')).toThrow();

    const union = new Set<number>();
    for (const shape of shapesForRanks([12, 11, 10, 9])) {
      for (const id of expandClass(`AKQJ|${shape}`)) union.add(id);
    }
    expect(new Set(expandPattern('AKQJ'))).toEqual(union);
  });

  it('labels four- and five-card suit shapes', () => {
    expect(shapeLabel(4, '2,2')).toBe('double-suited');
    expect(shapeLabel(4, '1,1,1,1')).toBe('rainbow');
    expect(shapeLabel(5, '5')).toBe('flush');
    expect(expandPattern('AAAA', '1,1,1,1').length).toBe(1);
    expect(expandPattern('AAAA', '2,1,1').length).toBe(0);
  });

  it('rejects malformed class keys', () => {
    expect(() => parseClassKey('AAAA|1,1,1')).toThrow();
    expect(() => parseClassKey('ZZZZ|1,1,1,1')).toThrow();
  });

  it('finds the combinadic id of a specific class member', () => {
    const cards = parseCards('As Ks Qs Js');
    const id = comboRank(cards);
    const ids = expandClass(classKeyOfCards(cards));
    expect(ids).toContain(id);
    expect(comboCardsOf(id, 4).map(formatCard).sort()).toEqual(cards.map(formatCard).sort());
  });
});
