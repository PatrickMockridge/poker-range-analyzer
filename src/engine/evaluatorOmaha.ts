import type { Card } from './cards';
import { evaluate5 } from './evaluator';

const HOLE_PAIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 2],
  [1, 3],
  [2, 3],
];

function triples(boardLength: number): ReadonlyArray<readonly [number, number, number]> {
  if (boardLength === 3) return [[0, 1, 2]];
  if (boardLength === 4) {
    return [
      [0, 1, 2],
      [0, 1, 3],
      [0, 2, 3],
      [1, 2, 3],
    ];
  }
  if (boardLength === 5) {
    return [
      [0, 1, 2],
      [0, 1, 3],
      [0, 1, 4],
      [0, 2, 3],
      [0, 2, 4],
      [0, 3, 4],
      [1, 2, 3],
      [1, 2, 4],
      [1, 3, 4],
      [2, 3, 4],
    ];
  }
  return [];
}

const TRIPLES: Readonly<Record<number, ReadonlyArray<readonly [number, number, number]>>> = {
  3: triples(3),
  4: triples(4),
  5: triples(5),
};

export const LOW_NONE = 0;

function lowValueOfRank(rank: number): number {
  if (rank === 12) return 1; // Ace is low
  if (rank <= 6) return rank + 2; // 2..8
  return 0; // 9, T, J, Q, K cannot be used
}

/**
 * Best Omaha high hand, using exactly two hole cards and three board cards.
 * The packed score matches the Hold'em evaluator, so direct comparisons and
 * hand labels work unchanged.
 */
export function evaluateOmahaHigh(hole: readonly Card[], board: readonly Card[]): number {
  if (hole.length !== 4) throw new Error('Omaha needs exactly four hole cards');
  if (board.length < 3 || board.length > 5) {
    throw new Error('Omaha high evaluation needs a three-, four-, or five-card board');
  }
  const boardTriples = TRIPLES[board.length];
  let best = 0;
  for (const [h0, h1] of HOLE_PAIRS) {
    for (const [b0, b1, b2] of boardTriples) {
      const score = evaluate5(hole[h0], hole[h1], board[b0], board[b1], board[b2]);
      if (score > best) best = score;
    }
  }
  return best;
}

/**
 * Best A-5 low hand, 8-or-better, using exactly two hole cards and three board
 * cards. Returns LOW_NONE (0) when no qualifying low exists.
 *
 * The packed score is ordered so that a higher value is a better low and the
 * wheel A2345 is maximal.
 */
export function evaluateOmahaLow(hole: readonly Card[], board: readonly Card[]): number {
  if (hole.length !== 4) throw new Error('Omaha needs exactly four hole cards');
  if (board.length < 3 || board.length > 5) {
    throw new Error('Omaha low evaluation needs a three-, four-, or five-card board');
  }
  const boardTriples = TRIPLES[board.length];
  let best = LOW_NONE;
  for (const [h0, h1] of HOLE_PAIRS) {
    for (const [b0, b1, b2] of boardTriples) {
      const values = [
        lowValueOfRank(hole[h0] >> 2),
        lowValueOfRank(hole[h1] >> 2),
        lowValueOfRank(board[b0] >> 2),
        lowValueOfRank(board[b1] >> 2),
        lowValueOfRank(board[b2] >> 2),
      ];
      if (values.some((value) => value === 0)) continue;
      const seen = [false, false, false, false, false, false, false, false, false];
      let paired = false;
      for (const value of values) {
        if (seen[value]) {
          paired = true;
          break;
        }
        seen[value] = true;
      }
      if (paired) continue;
      // Invert so lower lows rank higher; pack strongest first for lexical order.
      const strengths = values.map((value) => 8 - value).sort((a, b) => b - a);
      const score =
        (strengths[0] << 16) |
        (strengths[1] << 12) |
        (strengths[2] << 8) |
        (strengths[3] << 4) |
        strengths[4];
      if (score > best) best = score;
    }
  }
  return best;
}

export interface OmahaScore {
  high: number;
  low: number;
}

export function evaluateOmaha(hole: readonly Card[], board: readonly Card[]): OmahaScore {
  return {
    high: evaluateOmahaHigh(hole, board),
    low: evaluateOmahaLow(hole, board),
  };
}

/** Low value of a rank: A=1, 2..8, and 0 for ranks that cannot make an 8-low. */
export const lowRankValue = lowValueOfRank;
