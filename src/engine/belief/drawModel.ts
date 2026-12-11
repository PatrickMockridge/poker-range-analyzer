import { rankOf, type Card } from '../cards';
import { CATEGORY } from '../evaluator';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { comboRank, comboUnrank } from '../variant/combinadics';
import { buildSparseSampler, fromWeightMap, sampleSparse } from '../variant/sparseRange';
import type { SparseBelief } from '../variant/types';
import { getCore } from '../../wasm/core';
import type { DrawFeature } from './drawFeatures';

const FLOOR = 0.002;

function baseDistribution(feature: DrawFeature): number[] {
  const weights = new Array<number>(6).fill(0);
  if (feature.category >= CATEGORY.STRAIGHT) {
    weights[0] = 0.85;
    weights[1] = 0.1;
    weights[2] = 0.03;
    weights[3] = 0.01;
    weights[4] = 0.005;
    weights[5] = 0.005;
  } else if (feature.category === CATEGORY.TRIPS) {
    weights[0] = 0.15;
    weights[1] = 0.2;
    weights[2] = 0.55;
    weights[3] = 0.05;
    weights[4] = 0.03;
    weights[5] = 0.02;
  } else if (feature.category === CATEGORY.TWO_PAIR) {
    weights[0] = 0.3;
    weights[1] = 0.6;
    weights[2] = 0.05;
    weights[3] = 0.03;
    weights[4] = 0.01;
    weights[5] = 0.01;
  } else if (feature.category === CATEGORY.PAIR) {
    if (feature.flushDraw || feature.straightDraw !== 'none') {
      weights[0] = 0.1;
      weights[1] = 0.55;
      weights[2] = 0.15;
      weights[3] = 0.15;
      weights[4] = 0.03;
      weights[5] = 0.02;
    } else {
      weights[0] = 0.1;
      weights[1] = 0.15;
      weights[2] = 0.2;
      weights[3] = 0.5;
      weights[4] = 0.03;
      weights[5] = 0.02;
    }
  } else if (feature.flushDraw) {
    weights[0] = 0.2;
    weights[1] = 0.75;
    weights[2] = 0.03;
    weights[3] = 0.01;
    weights[4] = 0.005;
    weights[5] = 0.005;
  } else if (feature.straightDraw !== 'none') {
    weights[0] = 0.2;
    weights[1] = 0.6;
    weights[2] = 0.1;
    weights[3] = 0.05;
    weights[4] = 0.03;
    weights[5] = 0.02;
  } else {
    weights[0] = 0.03;
    weights[1] = 0.05;
    weights[2] = 0.1;
    weights[3] = 0.3;
    weights[4] = 0.22;
    weights[5] = 0.3;
  }
  return weights;
}

/**
 * P(draw k | hand, tendency). `tendency` shifts mass toward drawing (positive)
 * or standing pat (negative). Every count keeps a small floor so the trust
 * update never assigns zero to a whole hand class.
 */
export function drawCountDistribution(feature: DrawFeature, tendency = 0): Float32Array {
  const weights = baseDistribution(feature);
  const shifted = new Array<number>(6);
  let total = 0;
  for (let k = 0; k <= 5; k++) {
    const value =
      weights[k] * Math.exp(Math.max(-1, Math.min(1, tendency)) * (k - 2.5) * 0.4) + FLOOR;
    shifted[k] = value;
    total += value;
  }
  const out = new Float32Array(6);
  for (let k = 0; k <= 5; k++) out[k] = shifted[k] / total;
  return out;
}

export function drawCountLikelihood(feature: DrawFeature, count: number, tendency = 0): number {
  const distribution = drawCountDistribution(feature, tendency);
  return distribution[Math.max(0, Math.min(5, count))] ?? FLOOR;
}

/** Cards to keep, ordered by priority, for a given public draw count. */
export function canonicalKeep(cards: readonly Card[], drawCount: number): Card[] {
  const keepCount = Math.max(0, Math.min(5, 5 - drawCount));
  if (keepCount === 0) return [];
  if (keepCount === 5) return cards.slice();

  const counts = new Map<number, number>();
  for (const card of cards) {
    const rank = rankOf(card);
    counts.set(rank, (counts.get(rank) ?? 0) + 1);
  }
  const groups = [...counts.entries()]
    .map(([rank, count]) => ({
      rank,
      count,
      cards: cards.filter((card) => rankOf(card) === rank),
    }))
    .sort((a, b) => b.count - a.count || b.rank - a.rank);

  let ordered: Card[];
  if ((groups[0]?.count ?? 0) >= 2) {
    ordered = groups.flatMap((group) => group.cards);
  } else {
    const suitCounts = [0, 0, 0, 0];
    for (const card of cards) suitCounts[card & 3]++;
    const flushSuit = suitCounts.findIndex((count) => count === 4);
    if (flushSuit >= 0) {
      const suited = cards.filter((card) => (card & 3) === flushSuit);
      const rest = cards.filter((card) => (card & 3) !== flushSuit);
      ordered = [...suited, ...rest];
    } else {
      const window = bestStraightWindow(cards);
      if (window) {
        const inWindow = cards.filter((card) => window.has(rankOf(card)));
        const rest = cards.filter((card) => !window.has(rankOf(card)));
        ordered = [...inWindow.sort((a, b) => rankOf(b) - rankOf(a)), ...rest];
      } else {
        ordered = cards.slice().sort((a, b) => rankOf(b) - rankOf(a));
      }
    }
  }
  return ordered.slice(0, keepCount);
}

