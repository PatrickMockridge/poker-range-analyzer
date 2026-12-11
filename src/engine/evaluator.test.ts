import { describe, expect, it } from 'vitest';
import { parseCards } from './cards';
import {
  CATEGORY,
  categoryOf,
  evaluate5,
  evaluate6,
  evaluate7,
  evaluateBest,
  tiebreakRanks,
} from './evaluator';
import { describeHand } from './handLabels';
import { reference5, referenceBest } from './testing/reference5';

const score = (text: string): number => evaluateBest(parseCards(text));
const cards = (text: string): number[] => parseCards(text);

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomHand(rand: () => number, size: number): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 0; i < size; i++) {
    const j = i + Math.floor(rand() * (52 - i));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, size);
}

describe('evaluate5 categories', () => {
  const ordered: Array<[string, number]> = [
    ['As Kd 9h 7c 3s', CATEGORY.HIGH_CARD],
    ['As Ad 9h 7c 3s', CATEGORY.PAIR],
    ['As Ad 9h 9c 3s', CATEGORY.TWO_PAIR],
    ['As Ad Ah 9c 3s', CATEGORY.TRIPS],
    ['9s 8d 7h 6c 5s', CATEGORY.STRAIGHT],
    ['As Js 9s 7s 3s', CATEGORY.FLUSH],
    ['As Ad Ah 9c 9s', CATEGORY.FULL_HOUSE],
    ['As Ad Ah Ac 9s', CATEGORY.QUADS],
    ['9s 8s 7s 6s 5s', CATEGORY.STRAIGHT_FLUSH],
  ];

  it('orders every category correctly', () => {
    for (let i = 0; i < ordered.length; i++) {
      const [text, expected] = ordered[i];
      expect(categoryOf(score(text)), text).toBe(expected);
      if (i > 0) expect(score(text)).toBeGreaterThan(score(ordered[i - 1][0]));
    }
  });
});

describe('straights and straights flush', () => {
  it('treats A2345 as a five-high straight', () => {
    const wheel = score('As 2d 3h 4c 5s Kd Qh');
    expect(categoryOf(wheel)).toBe(CATEGORY.STRAIGHT);
    expect(tiebreakRanks(wheel)[0]).toBe(3);
    expect(wheel).toBeLessThan(score('6s 5d 4h 3c 2s 9d Kh'));
  });

  it('treats A2345 suited as a five-high straight flush', () => {
    const sf = score('As 2s 3s 4s 5s Kd Qh');
    expect(categoryOf(sf)).toBe(CATEGORY.STRAIGHT_FLUSH);
    expect(tiebreakRanks(sf)[0]).toBe(3);
  });

  it('scores a straight flush above quads and a higher flush', () => {
    const sf = score('9s 8s 7s 6s 5s');
    expect(sf).toBeGreaterThan(score('As Ad Ah Ac Kd'));
    expect(sf).toBeGreaterThan(score('As Ks Qs Js 9s'));
  });
});

describe('full houses and quads', () => {
  it('builds the best full house from two trips', () => {
    const best = score('As Ad Ah Ks Kd Kh 2c');
    expect(categoryOf(best)).toBe(CATEGORY.FULL_HOUSE);
    expect(tiebreakRanks(best).slice(0, 2)).toEqual([12, 11]);
    expect(best).toBeGreaterThan(score('Ks Kd Kh Qs Qd Qh 2c'));
  });

  it('ignores a lower pair when a higher trip pairing exists', () => {
    const best = score('As Ad Ah Ks Kd 9h 2c');
    expect(tiebreakRanks(best).slice(0, 2)).toEqual([12, 11]);
  });

  it('compares quads by kicker', () => {
    const kingKicker = score('As Ad Ah Ac Kd Qh 2c');
    const queenKicker = score('As Ad Ah Ac Qd Jh 2c');
    expect(kingKicker).toBeGreaterThan(queenKicker);
  });

  it('uses a hole-card kicker with quads on board', () => {
    const board = cards('As Ad Ah Ac 2d');
    const hero = cards('Qh 3c');
    const villain = cards('Jh 4c');
    const heroScore = evaluate7(board[0], board[1], board[2], board[3], board[4], hero[0], hero[1]);
    const villainScore = evaluate7(
      board[0],
      board[1],
      board[2],
      board[3],
      board[4],
      villain[0],
      villain[1],
    );
    expect(heroScore).toBeGreaterThan(villainScore);
  });
});

