import { describe, expect, it } from 'vitest';
import { formatCard, parseCards } from '../cards';
import {
  classKeyOfCards,
  classLabel,
  expandClass,
  parseClassKey,
  rankMultisetsForPattern,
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
