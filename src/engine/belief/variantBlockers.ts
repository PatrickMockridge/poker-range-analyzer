import type { Card } from '../cards';
import { comboCardsOf } from '../variant/combinadics';
import type { SparseBelief } from '../variant/types';

export interface SparseCardMass {
  mass: number;
  cardMass: Float64Array;
}

/** Per-card weighted mass in a sparse belief, optionally restricted by a filter. */
export function sparseCardMass(
  belief: SparseBelief,
  include?: (cards: readonly Card[], weight: number) => boolean,
): SparseCardMass {
  const cardMass = new Float64Array(52);
  let mass = 0;
  for (let i = 0; i < belief.comboIds.length; i++) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    const cards = comboCardsOf(belief.comboIds[i], belief.holeSize);
    if (include && !include(cards, weight)) continue;
    mass += weight;
    for (const card of cards) cardMass[card] += weight;
  }
  return { mass, cardMass };
}

/**
 * Second-order-aware blocker approximation: the union bound over the cards in
 * the candidate hand, clamped to one. Good enough for policy weighting; not a
 * probability of holding a blocker card.
 */
export function sparseBlockerScore(
  cards: readonly Card[],
  sources: readonly SparseCardMass[],
): number {
  if (sources.length === 0) return 0;
  let total = 0;
  let count = 0;
  for (const source of sources) {
    if (source.mass <= 0) continue;
    let sum = 0;
    for (const card of cards) sum += source.cardMass[card];
    total += Math.max(0, Math.min(1, sum / source.mass));
    count++;
  }
  return count > 0 ? total / count : 0;
}