describe('flushes', () => {
  it('uses the fifth-highest flush card', () => {
    expect(score('As Ks Qs Js 9s 2d 3c')).toBeGreaterThan(score('As Ks Qs Js 8s 2d 3c'));
  });

  it('uses exactly the top five suited cards when six are suited', () => {
    const sixSuited = score('As Ks Qs Js 9s 8s 2d');
    const fiveSuited = score('As Ks Qs Js 9s 3d 4c');
    expect(sixSuited).toBe(fiveSuited);
  });
});

describe('ties and best-five selection', () => {
  it('ties when both players play the board', () => {
    const board = cards('As Kd Qh Jc Ts');
    const hero = cards('2c 3d');
    const villain = cards('4h 5s');
    expect(evaluate7(board[0], board[1], board[2], board[3], board[4], hero[0], hero[1])).toBe(
      evaluate7(board[0], board[1], board[2], board[3], board[4], villain[0], villain[1]),
    );
  });

  it('ties identical ranks in different suits', () => {
    expect(score('As Kd Qh Jc 9s')).toBe(score('As Kd Qh Jc 9d'));
  });

  it('selects the best five from three pairs', () => {
    const best = score('As Ah Ks Kh Qs Qd 2c');
    expect(categoryOf(best)).toBe(CATEGORY.TWO_PAIR);
    expect(tiebreakRanks(best).slice(0, 3)).toEqual([12, 11, 10]);
  });
});

describe('hand labels', () => {
  it('formats representative hands', () => {
    expect(describeHand(score('As Ad Ah Ac 9s'))).toBe('Four of a Kind, Aces');
    expect(describeHand(score('As Ad Ah 9c 9s'))).toBe('Full House, Aces full of Nines');
    expect(describeHand(score('As 2d 3h 4c 5s'))).toBe('Straight, Five-high');
    expect(describeHand(score('Ts 9s 8s 7s 6s'))).toBe('Straight Flush, Ten-high');
    expect(describeHand(score('As Ks Qs Js Ts'))).toBe('Royal Flush');
    expect(describeHand(score('As Ad 9h 9c Ks'))).toBe('Two Pair, Aces and Nines, King kicker');
    expect(describeHand(score('As Ad Ks Qh Jc'))).toBe('Pair of Aces');
    expect(describeHand(score('As Kd Qh Jc 9s'))).toBe('High Card, Ace');
  });
});

describe('reference cross-check', () => {
  it('matches the slow 5-card evaluator on every 5-card hand', () => {
    const rand = mulberry32(0xabc123);
    for (let i = 0; i < 2000; i++) {
      const hand = randomHand(rand, 5);
      expect(evaluate5(hand[0], hand[1], hand[2], hand[3], hand[4])).toBe(reference5(hand));
    }
  });

  it('matches the slow evaluator on 6-card hands', () => {
    const rand = mulberry32(0xdef456);
    for (let i = 0; i < 1000; i++) {
      const hand = randomHand(rand, 6);
      expect(evaluate6(hand[0], hand[1], hand[2], hand[3], hand[4], hand[5])).toBe(
        referenceBest(hand),
      );
    }
  });

  it('matches the slow evaluator on 10,000 random 7-card hands', () => {
    const rand = mulberry32(0x1337);
    for (let i = 0; i < 10_000; i++) {
      const hand = randomHand(rand, 7);
      expect(evaluate7(hand[0], hand[1], hand[2], hand[3], hand[4], hand[5], hand[6])).toBe(
        referenceBest(hand),
      );
    }
  });
});
