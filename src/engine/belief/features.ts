import { COMBO_CARDS, COMBO_CLASS, COMBO_COUNT, rankOf, type Card } from '../cards';
import { classifyDrawShape, type StraightDrawKind } from '../draws';
import { categoryOf, evaluateBest } from '../evaluator';
import { UsedCards } from '../sampling';
import { getCore } from '../../wasm/core';
import { BUCKET, bucketForPostflop, type Bucket } from './buckets';
import { preflopBucket, preflopPercentile } from './preflopStrength';

export const DRAW_FLAG = {
  FLUSH: 1,
  OESD: 2,
  GUTSHOT: 4,
  DOUBLE_GUTSHOT: 8,
  BACKDOOR_FLUSH: 16,
  BACKDOOR_STRAIGHT: 32,
} as const;

export interface ComboFeatureTable {
  boardKey: string;
  board: Card[];
  /** 0 when the combo shares a card with the board (cannot be held). */
  valid: Uint8Array;
  category: Uint8Array;
  /** 0..1: made-hand rank among valid combos on this board (heuristic preflop). */
  percentile: Float32Array;
  bucket: Uint8Array;
  drawFlags: Uint8Array;
  overcards: Uint8Array;
  score: Float64Array;
}

const strongDrawFlags =
  DRAW_FLAG.FLUSH | DRAW_FLAG.OESD | DRAW_FLAG.GUTSHOT | DRAW_FLAG.DOUBLE_GUTSHOT;

function straightFlag(kind: StraightDrawKind): number {
  if (kind === 'oesd') return DRAW_FLAG.OESD;
  if (kind === 'gutshot') return DRAW_FLAG.GUTSHOT;
  if (kind === 'double-gutshot') return DRAW_FLAG.DOUBLE_GUTSHOT;
  return 0;
}

function boardKeyOf(board: readonly Card[]): string {
  return [...board].sort((a, b) => a - b).join(',');
}

export function buildFeatureTable(board: readonly Card[]): ComboFeatureTable {
  const boardKey = boardKeyOf(board);
  const valid = new Uint8Array(COMBO_COUNT);
  const category = new Uint8Array(COMBO_COUNT);
  const percentile = new Float32Array(COMBO_COUNT);
  const bucket = new Uint8Array(COMBO_COUNT).fill(BUCKET.AIR);
  const drawFlags = new Uint8Array(COMBO_COUNT);
  const overcards = new Uint8Array(COMBO_COUNT);
  const score = new Float64Array(COMBO_COUNT);

  if (board.length === 0) {
    for (let combo = 0; combo < COMBO_COUNT; combo++) {
      const [a, b] = COMBO_CARDS[combo];
      const classId = COMBO_CLASS[combo];
      valid[combo] = 1;
      category[combo] = rankOf(a) === rankOf(b) ? 1 : 0;
      percentile[combo] = preflopPercentile(classId);
      bucket[combo] = preflopBucket(classId);
      score[combo] = percentile[combo];
    }
    return {
      boardKey,
      board: [],
      valid,
      category,
      percentile,
      bucket,
      drawFlags,
      overcards,
      score,
    };
  }

  const used = new UsedCards();
  for (const card of board) used.add(card);

  const validCombos: number[] = [];
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    if (!used.allows(combo)) continue;
    valid[combo] = 1;
    validCombos.push(combo);
    const [a, b] = COMBO_CARDS[combo];
    const handScore = evaluateBest([a, b, ...board]);
    score[combo] = handScore;
    category[combo] = categoryOf(handScore);
    const shape = classifyDrawShape([a, b], board);
    let flags = 0;
    if (shape.flushDraw) flags |= DRAW_FLAG.FLUSH;
    flags |= straightFlag(shape.straightDraw);
    if (shape.backdoorFlushDraw) flags |= DRAW_FLAG.BACKDOOR_FLUSH;
    if (shape.backdoorStraightDraw) flags |= DRAW_FLAG.BACKDOOR_STRAIGHT;
    drawFlags[combo] = flags;
    overcards[combo] = shape.overcards.length;
  }

  validCombos.sort((a, b) => score[b] - score[a] || a - b);
  const denominator = Math.max(1, validCombos.length - 1);
  for (let rank = 0; rank < validCombos.length; rank++) {
    const combo = validCombos[rank];
    percentile[combo] = 1 - rank / denominator;
    const strongDraw = (drawFlags[combo] & strongDrawFlags) !== 0;
    bucket[combo] = bucketForPostflop(category[combo], percentile[combo], strongDraw);
  }

  return {
    boardKey,
    board: board.slice(),
    valid,
    category,
    percentile,
    bucket,
    drawFlags,
    overcards,
    score,
  };
}

const TABLE_LENGTH = COMBO_COUNT;

