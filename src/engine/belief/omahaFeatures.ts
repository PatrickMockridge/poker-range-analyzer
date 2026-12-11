import { rankOf, suitOf, type Card } from '../cards';
import { classifyDrawShape, type StraightDrawKind } from '../draws';
import { CATEGORY, categoryOf, tiebreakRanks } from '../evaluator';
import { evaluateOmahaHigh, evaluateOmahaLow, LOW_NONE, lowRankValue } from '../evaluatorOmaha';
import { comboRank } from '../variant/combinadics';
import { getCore } from '../../wasm/core';
import { BUCKET, type Bucket } from './buckets';

export type OmahaHighBucket = 'value' | 'medium' | 'draw' | 'air';
export type OmahaLowBucket = 'made' | 'draw' | 'none';

export interface OmahaFeature {
  highScore: number;
  highCategory: number;
  highBucket: OmahaHighBucket;
  lowScore: number;
  lowBucket: OmahaLowBucket;
  twoWay: boolean;
  highDrawQuality: number;
  lowDrawQuality: number;
  /** Existing four-bucket policy bucket used by the shared profiles. */
  policyBucket: Bucket;
}

function straightQuality(kind: StraightDrawKind): number {
  if (kind === 'oesd') return 1;
  if (kind === 'double-gutshot') return 0.75;
  if (kind === 'gutshot') return 0.5;
  return 0;
}

function highDrawQuality(hole: readonly Card[], board: readonly Card[]): number {
  if (board.length === 0 || board.length >= 5) return 0;
  const pairs: Array<[number, number]> = [
    [0, 1],
    [0, 2],
    [0, 3],
    [1, 2],
    [1, 3],
    [2, 3],
  ];
  let best = 0;
  for (const [a, b] of pairs) {
    const shape = classifyDrawShape([hole[a], hole[b]], board);
    if (shape.flushDraw) best = Math.max(best, 1);
    best = Math.max(best, straightQuality(shape.straightDraw));
    if (shape.backdoorFlushDraw) best = Math.max(best, 0.25);
    if (shape.backdoorStraightDraw) best = Math.max(best, 0.2);
  }
  return best;
}

function distinctLowRanks(cards: readonly Card[]): Set<number> {
  const ranks = new Set<number>();
  for (const card of cards) {
    const rank = rankOf(card);
    if (lowRankValue(rank) > 0) ranks.add(rank);
  }
  return ranks;
}

function lowDrawQuality(hole: readonly Card[], board: readonly Card[]): number {
  if (board.length === 0) {
    const holeLows = distinctLowRanks(hole).size;
    return holeLows >= 2 ? Math.min(0.5, 0.2 * holeLows) : 0;
  }
  if (board.length >= 5) return 0;
  const holeLows = distinctLowRanks(hole).size;
  const boardLows = distinctLowRanks(board).size;
  if (holeLows < 2) return 0;
  const neededBoard = board.length === 3 ? 3 : 3;
  const future = 5 - board.length;
  if (boardLows + future < neededBoard) return 0;
  const quality = 0.35 + 0.15 * boardLows - (neededBoard - boardLows > future ? 0.1 : 0);
  return Math.max(0, Math.min(1, quality));
}

function preflopFeature(hole: readonly Card[]): OmahaFeature {
  const rankCounts = new Map<number, number>();
  for (const card of hole) {
    const rank = rankOf(card);
    rankCounts.set(rank, (rankCounts.get(rank) ?? 0) + 1);
  }
  const pairRanks = [...rankCounts.entries()].filter(([, count]) => count >= 2);
  const highRanks = hole.filter((card) => rankOf(card) >= 10).length;
  const suitCounts = [0, 0, 0, 0];
  for (const card of hole) suitCounts[suitOf(card)]++;
  const maxSuit = Math.max(...suitCounts);
  const distinct = [...rankCounts.keys()].sort((a, b) => b - a);
  let connected = 0;
  for (let i = 1; i < distinct.length; i++) if (distinct[i - 1] - distinct[i] <= 2) connected++;

  let highBucket: OmahaHighBucket = 'air';
  if (pairRanks.length >= 2) highBucket = 'value';
  else if (pairRanks.length === 1) {
    highBucket = pairRanks[0][0] >= 10 || highRanks >= 3 ? 'value' : 'medium';
  } else if (maxSuit >= 2 && highRanks >= 2) highBucket = 'draw';
  else if (connected >= 2 && highRanks >= 2) highBucket = 'draw';
  else if (maxSuit >= 3) highBucket = 'draw';

  const quality = Math.max(
    maxSuit >= 4 ? 0.85 : maxSuit >= 3 ? 0.65 : maxSuit >= 2 ? 0.4 : 0,
    connected >= 2 ? 0.45 : 0,
  );
  const lowLows = distinctLowRanks(hole).size;
  const lowBucket: OmahaLowBucket = lowLows >= 2 ? 'draw' : 'none';
  const lowQuality = lowLows >= 2 ? Math.min(0.6, 0.2 * lowLows) : 0;
  const twoWay = (highBucket === 'value' || highBucket === 'medium') && lowBucket !== 'none';

  return {
    highScore: 0,
    highCategory: CATEGORY.HIGH_CARD,
    highBucket,
    lowScore: LOW_NONE,
    lowBucket,
    twoWay,
    highDrawQuality: quality,
    lowDrawQuality: lowQuality,
    policyBucket: policyBucketOf({
      highBucket,
      lowBucket,
      twoWay,
      highDrawQuality: quality,
      lowDrawQuality: lowQuality,
    }),
  };
}

