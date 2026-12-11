import type { Card } from './cards';
import { STRAIGHT_HIGH } from './evaluatorTables';

/**
 * Hand categories, ascending. Score = (category << 20) | five 4-bit tiebreak
 * ranks, so scores compare directly with > / <.
 */
export const CATEGORY = {
  HIGH_CARD: 0,
  PAIR: 1,
  TWO_PAIR: 2,
  TRIPS: 3,
  STRAIGHT: 4,
  FLUSH: 5,
  FULL_HOUSE: 6,
  QUADS: 7,
  STRAIGHT_FLUSH: 8,
} as const;

// Module-scope scratch. Evaluation is synchronous and non-reentrant, so this
// avoids per-call allocation in the Monte Carlo hot path.
const rankCounts = new Int8Array(13);
const suitCounts = new Int8Array(4);
const suitMasks = new Int32Array(4);
const topRanks = new Int8Array(5);
let rankMask = 0;

function reset(): void {
  rankCounts.fill(0);
  suitCounts.fill(0);
  suitMasks.fill(0);
  rankMask = 0;
}

function addCard(card: Card): void {
  const r = card >> 2;
  const s = card & 3;
  rankCounts[r]++;
  suitCounts[s]++;
  suitMasks[s] |= 1 << r;
  rankMask |= 1 << r;
}

const pack = (cat: number, r0: number, r1: number, r2: number, r3: number, r4: number): number =>
  (cat << 20) | (r0 << 16) | (r1 << 12) | (r2 << 8) | (r3 << 4) | r4;

function fillTop5(mask: number): void {
  let n = 0;
  for (let r = 12; r >= 0 && n < 5; r--) {
    if (mask & (1 << r)) topRanks[n++] = r;
  }
  while (n < 5) topRanks[n++] = 0;
}

function score(): number {
  let flushSuit = -1;
  for (let s = 0; s < 4; s++) {
    if (suitCounts[s] >= 5) {
      flushSuit = s;
      break;
    }
  }

  if (flushSuit >= 0) {
    const sh = STRAIGHT_HIGH[suitMasks[flushSuit]];
    if (sh !== 0) return pack(CATEGORY.STRAIGHT_FLUSH, sh - 1, 0, 0, 0, 0);
  }

  let quad = -1;
  let trip1 = -1;
  for (let r = 12; r >= 0; r--) {
    const c = rankCounts[r];
    if (c === 4) {
      quad = r;
      break;
    }
    if (c === 3 && trip1 < 0) trip1 = r;
  }

  if (quad >= 0) {
    let kicker = 0;
    for (let r = 12; r >= 0; r--) {
      if (r !== quad && rankCounts[r] > 0) {
        kicker = r;
        break;
      }
    }
    return pack(CATEGORY.QUADS, quad, kicker, 0, 0, 0);
  }

  if (trip1 >= 0) {
    let pairForHouse = -1;
    for (let r = 12; r >= 0; r--) {
      if (r !== trip1 && rankCounts[r] >= 2) {
        pairForHouse = r;
        break;
      }
    }
    if (pairForHouse >= 0) {
      return pack(CATEGORY.FULL_HOUSE, trip1, pairForHouse, 0, 0, 0);
    }
  }

  if (flushSuit >= 0) {
    fillTop5(suitMasks[flushSuit]);
    return pack(CATEGORY.FLUSH, topRanks[0], topRanks[1], topRanks[2], topRanks[3], topRanks[4]);
  }

  const sh = STRAIGHT_HIGH[rankMask];
  if (sh !== 0) return pack(CATEGORY.STRAIGHT, sh - 1, 0, 0, 0, 0);

  if (trip1 >= 0) {
    let k1 = 0;
    let k2 = 0;
    let found = 0;
    for (let r = 12; r >= 0 && found < 2; r--) {
      if (r !== trip1 && rankCounts[r] > 0) {
        if (found === 0) k1 = r;
        else k2 = r;
        found++;
      }
    }
    return pack(CATEGORY.TRIPS, trip1, k1, k2, 0, 0);
  }

  let pair1 = -1;
  let pair2 = -1;
  for (let r = 12; r >= 0; r--) {
    if (rankCounts[r] === 2) {
      if (pair1 < 0) pair1 = r;
      else if (pair2 < 0) pair2 = r;
    }
  }

  if (pair1 >= 0) {
    if (pair2 >= 0) {
      let kicker = 0;
      for (let r = 12; r >= 0; r--) {
        if (r !== pair1 && r !== pair2 && rankCounts[r] > 0) {
          kicker = r;
          break;
        }
      }
      return pack(CATEGORY.TWO_PAIR, pair1, pair2, kicker, 0, 0);
    }
    let k1 = 0;
    let k2 = 0;
    let k3 = 0;
    let found = 0;
    for (let r = 12; r >= 0 && found < 3; r--) {
      if (r !== pair1 && rankCounts[r] > 0) {
        if (found === 0) k1 = r;
        else if (found === 1) k2 = r;
        else k3 = r;
        found++;
      }
    }
    return pack(CATEGORY.PAIR, pair1, k1, k2, k3, 0);
  }

  fillTop5(rankMask);
  return pack(CATEGORY.HIGH_CARD, topRanks[0], topRanks[1], topRanks[2], topRanks[3], topRanks[4]);
}

export function evaluate5(a: Card, b: Card, c: Card, d: Card, e: Card): number {
  reset();
  addCard(a);
  addCard(b);
  addCard(c);
  addCard(d);
  addCard(e);
  return score();
}

export function evaluate6(a: Card, b: Card, c: Card, d: Card, e: Card, f: Card): number {
  reset();
  addCard(a);
  addCard(b);
  addCard(c);
  addCard(d);
  addCard(e);
  addCard(f);
  return score();
}

export function evaluate7(a: Card, b: Card, c: Card, d: Card, e: Card, f: Card, g: Card): number {
  reset();
  addCard(a);
  addCard(b);
  addCard(c);
  addCard(d);
  addCard(e);
  addCard(f);
  addCard(g);
  return score();
}

export function evaluateBest(cards: readonly Card[]): number {
  reset();
  for (let i = 0; i < cards.length; i++) addCard(cards[i]);
  return score();
}

export const categoryOf = (handScore: number): number => handScore >>> 20;

/** The five tiebreak ranks packed into a score, most significant first. */
export function tiebreakRanks(handScore: number): number[] {
  return [
    (handScore >> 16) & 0xf,
    (handScore >> 12) & 0xf,
    (handScore >> 8) & 0xf,
    (handScore >> 4) & 0xf,
    handScore & 0xf,
  ];
}
