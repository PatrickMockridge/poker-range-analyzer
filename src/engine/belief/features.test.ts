import { describe, expect, it } from 'vitest';
import { COMBO_COUNT, comboIndexOf, parseCard, parseCards } from '../cards';
import { CATEGORY } from '../evaluator';
import { BUCKET } from './buckets';
import { BoardFeatureCache, buildBlockerTable, DRAW_FLAG } from './features';

const combo = (a: string, b: string): number => comboIndexOf(parseCard(a), parseCard(b));

const beliefOf = (entries: Array<[string, string, number]>): Float32Array => {
  const belief = new Float32Array(COMBO_COUNT);
  for (const [a, b, weight] of entries) belief[combo(a, b)] = weight;
  return belief;
};

describe('board features', () => {
  const cache = new BoardFeatureCache();
  const board = parseCards('Ah Kd 7c');
  const table = cache.get(board);

  it('classifies made hands, draws, and air', () => {
    const aces = combo('Ac', 'Ad');
    expect(table.valid[aces]).toBe(1);
    expect(table.category[aces]).toBe(CATEGORY.TRIPS);
    expect(table.bucket[aces]).toBe(BUCKET.VALUE);

    const queenJack = combo('Qh', 'Jh');
    expect(table.category[queenJack]).toBe(CATEGORY.HIGH_CARD);
    expect(table.drawFlags[queenJack] & DRAW_FLAG.GUTSHOT).toBeTruthy();
    expect(table.bucket[queenJack]).toBe(BUCKET.DRAW);

    const air = combo('2d', '3d');
    expect(table.category[air]).toBe(CATEGORY.HIGH_CARD);
    expect(
      table.drawFlags[air] &
        (DRAW_FLAG.FLUSH | DRAW_FLAG.OESD | DRAW_FLAG.GUTSHOT | DRAW_FLAG.DOUBLE_GUTSHOT),
    ).toBe(0);
    expect(table.bucket[air]).toBe(BUCKET.AIR);

    expect(table.percentile[aces]).toBeGreaterThan(table.percentile[air]);
  });

  it('marks combos that share a board card as invalid', () => {
    expect(table.valid[combo('Ah', '2d')]).toBe(0);
    expect(table.bucket[combo('Ah', '2d')]).toBe(BUCKET.AIR);
  });

  it('detects flush draws on the flop', () => {
    const flushTable = cache.get(parseCards('Ah 7h 2c'));
    const nineEightHearts = combo('9h', '8h');
    expect(flushTable.drawFlags[nineEightHearts] & DRAW_FLAG.FLUSH).toBeTruthy();
    expect(flushTable.bucket[nineEightHearts]).toBe(BUCKET.DRAW);
  });

  it('does not count board-only straight draws', () => {
    const turnTable = cache.get(parseCards('9c 8d 7h 6s'));
    const aceKing = combo('Ah', 'Kh');
    expect(
      turnTable.drawFlags[aceKing] &
        (DRAW_FLAG.OESD | DRAW_FLAG.GUTSHOT | DRAW_FLAG.DOUBLE_GUTSHOT),
    ).toBe(0);
  });

  it('builds a preflop table from heuristic strength', () => {
    const preflop = cache.get([]);
    expect(preflop.category[combo('Ac', 'Ad')]).toBe(CATEGORY.PAIR);
    expect(preflop.bucket[combo('Ac', 'Ad')]).toBe(BUCKET.VALUE);
    expect(preflop.bucket[combo('7h', '2c')]).toBe(BUCKET.AIR);
    expect(preflop.drawFlags[combo('7h', '2c')]).toBe(0);
  });

  it('caches by board identity', () => {
    expect(cache.get(parseCards('7c Kd Ah'))).toBe(table);
    expect(cache.get(parseCards('Ah Kd 8c'))).not.toBe(table);
  });
});

describe('blocker table', () => {
  const features = new BoardFeatureCache().get(parseCards('Ah Kd 7c'));

  it('scores how often a combo blocks the opponent', () => {
    const opponent = beliefOf([['Ac', 'Ad', 100]]);
    const blockers = buildBlockerTable([opponent], features);
    expect(blockers.vsOpponent[combo('Ac', 'Kc')]).toBeCloseTo(1, 9);
    expect(blockers.vsOpponent[combo('Kc', 'Qc')]).toBeCloseTo(0, 9);
    expect(blockers.vsValue[combo('Ac', 'Kc')]).toBeCloseTo(1, 9);
  });

  it('separates value blockers from air blockers', () => {
    const opponent = beliefOf([
      ['Ac', 'Ad', 100], // trips: value
      ['2c', '3c', 100], // air
    ]);
    const blockers = buildBlockerTable([opponent], features);

    // Blocks only the air combo: half the opponent mass, none of the value mass.
    expect(blockers.vsOpponent[combo('2c', '4c')]).toBeCloseTo(0.5, 9);
    expect(blockers.vsValue[combo('2c', '4c')]).toBeCloseTo(0, 9);

    // Blocks the value ace: all value mass, half the total mass.
    expect(blockers.vsValue[combo('Ac', '4c')]).toBeCloseTo(1, 9);
    expect(blockers.vsOpponent[combo('Ac', '4c')]).toBeCloseTo(0.5, 9);
  });

  it('averages across opponents', () => {
    const one = beliefOf([['Ac', 'Ad', 100]]);
    const two = beliefOf([['Kc', 'Qc', 100]]);
    const blockers = buildBlockerTable([one, two], features);
    expect(blockers.perOpponent).toHaveLength(2);
    expect(blockers.vsOpponent[combo('Ac', 'Kc')]).toBeCloseTo(1, 9);
  });
});
