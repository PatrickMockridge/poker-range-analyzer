import { describe, expect, it } from 'vitest';
import { parseCards } from './cards';
import { CATEGORY, categoryOf, evaluate5 } from './evaluator';
import { evaluateOmahaHigh, evaluateOmahaLow } from './evaluatorOmaha';

const cards = (text: string) => parseCards(text);

describe('Omaha high evaluation', () => {
  it('uses exactly two hole cards and three board cards', () => {
    const hole = cards('As 6s 7d 8d');
    const board = cards('2c 3d 4h 5s 9c');
    const score = evaluateOmahaHigh(hole, board);
    expect(categoryOf(score)).toBe(CATEGORY.STRAIGHT);
    const expected = cards('3d 4h 5s 6s 7d');
    expect(score).toBe(evaluate5(expected[0], expected[1], expected[2], expected[3], expected[4]));
  });

  it('does not play a board-only flush', () => {
    const hole = cards('As Kd Qc Jd');
    const board = cards('Ah Kh Qh Jh 9h');
    const score = evaluateOmahaHigh(hole, board);
    expect(categoryOf(score)).not.toBe(CATEGORY.FLUSH);
    expect(categoryOf(score)).toBe(CATEGORY.TWO_PAIR);
  });

  it('does not play a royal flush from the board alone', () => {
    const hole = cards('2c 3d 4s 5c');
    const board = cards('Ah Kh Qh Jh Th');
    const score = evaluateOmahaHigh(hole, board);
    expect(categoryOf(score)).not.toBe(CATEGORY.STRAIGHT_FLUSH);
    expect(categoryOf(score)).not.toBe(CATEGORY.FLUSH);
    expect(categoryOf(score)).toBe(CATEGORY.HIGH_CARD);
  });

  it('rejects invalid hole and board sizes', () => {
    expect(() => evaluateOmahaHigh(cards('As Ks Qs Js 9s'), cards('2c 3c 4c'))).toThrow();
    expect(() => evaluateOmahaHigh(cards('As Ks Qs Js'), cards('2c 3c'))).toThrow();
  });
});

describe('Omaha A-5 low evaluation', () => {
  it('makes the wheel and ranks it above a six-low', () => {
    const board = cards('3h 4s 5d Kd 9c');
    const wheel = evaluateOmahaLow(cards('As 2d Kc Qc'), board);
    const six = evaluateOmahaLow(cards('As 6d Kc Qc'), board);
    expect(wheel).toBeGreaterThan(0);
    expect(six).toBeGreaterThan(0);
    expect(wheel).toBeGreaterThan(six);
  });

  it('enforces the 8-or-better boundary', () => {
    const hole = cards('As 2d Kc Qc');
    expect(evaluateOmahaLow(hole, cards('3h 4s 8d Kd 9c'))).toBeGreaterThan(0);
    expect(evaluateOmahaLow(hole, cards('3h 4s 9d Kd 9c'))).toBe(0);
  });

  it('uses the best 2+3 low under counterfeiting', () => {
    const score = evaluateOmahaLow(cards('As 6d 9c 9h'), cards('2c 3d 4h 5s Kc'));
    const expected = (7 << 16) | (6 << 12) | (5 << 8) | (4 << 4) | 2;
    expect(score).toBe(expected);
  });

  it('rejects board-only lows', () => {
    expect(evaluateOmahaLow(cards('Ks Qd Jc Th'), cards('Ac 2d 3h 4s 8c'))).toBe(0);
  });

  it('rejects paired low ranks', () => {
    expect(evaluateOmahaLow(cards('As 6d Kc Qc'), cards('2c 2d 2h 2s 3c'))).toBe(0);
  });

  it('returns zero when every legal low contains a nine or higher', () => {
    expect(evaluateOmahaLow(cards('As 2d Kc Qc'), cards('9h 9s Td Jd Qd'))).toBe(0);
  });
});
