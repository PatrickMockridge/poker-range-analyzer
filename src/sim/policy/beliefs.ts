import { BUCKET, type Bucket } from '../../engine/belief/buckets';
import { conditionHand } from '../../engine/belief/conditioning';
import { conditionDrawHand } from '../../engine/belief/conditioningDraw';
import { conditionVariantHand } from '../../engine/belief/conditioningVariant';
import { filterDead } from '../../engine/belief/comboRange';
import { buildBlockerTable, type ComboFeatureTable } from '../../engine/belief/features';
import { profileById } from '../../engine/belief/policy';
import { sparseBlockerScore, sparseCardMass } from '../../engine/belief/variantBlockers';
import { comboIndexOf } from '../../engine/cards';
import { UsedCards } from '../../engine/sampling';
import { comboCardsOf } from '../../engine/variant/combinadics';
import { filterSparseDead } from '../../engine/variant/sparseRange';
import type { SparseBelief } from '../../engine/variant/types';
import type { BeliefHoldem, BeliefSet, NpcInput } from './types';

function deadCards(input: NpcInput): UsedCards {
  const used = new UsedCards();
  for (const card of input.view.board) used.add(card);
  for (const card of input.ownHole) used.add(card);
  return used;
}

/**
 * Normalize per-combo belief weights into shares over the four strength buckets.
 *
 * Design: reads only the conditioned public belief and cached bucket table, so the share vector
 * is a deterministic projection of public information. Empty mass falls back to a uniform prior.
 *
 * @spec S-DET, L-PROJ
 */
export function bucketSharesHoldem(belief: Float32Array, features: ComboFeatureTable): number[] {
  const sums = [0, 0, 0, 0];
  let total = 0;
  for (let combo = 0; combo < belief.length; combo++) {
    const weight = belief[combo];
    if (weight <= 0) continue;
    const bucket = features.bucket[combo] as Bucket;
    sums[bucket] += weight;
    total += weight;
  }
  if (total <= 0) return [0.25, 0.25, 0.25, 0.25];
  return sums.map((value) => value / total);
}

/**
 * Normalize a sparse variant belief into bucket shares using a deterministic stride sample.
 *
 * Design: the stride derives from the combo count, so large ranges are projected with bounded
 * work without consuming RNG; only public belief data and public cards are read.
 *
 * @spec S-DET, L-PROJ
 */
export function bucketSharesSparse(
  belief: SparseBelief,
  board: readonly number[],
  variant: NpcInput['view']['variant'],
  caches: NpcInput['caches'],
  maxCombos = 1200,
): number[] {
  const count = belief.comboIds.length;
  if (count === 0) return [0.25, 0.25, 0.25, 0.25];
  const stride = Math.max(1, Math.ceil(count / maxCombos));
  const sums = [0, 0, 0, 0];
  let total = 0;
  for (let index = 0; index < count; index += stride) {
    const weight = belief.weights[index];
    if (weight <= 0) continue;
    const cards = comboCardsOf(belief.comboIds[index], belief.holeSize);
    let bucket: Bucket;
    if (variant === 'omaha-hilo') {
      bucket = caches.omaha.get(cards, board).policyBucket;
    } else {
      bucket = caches.draw.get(cards).bucket;
    }
    sums[bucket] += weight;
    total += weight;
  }
  if (total <= 0) return [0.25, 0.25, 0.25, 0.25];
  return sums.map((value) => value / total);
}

/**
 * Condition each live opponent's public action history into a range belief.
 *
 * Design: inputs are the public hand and replay plus the acting seat's own cards, never hidden
 * opponent cards; conditioning is deterministic per trust level, and any failure degrades to no
 * beliefs rather than throwing.
 *
 * @spec S-DET, L-PROJ
 */
export function buildOpponentBeliefs(input: NpcInput, mode: 'none' | 'full'): BeliefSet | null {
  if (mode === 'none') return null;
  const profiles = new Map(
    input.view.seats.map((seat) => [seat.profileId, profileById(seat.profileId)]),
  );
  const used = deadCards(input);
  try {
    if (input.view.variant === 'holdem') {
      const result = conditionHand({
        hand: input.publicHand,
        replay: input.publicReplay,
        profiles,
        featureCache: input.caches.features,
        trust: input.trust,
      });
      const opponents: BeliefHoldem[] = [];
      for (const timeline of result.seats) {
        if (timeline.seatId === input.seatId || timeline.folded) continue;
        const belief = filterDead(timeline.current, used);
        opponents.push({
          kind: 'holdem',
          seatId: timeline.seatId,
          belief,
          shares: bucketSharesHoldem(belief, input.caches.features.get(input.view.board)),
        });
      }
      return { variant: 'holdem', opponents };
    }
    if (input.view.variant === 'omaha-hilo') {
      const result = conditionVariantHand({
        hand: input.publicHand,
        replay: input.publicReplay,
        profiles,
        featureCache: input.caches.omaha,
        trust: input.trust,
      });
      const opponents = result.seats
        .filter((timeline) => timeline.seatId !== input.seatId && !timeline.folded)
        .map((timeline) => {
          const belief = filterSparseDead(timeline.current, used);
          return {
            kind: 'sparse' as const,
            seatId: timeline.seatId,
            belief,
            shares: bucketSharesSparse(belief, input.view.board, input.view.variant, input.caches),
          };
        });
      return { variant: 'omaha-hilo', opponents };
    }
    const result = conditionDrawHand({
      hand: input.publicHand,
      replay: input.publicReplay,
      profiles,
      featureCache: input.caches.draw,
      trust: input.trust,
      samplesPerDraw: input.drawSamples,
    });
    const opponents = result.seats
      .filter((timeline) => timeline.seatId !== input.seatId && !timeline.folded)
      .map((timeline) => {
        const belief = filterSparseDead(timeline.current, used);
        return {
          kind: 'sparse' as const,
          seatId: timeline.seatId,
          belief,
          shares: bucketSharesSparse(belief, input.view.board, input.view.variant, input.caches),
        };
      });
    return { variant: 'five-card-draw', opponents };
  } catch {
    return null;
  }
}

/**
 * Score how strongly the acting seat's cards block remaining opponent range mass.
 *
 * Design: uses only own hole cards and public-conditioned beliefs, so the score is reproducible;
 * errors collapse to zero so a missing belief never changes the decision boundary.
 *
 * @spec S-DET, L-PROJ
 */
export function blockerScore(input: NpcInput, beliefs: BeliefSet | null): number {
  if (!beliefs) return 0;
  try {
    if (beliefs.variant === 'holdem') {
      const combo = comboIndexOf(input.ownHole[0], input.ownHole[1]);
      const table = buildBlockerTable(
        beliefs.opponents.map((opponent) => opponent.belief),
        input.caches.features.get(input.view.board),
      );
      return table.vsOpponent[combo] ?? 0;
    }
    const sources = beliefs.opponents.map((opponent) => sparseCardMass(opponent.belief));
    return sparseBlockerScore(input.ownHole, sources);
  } catch {
    return 0;
  }
}

/**
 * Map a strength bucket to its fixed index in belief share vectors.
 *
 * Design: a total, stable ordering shared by belief producers and consumers, so the index cannot
 * drift between conditioning and decision code.
 *
 * @spec S-DET
 */
export function bucketIndex(bucket: Bucket): number {
  return bucket === BUCKET.VALUE
    ? 0
    : bucket === BUCKET.MEDIUM
      ? 1
      : bucket === BUCKET.DRAW
        ? 2
        : 3;
}
