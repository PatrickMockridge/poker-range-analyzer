/** A card is an integer 0..51: rank * 4 + suit. */
export type Card = number;

export const RANK_CHARS = '23456789TJQKA';
export const SUIT_CHARS = 'cdhs';
export const SUIT_SYMBOLS = ['♣', '♦', '♥', '♠'] as const;

/** Rank numbers descending: A, K, Q, ..., 2. Used for the 13x13 grid. */
export const RANKS_DESC: readonly number[] = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

export const rankOf = (card: Card): number => card >> 2;
export const suitOf = (card: Card): number => card & 3;
export const makeCard = (rank: number, suit: number): Card => rank * 4 + suit;

export function parseCard(text: string): Card {
  const s = text.trim();
  let rankPart: string;
  let suitPart: string;
  if (s.length === 3 && s.slice(0, 2) === '10') {
    rankPart = 'T';
    suitPart = s[2];
  } else if (s.length === 2) {
    rankPart = s[0];
    suitPart = s[1];
  } else {
    throw new Error(`Invalid card: "${text}"`);
  }
  const rank = RANK_CHARS.indexOf(rankPart.toUpperCase());
  const suit = SUIT_CHARS.indexOf(suitPart.toLowerCase());
  if (rank < 0 || suit < 0) throw new Error(`Invalid card: "${text}"`);
  return makeCard(rank, suit);
}

export const formatCard = (card: Card): string =>
  RANK_CHARS[rankOf(card)] + SUIT_CHARS[suitOf(card)];

export function parseCards(text: string): Card[] {
  return text
    .split(/[\s,]+/)
    .filter(Boolean)
    .map(parseCard);
}

export const cardRankChar = (card: Card): string => RANK_CHARS[rankOf(card)];
export const cardSuitIndex = (card: Card): number => suitOf(card);

// ---------------------------------------------------------------------------
// Range class encoding: 169 classes = 13 pairs + 78 suited + 78 offsuit.
// Pair:     id = rank (0..12)
// Non-pair: idx = hi * (hi - 1) / 2 + lo, suited = 13 + idx, offsuit = 91 + idx
// ---------------------------------------------------------------------------

export const CLASS_COUNT = 169;

export function classIdFromRanks(hi: number, lo: number, suited: boolean): number {
  if (hi === lo) return hi;
  const idx = (hi * (hi - 1)) / 2 + lo;
  return suited ? 13 + idx : 91 + idx;
}

export const classId = classIdFromRanks;

export function getClassRanks(id: number): {
  hi: number;
  lo: number;
  suited: boolean;
  pair: boolean;
} {
  if (id < 13) return { hi: id, lo: id, suited: false, pair: true };
  const suited = id < 91;
  const idx = suited ? id - 13 : id - 91;
  // Find hi with hi*(hi-1)/2 <= idx < hi*(hi+1)/2
  let hi = 1;
  while (((hi + 1) * hi) / 2 <= idx) hi++;
  const lo = idx - (hi * (hi - 1)) / 2;
  return { hi, lo, suited, pair: false };
}

export function comboClassId(a: Card, b: Card): number {
  const ra = rankOf(a);
  const rb = rankOf(b);
  const hi = ra > rb ? ra : rb;
  const lo = ra > rb ? rb : ra;
  return classIdFromRanks(hi, lo, suitOf(a) === suitOf(b));
}

export function classComboCount(id: number): number {
  if (id < 13) return 6;
  return id < 91 ? 4 : 12;
}

// ---------------------------------------------------------------------------
// All 1326 two-card combos, with class id and dead-card masks.
// ---------------------------------------------------------------------------

export const COMBO_COUNT = 1326;

const comboList: Array<[Card, Card]> = [];
for (let a = 0; a < 52; a++) {
  for (let b = a + 1; b < 52; b++) comboList.push([a, b]);
}

export const COMBO_CARDS: ReadonlyArray<readonly [Card, Card]> = comboList;

/** Index of the unordered two-card combo in COMBO_CARDS. */
export function comboIndexOf(a: Card, b: Card): number {
  if (a === b) throw new Error('A combo needs two distinct cards');
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  let index = 0;
  for (let x = 0; x < lo; x++) index += 51 - x;
  return index + (hi - lo - 1);
}

export const COMBO_CLASS = new Uint16Array(COMBO_COUNT);
export const COMBO_MASK_LO = new Uint32Array(COMBO_COUNT);
export const COMBO_MASK_HI = new Uint32Array(COMBO_COUNT);

for (let i = 0; i < COMBO_COUNT; i++) {
  const [a, b] = comboList[i];
  COMBO_CLASS[i] = comboClassId(a, b);
  let lo = 0;
  let hi = 0;
  if (a < 32) lo |= 1 << a;
  else hi |= 1 << (a - 32);
  if (b < 32) lo |= 1 << b;
  else hi |= 1 << (b - 32);
  COMBO_MASK_LO[i] = lo >>> 0;
  COMBO_MASK_HI[i] = hi >>> 0;
}
