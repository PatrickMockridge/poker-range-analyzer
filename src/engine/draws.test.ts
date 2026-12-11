import { describe, expect, it } from 'vitest';
import { parseCard, parseCards } from './cards';
import { analyzeMadeHand, analyzeOutsVsField, detectDraws } from './draws';
import { parseRange } from './notation';

const hero = (text: string): [number, number] => {
  const cards = parseCards(text);
  return [cards[0], cards[1]];
};
const board = (text: string): number[] => parseCards(text);

describe('made-hand classification', () => {
  it('labels representative postflop hands', () => {
    expect(analyzeMadeHand(hero('Ah Kh'), board('Qh Jh 7c'))?.label).toBe('High Card, Ace');
    expect(analyzeMadeHand(hero('Qc Kd'), board('Qh Jh 7c'))?.label).toBe('Pair of Queens');
    expect(analyzeMadeHand(hero('Qc Jd'), board('Qh Jh 7c'))?.label).toBe(
      'Two Pair, Queens and Jacks, Seven kicker',
    );
    expect(analyzeMadeHand(hero('7h 7s'), board('Qh Qd 7c'))?.label).toBe(
      'Full House, Sevens full of Queens',
    );
    expect(analyzeMadeHand(hero('Th 6s'), board('9h 8h 7c'))?.label).toBe('Straight, Ten-high');
    expect(analyzeMadeHand(hero('Qh Jh'), board('Ah Kh 7h'))?.label).toBe('Flush, Ace-high');
    expect(analyzeMadeHand(hero('Qs 2d'), board('Qh Qd Qc'))?.label).toBe('Four of a Kind, Queens');
  });

  it('returns null preflop', () => {
    expect(analyzeMadeHand(hero('As Kd'), [])).toBeNull();
  });
});

describe('draw detection', () => {
  it('finds a flush draw plus a gutshot and deduplicates outs by card', () => {
    const report = detectDraws(hero('Ah Kh'), board('Qh Jh 7c'));
    expect(report.flushDraw).toBe(true);
    expect(report.flushOuts).toBe(9);
    expect(report.straightDraw).toBe('gutshot');
    expect(report.straightOuts).toBe(4);
    expect(report.overcardOuts).toBe(6);
    // 9 hearts + three non-heart tens + six overcards (A/K) = 18 distinct cards.
    expect(report.totalDistinctOuts).toBe(18);
    const tenOfHearts = report.outCards.find((out) => out.card === parseCard('Th'));
    expect(tenOfHearts?.tags).toEqual(expect.arrayContaining(['flush', 'straight', 'improvement']));
  });

  it('finds an open-ended straight draw', () => {
    const report = detectDraws(hero('9h 8h'), board('7c 6d 2s'));
    expect(report.straightDraw).toBe('oesd');
    expect(report.straightOuts).toBe(8);
    expect(report.flushDraw).toBe(false);
    expect(report.overcardOuts).toBe(6);
    expect(report.totalDistinctOuts).toBe(14);
  });

  it('finds a gutshot', () => {
    const report = detectDraws(hero('Th 6h'), board('9c 7d 2s'));
    expect(report.straightDraw).toBe('gutshot');
    expect(report.straightOuts).toBe(4);
    expect(report.overcardOuts).toBe(3);
    // Four eights, three remaining tens, and three remaining sixes (pairing hero) = 10.
    expect(report.totalDistinctOuts).toBe(10);
  });

  it('does not count a board-only straight draw as hero outs', () => {
    const report = detectDraws(hero('Ah Kh'), board('9c 8d 7h 6s'));
    expect(report.straightDraw).toBe('none');
    expect(report.straightOuts).toBe(0);
  });

  it('does not treat a board-only flush draw as a hero flush draw', () => {
    const report = detectDraws(hero('Qc Jd'), board('Ah Kh 7h'));
    expect(report.flushDraw).toBe(false);
    expect(report.straightDraw).toBe('gutshot');
    expect(report.straightOuts).toBe(4);
  });

  it('detects a backdoor flush draw on the flop', () => {
    const report = detectDraws(hero('Kh Qd'), board('Ah 7h 2c'));
    expect(report.flushDraw).toBe(false);
    expect(report.backdoorFlushDraw).toBe(true);
  });

  it('keeps a nine-out flush draw on a paired board', () => {
    const report = detectDraws(hero('Kh Qh'), board('Ah 7h 7c'));
    expect(report.flushDraw).toBe(true);
    expect(report.flushOuts).toBe(9);
  });

  it('reports no draws on the river', () => {
    const report = detectDraws(hero('Ah Kh'), board('Qh Jh 7c 2s 3d'));
    expect(report.flushDraw).toBe(false);
    expect(report.straightDraw).toBe('none');
    expect(report.totalDistinctOuts).toBe(0);
    expect(report.madeHand?.label).toBe('High Card, Ace');
  });
});

describe('outs vs field', () => {
  it('flags the flush-plus-straight turn card as an out', () => {
    const villains = [
      { label: 'Villain', weights: parseRange('22+,A2s+,K9s+,QTs+,JTs,T9s,98s').weights },
    ];
    const report = analyzeOutsVsField(hero('Ah Kh'), board('Qh Jh 7c'), villains, {
      seed: 123,
      maxEvaluations: 200_000,
    });
    expect(report.baseline).toBeGreaterThan(0);
    expect(report.baseline).toBeLessThan(1);
    const tenOfHearts = report.outs.find((out) => out.card === parseCard('Th'));
    expect(tenOfHearts).toBeDefined();
    expect(tenOfHearts!.delta).toBeGreaterThan(0);
    expect(tenOfHearts!.tags).toEqual(expect.arrayContaining(['flush', 'straight']));
  });
});
