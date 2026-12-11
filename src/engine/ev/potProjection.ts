import { buildPotLayers } from '../hand/pots';
import type { PotBreakdown, PotLayer } from '../hand/types';

export interface ProjectionAddition {
  index: number;
  amount: number;
  folded?: boolean;
}

/** Rebuild settlement layers from base contributions plus a hypothetical action. */
export function projectLayers(
  baseContributions: readonly number[],
  baseFolded: readonly boolean[],
  additions: readonly ProjectionAddition[],
): PotBreakdown {
  const contributions = baseContributions.slice();
  const folded = baseFolded.slice();
  for (const addition of additions) {
    contributions[addition.index] += addition.amount;
    if (addition.folded) folded[addition.index] = true;
  }
  return buildPotLayers(contributions, folded);
}

/** Hero's chips from the layers (returns are handled separately by the caller). */
export function shareOfLayers(
  layers: readonly PotLayer[],
  scores: ArrayLike<number>,
  heroIndex: number,
): number {
  let share = 0;
  const tied: number[] = [];
  for (const layer of layers) {
    let best = -1;
    tied.length = 0;
    for (const index of layer.eligibleSeatIds) {
      const score = scores[index] ?? 0;
      if (score > best) {
        best = score;
        tied.length = 0;
        tied.push(index);
      } else if (score === best) {
        tied.push(index);
      }
    }
    if (tied.includes(heroIndex)) share += layer.amount / tied.length;
  }
  return share;
}

export function totalLayerAmount(layers: readonly PotLayer[]): number {
  return layers.reduce((sum, layer) => sum + layer.amount, 0);
}
