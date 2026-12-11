import type { Card } from '../cards';

/** Maximum hole-card count in any supported variant (5-card draw). */
export const MAX_HOLE_CARDS = 5;

/** Binomial coefficients C(n, k) for n <= 52 and k <= 5. */
export const BINOMIAL: readonly (readonly number[])[] = (() => {
  const table: number[][] = Array.from({ length: 53 }, () => new Array<number>(6).fill(0));
  for (let n = 0; n <= 52; n++) {
    table[n][0] = 1;
    for (let k = 1; k <= Math.min(n, MAX_HOLE_CARDS); k++) {
      table[n][k] = (table[n - 1]?.[k - 1] ?? 0) + (table[n - 1]?.[k] ?? 0);
    }
  }
  return table;
})();

export const COMBO_COUNTS: readonly number[] = [1, 52, 1326, 22100, 270725, 2598960];

export function comboCountFor(holeSize: number): number {
  if (holeSize < 1 || holeSize > MAX_HOLE_CARDS) {
    throw new Error(`Unsupported hole card count: ${holeSize}`);
  }
  return COMBO_COUNTS[holeSize];
}

/**
 * Colexicographic rank of an unordered N-card combo. Cards may be supplied in
 * any order; the index is 0..C(52,N)-1.
 *
 *   rank = sum_i C(card_i, i + 1)
 */
export function comboRank(cards: readonly Card[]): number {
  const n = cards.length;
  if (n < 1 || n > MAX_HOLE_CARDS) throw new Error(`Unsupported combo size: ${n}`);
  const sorted = cards.slice().sort((a, b) => a - b);
  let rank = 0;
  for (let i = 0; i < n; i++) {
    const card = sorted[i];
    if (card < 0 || card > 51) throw new Error(`Invalid card: ${card}`);
    if (i > 0 && sorted[i - 1] === card) throw new Error('A combo needs distinct cards');
    rank += BINOMIAL[card][i + 1];
  }
  return rank;
}

/** Decode a combinadic id into `out[0..holeSize-1]`, ascending. */
export function comboUnrank(id: number, holeSize: number, out: Int32Array | number[]): void {
  if (holeSize < 1 || holeSize > MAX_HOLE_CARDS) {
    throw new Error(`Unsupported combo size: ${holeSize}`);
  }
  if (id < 0 || id >= comboCountFor(holeSize)) throw new Error(`Invalid combo id: ${id}`);
  let remaining = id;
  for (let i = holeSize; i >= 1; i--) {
    let card = i - 1;
    while (card + 1 <= 51 && BINOMIAL[card + 1][i] <= remaining) card++;
    out[i - 1] = card;
    remaining -= BINOMIAL[card][i];
  }
}

/** Cards of a combinadic id, ascending. Allocates; prefer comboUnrank in hot loops. */
export function comboCardsOf(id: number, holeSize: number): Card[] {
  const out = new Array<number>(holeSize);
  comboUnrank(id, holeSize, out);
  return out;
}

/** Two 32-bit masks for a set of cards (card < 32 in lo, else hi). */
export function cardMasks(cards: readonly Card[]): { lo: number; hi: number } {
  let lo = 0;
  let hi = 0;
  for (const card of cards) {
    if (card < 32) lo = (lo | (1 << card)) >>> 0;
    else hi = (hi | (1 << (card - 32))) >>> 0;
  }
  return { lo, hi };
}
