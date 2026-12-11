import type { PotBreakdown } from './types';

/**
 * Build pot layers from total contributions.
 *
 * - Folded chips stay in the pot as dead money but folded seats are never eligible.
 * - A contribution level supplied by only one seat is an uncalled return, not a pot.
 * - Invariant: sum(layers) + sum(returns) = sum(contributions).
 */
export function buildPotLayers(
  contributions: readonly number[],
  folded: readonly boolean[],
): PotBreakdown {
  const seatCount = contributions.length;
  if (folded.length !== seatCount) {
    throw new Error('contributions and folded must have the same length');
  }

  const levels = [...new Set(contributions.filter((amount) => amount > 0))].sort((a, b) => a - b);
  const layers: PotBreakdown['layers'] = [];
  const returns = new Array<number>(seatCount).fill(0);
  let dead = 0;
  let previous = 0;

  for (const level of levels) {
    const amount = (level - previous) * contributions.filter((c) => c >= level).length;
    previous = level;
    if (amount <= 0) continue;

    const contributors = contributions.filter((c) => c >= level).length;
    if (contributors === 1) {
      const seat = contributions.findIndex((c) => c >= level);
      if (seat >= 0) returns[seat] += amount;
      continue;
    }

    const eligibleSeatIds: number[] = [];
    for (let seat = 0; seat < seatCount; seat++) {
      if (!folded[seat] && contributions[seat] >= level) eligibleSeatIds.push(seat);
    }
    if (eligibleSeatIds.length === 0) {
      // Invalid hand state (everyone at this level folded); keep the chips
      // accounted for rather than silently dropping them.
      dead += amount;
      continue;
    }
    layers.push({ amount, eligibleSeatIds });
  }

  const totalPot = layers.reduce((sum, layer) => sum + layer.amount, 0);
  return { layers, returns, dead, totalPot };
}

export function totalContributions(contributions: readonly number[]): number {
  return contributions.reduce((sum, amount) => sum + amount, 0);
}