function bestStraightWindow(cards: readonly Card[]): Set<number> | null {
  const mask = new Set(cards.map(rankOf));
  let best: Set<number> | null = null;
  let bestCount = 0;
  for (let high = 4; high <= 12; high++) {
    const window = new Set<number>();
    for (let rank = high - 4; rank <= high; rank++) window.add(rank);
    let count = 0;
    for (const rank of mask) if (window.has(rank)) count++;
    if (count > bestCount) {
      bestCount = count;
      best = window;
    }
  }
  const wheel = new Set<number>([12, 0, 1, 2, 3]);
  let wheelCount = 0;
  for (const rank of mask) if (wheel.has(rank)) wheelCount++;
  if (wheelCount > bestCount) {
    bestCount = wheelCount;
    best = wheel;
  }
  return bestCount >= 4 ? best : null;
}

/** Discards implied by a canonical keep for a draw count. */
export function canonicalDiscards(cards: readonly Card[], drawCount: number): Card[] {
  const keep = canonicalKeep(cards, drawCount);
  const keepSet = new Set(keep);
  return cards.filter((card) => !keepSet.has(card));
}

/**
 * Draw replacements for one hand, mutating `used` with discards and new cards.
 * Returns the final five-card hand.
 */
export function simulateFinalHand(
  cards: readonly Card[],
  drawCount: number,
  used: UsedCards,
  rng: Rng,
): Card[] {
  const keep = canonicalKeep(cards, drawCount);
  for (const card of cards) used.add(card);
  const final = keep.slice();
  for (let i = 0; i < drawCount; i++) {
    let card = rng.nextInt(52);
    let attempts = 0;
    while (used.has(card) && attempts++ < 200) card = rng.nextInt(52);
    if (used.has(card)) break;
    used.add(card);
    final.push(card);
  }
  return final.slice(0, 5);
}

/**
 * Approximate post-draw belief: sample pre-draw hands, apply the canonical keep
 * for the public draw count, sample hidden replacements, and renormalize the
 * resulting final hands. This is explicitly Monte Carlo, not exact.
 */
export function buildPostDrawBelief(
  preDraw: SparseBelief,
  drawCount: number,
  dead: UsedCards,
  samples: number,
  rng: Rng,
): SparseBelief {
  if (preDraw.holeSize !== 5) throw new Error('Post-draw beliefs need five-card hands');
  const core = getCore();
  if (core) {
    const packet = core.build_post_draw(
      preDraw.comboIds,
      preDraw.weights,
      drawCount,
      dead.lo,
      dead.hi,
      samples,
      rng.seed,
    );
    const count = packet[0];
    const comboIds = new Uint32Array(count);
    const weights = new Float32Array(count);
    for (let index = 0; index < count; index++) {
      comboIds[index] = packet[1 + index];
      weights[index] = packet[1 + count + index];
    }
    return { holeSize: 5, comboIds, weights };
  }
  const counts = new Map<number, number>();
  const drawSampler = buildSparseSampler(preDraw);
  const used = new UsedCards();
  const buffer = new Int32Array(5);
  for (let sample = 0; sample < samples; sample++) {
    used.lo = dead.lo;
    used.hi = dead.hi;
    const combo = sampleSparse(rng, drawSampler, used);
    if (combo < 0) continue;
    comboUnrank(combo, 5, buffer);
    const cards = Array.from(buffer);
    const final = simulateFinalHand(cards, drawCount, used, rng);
    if (final.length !== 5) continue;
    const id = comboRank(final);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let maxCount = 0;
  for (const count of counts.values()) if (count > maxCount) maxCount = count;
  if (maxCount === 0)
    return { holeSize: 5, comboIds: new Uint32Array(0), weights: new Float32Array(0) };
  const weights = new Map<number, number>();
  for (const [id, count] of counts) weights.set(id, (100 * count) / maxCount);
  return fromWeightMap(5, weights);
}
