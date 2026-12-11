import { drawFeatureOf } from '../../engine/belief/drawFeatures';
import { canonicalDiscards, simulateFinalHand } from '../../engine/belief/drawModel';
import { CATEGORY, evaluate5 } from '../../engine/evaluator';
import { UsedCards } from '../../engine/sampling';
import { Rng } from '../../engine/rng';
import type { Difficulty, SimChoice, SimStyle } from '../types';
import type { NpcInput } from './types';

function styleTendency(style: SimStyle): number {
  if (style === 'lag' || style === 'bluffy') return 1;
  if (style === 'passive' || style === 'station' || style === 'tight') return -1;
  return 0;
}

function simulatedCount(input: NpcInput, maxCount: number, samples: number): number {
  const best = { count: 0, score: -Infinity };
  for (let count = 0; count <= maxCount; count++) {
    let total = 0;
    for (let sample = 0; sample < samples; sample++) {
      const used = new UsedCards();
      for (const card of input.ownHole) used.add(card);
      for (const card of input.view.board) used.add(card);
      const rng = new Rng((input.equitySeed ^ Math.imul(count + 1, 0x9e3779b1) ^ sample) >>> 0);
      const final = simulateFinalHand(input.ownHole, count, used, rng);
      total += evaluate5(final[0], final[1], final[2], final[3], final[4]);
    }
    const score = total / samples;
    if (score > best.score + 1e-9) {
      best.count = count;
      best.score = score;
    }
  }
  return best.count;
}

/**
 * Choose how many cards to discard for a five-card-draw NPC.
 *
 * Design: noise and simulation draws come from the input's seeded RNG and equity seed, so the
 * same public node reduces to the same discards; only the acting seat's cards and the public
 * board are inspected.
 *
 * @spec S-REDUCE, S-DET
 */
export function decideDraw(input: NpcInput, difficulty: Difficulty): SimChoice {
  const feature = drawFeatureOf(input.ownHole);
  const strongMade = feature.category >= CATEGORY.STRAIGHT;
  const tendency = styleTendency(input.style);
  let count = feature.drawCountHint + tendency;

  if (difficulty === 'beginner') {
    count += input.rng.nextInt(3) - 1;
  } else if (difficulty === 'intermediate') {
    if (input.rng.next() < 0.2) count += input.rng.next() < 0.5 ? -1 : 1;
  } else if (!strongMade) {
    const samples = difficulty === 'pro' ? 18 : 7;
    count = simulatedCount(input, 5, samples);
  }

  if (strongMade) count = 0;
  count = Math.max(0, Math.min(5, Math.round(count)));
  return { kind: 'draw', discards: canonicalDiscards(input.ownHole, count) };
}
