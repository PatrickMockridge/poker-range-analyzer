import { rankOf, suitOf, type Card } from '../cards';
import { straightHigh } from '../evaluatorTables';
import { CATEGORY, categoryOf, evaluate5, tiebreakRanks } from '../evaluator';
import { comboRank } from '../variant/combinadics';
import { getCore } from '../../wasm/core';
import { BUCKET, type Bucket } from './buckets';

export type DrawStraightDraw = 'none' | 'gutshot' | 'oesd' | 'double-gutshot';

export interface DrawFeature {
  score: number;
  category: number;
  pairRank: number;
  tripsRank: number;
  maxSuit: number;
  flushDraw: boolean;
  straightDraw: DrawStraightDraw;
  drawQuality: number;
  highCards: number;
  /** Typical number of cards discarded with this hand shape. */
  drawCountHint: number;
  bucket: Bucket;
}

function straightDrawOf(cards: readonly Card[]): DrawStraightDraw {
  let mask = 0;
  for (const card of cards) mask |= 1 << rankOf(card);
  if (straightHigh(mask) >= 0) return 'none';
  const completing: number[] = [];
  for (let rank = 0; rank <= 12; rank++) {
    if ((mask & (1 << rank)) !== 0) continue;
    if (straightHigh(mask | (1 << rank)) >= 0) completing.push(rank);
  }
  if (completing.length === 1) return 'gutshot';
  if (completing.length >= 2) {
    return completing[completing.length - 1] - completing[0] === 5 ? 'oesd' : 'double-gutshot';
  }
  return 'none';
}

function qualityOf(flushDraw: boolean, straightDraw: DrawStraightDraw): number {
  if (flushDraw) return 1;
  if (straightDraw === 'oesd') return 0.9;
  if (straightDraw === 'double-gutshot') return 0.75;
  if (straightDraw === 'gutshot') return 0.5;
  return 0;
}

export function drawFeatureOf(cards: readonly Card[]): DrawFeature {
  if (cards.length !== 5) throw new Error('Draw features need exactly five cards');
  const score = evaluate5(cards[0], cards[1], cards[2], cards[3], cards[4]);
  const category = categoryOf(score);
  const ranks = tiebreakRanks(score);
  const pairRank = category === CATEGORY.PAIR ? (ranks[0] ?? -1) : -1;
  const tripsRank =
    category === CATEGORY.TRIPS || category === CATEGORY.FULL_HOUSE ? (ranks[0] ?? -1) : -1;

  const suitCounts = [0, 0, 0, 0];
  for (const card of cards) suitCounts[suitOf(card)]++;
  const maxSuit = Math.max(...suitCounts);
  const flushDraw = maxSuit === 4 && category !== CATEGORY.FLUSH;
  const straightDraw = straightDrawOf(cards);
  const drawQuality = qualityOf(flushDraw, straightDraw);
  const highCards = cards.filter((card) => rankOf(card) >= 10).length;

  let bucket: Bucket;
  if (category >= CATEGORY.STRAIGHT) bucket = BUCKET.VALUE;
  else if (category === CATEGORY.TRIPS || category === CATEGORY.TWO_PAIR) bucket = BUCKET.VALUE;
  else if (category === CATEGORY.PAIR) {
    bucket = pairRank >= 10 ? BUCKET.VALUE : BUCKET.MEDIUM;
  } else if (flushDraw || straightDraw !== 'none') {
    bucket = BUCKET.DRAW;
  } else {
    bucket = BUCKET.AIR;
  }

  let drawCountHint: number;
  if (category >= CATEGORY.STRAIGHT) drawCountHint = 0;
  else if (category === CATEGORY.TRIPS) drawCountHint = 2;
  else if (category === CATEGORY.TWO_PAIR) drawCountHint = 1;
  else if (category === CATEGORY.PAIR) drawCountHint = 3;
  else if (flushDraw || straightDraw !== 'none') drawCountHint = 1;
  else drawCountHint = highCards >= 3 ? 3 : 5;

  return {
    score,
    category,
    pairRank,
    tripsRank,
    maxSuit,
    flushDraw,
    straightDraw,
    drawQuality,
    highCards,
    drawCountHint,
    bucket,
  };
}

const STRAIGHT_DRAWS: DrawStraightDraw[] = ['none', 'gutshot', 'oesd', 'double-gutshot'];

function decodeFeature(packet: Float64Array, offset: number): DrawFeature {
  return {
    score: packet[offset],
    category: packet[offset + 1],
    pairRank: packet[offset + 2],
    tripsRank: packet[offset + 3],
    maxSuit: packet[offset + 4],
    flushDraw: packet[offset + 5] !== 0,
    straightDraw: STRAIGHT_DRAWS[packet[offset + 6]] ?? 'none',
    drawQuality: packet[offset + 7],
    highCards: packet[offset + 8],
    drawCountHint: packet[offset + 9],
    bucket: packet[offset + 10] as Bucket,
  };
}

export class DrawFeatureCache {
  private readonly cache = new Map<number, DrawFeature>();
  private readonly limit: number;

  constructor(limit = 500_000) {
    this.limit = limit;
  }

  get(cards: readonly Card[]): DrawFeature {
    const id = comboRank(cards);
    const cached = this.cache.get(id);
    if (cached) return cached;
    const feature = drawFeatureOf(cards);
    this.store(id, feature);
    return feature;
  }

  private store(id: number, feature: DrawFeature): void {
    this.cache.set(id, feature);
    if (this.cache.size > this.limit) {
      const first = this.cache.keys().next();
      if (!first.done) this.cache.delete(first.value);
    }
  }

  /** Batch-fill missing features with one WASM call. */
  prefetch(comboIds: Uint32Array, holeSize = 5): void {
    const core = getCore();
    if (!core || holeSize !== 5) return;
    const missing: number[] = [];
    for (let i = 0; i < comboIds.length; i++) {
      if (!this.cache.has(comboIds[i])) missing.push(comboIds[i]);
    }
    if (missing.length === 0) return;
    const packet = core.draw_feature_packet(Uint32Array.from(missing), 5);
    missing.forEach((id, index) => {
      this.store(id, decodeFeature(packet, index * 11));
    });
  }
}