function policyBucketOf(input: {
  highBucket: OmahaHighBucket;
  lowBucket: OmahaLowBucket;
  twoWay: boolean;
  highDrawQuality: number;
  lowDrawQuality: number;
}): Bucket {
  if (input.highBucket === 'value') return BUCKET.VALUE;
  if (input.twoWay) return BUCKET.VALUE;
  if (input.lowBucket === 'made') return BUCKET.MEDIUM;
  if (input.highBucket === 'medium') return BUCKET.MEDIUM;
  if (input.highBucket === 'draw' || input.lowBucket === 'draw') {
    if (input.highDrawQuality >= 0.2 || input.lowDrawQuality >= 0.2) return BUCKET.DRAW;
  }
  return BUCKET.AIR;
}

export function omahaFeatureOf(hole: readonly Card[], board: readonly Card[]): OmahaFeature {
  if (hole.length !== 4) throw new Error('Omaha features need four hole cards');
  if (board.length !== 0 && (board.length < 3 || board.length > 5)) {
    throw new Error('Omaha features need a zero-, three-, four-, or five-card board');
  }
  if (board.length === 0) return preflopFeature(hole);

  const highScore = evaluateOmahaHigh(hole, board);
  const highCategory = categoryOf(highScore);
  const drawQuality = highDrawQuality(hole, board);
  let highBucket: OmahaHighBucket;
  if (highCategory >= CATEGORY.TWO_PAIR) {
    highBucket = 'value';
  } else if (highCategory === CATEGORY.PAIR) {
    const pairRank = tiebreakRanks(highScore)[0] ?? 0;
    const topBoard = Math.max(...board.map(rankOf));
    highBucket = pairRank >= topBoard || pairRank >= 10 ? 'value' : 'medium';
  } else if (drawQuality >= 0.2) {
    highBucket = 'draw';
  } else {
    highBucket = 'air';
  }

  const lowScore = evaluateOmahaLow(hole, board);
  const lowBucket: OmahaLowBucket =
    lowScore > LOW_NONE ? 'made' : lowDrawQuality(hole, board) > 0 ? 'draw' : 'none';
  const lowQuality = lowBucket === 'made' ? 0 : lowDrawQuality(hole, board);
  const twoWay = (highBucket === 'value' || highBucket === 'medium') && lowBucket !== 'none';

  return {
    highScore,
    highCategory,
    highBucket,
    lowScore,
    lowBucket,
    twoWay,
    highDrawQuality: drawQuality,
    lowDrawQuality: lowQuality,
    policyBucket: policyBucketOf({
      highBucket,
      lowBucket,
      twoWay,
      highDrawQuality: drawQuality,
      lowDrawQuality: lowQuality,
    }),
  };
}

function boardKeyOf(board: readonly Card[]): string {
  return [...board].sort((a, b) => a - b).join(',');
}

const HIGH_BUCKETS: OmahaHighBucket[] = ['value', 'medium', 'draw', 'air'];
const LOW_BUCKETS: OmahaLowBucket[] = ['made', 'draw', 'none'];

function decodeFeature(packet: Float64Array, offset: number): OmahaFeature {
  const highScore = packet[offset];
  const highCategory = packet[offset + 1];
  const highBucket = HIGH_BUCKETS[packet[offset + 2]] ?? 'air';
  const lowScore = packet[offset + 3];
  const lowBucket = LOW_BUCKETS[packet[offset + 4]] ?? 'none';
  const twoWay = packet[offset + 5] !== 0;
  const highDrawQuality = packet[offset + 6];
  const lowDrawQuality = packet[offset + 7];
  return {
    highScore,
    highCategory,
    highBucket,
    lowScore,
    lowBucket,
    twoWay,
    highDrawQuality,
    lowDrawQuality,
    policyBucket: packet[offset + 8] as Bucket,
  };
}

export class OmahaFeatureCache {
  private readonly boards = new Map<string, Map<number, OmahaFeature>>();
  private readonly limit: number;

  constructor(limit = 16) {
    this.limit = limit;
  }

  private boardMap(board: readonly Card[]): Map<number, OmahaFeature> {
    const key = boardKeyOf(board);
    let map = this.boards.get(key);
    if (!map) {
      map = new Map<number, OmahaFeature>();
      this.boards.set(key, map);
      if (this.boards.size > this.limit) {
        const first = this.boards.keys().next();
        if (!first.done) this.boards.delete(first.value);
      }
    }
    return map;
  }

  get(cards: readonly Card[], board: readonly Card[]): OmahaFeature {
    const map = this.boardMap(board);
    const comboId = comboRank(cards);
    const cached = map.get(comboId);
    if (cached) return cached;
    const feature = omahaFeatureOf(cards, board);
    map.set(comboId, feature);
    return feature;
  }

  /**
   * Fill missing combo features in one WASM call. The TypeScript path stays
   * lazy when the engine is unavailable so fallback behavior is unchanged.
   */
  prefetch(comboIds: Uint32Array, holeSize: number, board: readonly Card[]): void {
    const core = getCore();
    if (!core || holeSize !== 4) return;
    if (![0, 3, 4, 5].includes(board.length)) return;
    const map = this.boardMap(board);
    const missing: number[] = [];
    for (let i = 0; i < comboIds.length; i++) {
      if (!map.has(comboIds[i])) missing.push(comboIds[i]);
    }
    if (missing.length === 0) return;
    const packet = core.omaha_feature_packet(Uint32Array.from(missing), 4, Uint8Array.from(board));
    missing.forEach((comboId, index) => {
      map.set(comboId, decodeFeature(packet, index * 9));
    });
  }
}