function decodeFeatureTable(board: readonly Card[], packet: Float64Array): ComboFeatureTable {
  const stride = TABLE_LENGTH;
  const valid = new Uint8Array(TABLE_LENGTH);
  const category = new Uint8Array(TABLE_LENGTH);
  const percentile = new Float32Array(TABLE_LENGTH);
  const bucket = new Uint8Array(TABLE_LENGTH);
  const drawFlags = new Uint8Array(TABLE_LENGTH);
  const overcards = new Uint8Array(TABLE_LENGTH);
  const score = new Float64Array(TABLE_LENGTH);
  for (let index = 0; index < TABLE_LENGTH; index++) {
    valid[index] = packet[index];
    category[index] = packet[stride + index];
    percentile[index] = packet[stride * 2 + index];
    bucket[index] = packet[stride * 3 + index];
    drawFlags[index] = packet[stride * 4 + index];
    overcards[index] = packet[stride * 5 + index];
    score[index] = packet[stride * 6 + index];
  }
  return {
    boardKey: boardKeyOf(board),
    board: board.slice(),
    valid,
    category,
    percentile,
    bucket,
    drawFlags,
    overcards,
    score,
  };
}

export class BoardFeatureCache {
  private readonly cache = new Map<string, ComboFeatureTable>();
  private readonly limit: number;

  constructor(limit = 32) {
    this.limit = limit;
  }

  get(board: readonly Card[]): ComboFeatureTable {
    const key = boardKeyOf(board);
    const cached = this.cache.get(key);
    if (cached) return cached;
    const core = getCore();
    const table = core
      ? decodeFeatureTable(board, core.holdem_feature_packet(Uint8Array.from(board)))
      : buildFeatureTable(board);
    this.cache.set(key, table);
    if (this.cache.size > this.limit) {
      const first = this.cache.keys().next();
      if (!first.done) this.cache.delete(first.value);
    }
    return table;
  }
}

export interface BlockerTable {
  /** Probability an opponent's hand shares a card with this combo, averaged. */
  vsOpponent: Float32Array;
  /** Same, restricted to opponent hands in the value bucket. */
  vsValue: Float32Array;
  perOpponent: Float32Array[];
}

function blockedProbabilities(
  belief: Float32Array,
  features: ComboFeatureTable,
  valueOnly: boolean,
): Float32Array {
  const out = new Float32Array(COMBO_COUNT);
  const cardMass = new Float64Array(52);
  let mass = 0;
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    const weight = belief[combo];
    if (weight <= 0) continue;
    if (valueOnly && features.bucket[combo] !== BUCKET.VALUE) continue;
    mass += weight;
    const [a, b] = COMBO_CARDS[combo];
    cardMass[a] += weight;
    cardMass[b] += weight;
  }
  if (mass <= 0) return out;

  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    const [a, b] = COMBO_CARDS[combo];
    const comboMass = valueOnly && features.bucket[combo] !== BUCKET.VALUE ? 0 : belief[combo];
    const blocked = (cardMass[a] + cardMass[b] - comboMass) / mass;
    out[combo] = Math.max(0, Math.min(1, blocked));
  }
  return out;
}

export function buildBlockerTable(
  opponentBeliefs: readonly Float32Array[],
  features: ComboFeatureTable,
): BlockerTable {
  const vsOpponent = new Float32Array(COMBO_COUNT);
  const vsValue = new Float32Array(COMBO_COUNT);
  const perOpponent: Float32Array[] = [];
  if (opponentBeliefs.length === 0) return { vsOpponent, vsValue, perOpponent };

  for (const belief of opponentBeliefs) {
    const all = blockedProbabilities(belief, features, false);
    const value = blockedProbabilities(belief, features, true);
    perOpponent.push(all);
    for (let i = 0; i < COMBO_COUNT; i++) {
      vsOpponent[i] += all[i];
      vsValue[i] += value[i];
    }
  }
  const n = opponentBeliefs.length;
  for (let i = 0; i < COMBO_COUNT; i++) {
    vsOpponent[i] /= n;
    vsValue[i] /= n;
  }
  return { vsOpponent, vsValue, perOpponent };
}

export function classBucketSummary(
  features: ComboFeatureTable,
  classWeights: readonly number[],
): Record<Bucket, number> {
  const totals: Record<Bucket, number> = {
    [BUCKET.VALUE]: 0,
    [BUCKET.MEDIUM]: 0,
    [BUCKET.DRAW]: 0,
    [BUCKET.AIR]: 0,
  };
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    const weight = classWeights[COMBO_CLASS[combo]] ?? 0;
    if (weight <= 0) continue;
    totals[features.bucket[combo] as Bucket] += weight;
  }
  return totals;
}
