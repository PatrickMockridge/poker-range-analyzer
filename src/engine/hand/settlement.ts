export interface ShowdownScore {
  high: number;
  low: number;
}

export interface LayerSettlement {
  amount: number;
  highWinners: number[];
  lowWinners: number[];
  highPot: number;
  lowPot: number;
  /** Integer chips won per player index. */
  shares: number[];
}

function bestIndices(
  eligible: readonly number[],
  scores: ReadonlyArray<ShowdownScore>,
  side: 'high' | 'low',
): number[] {
  let best = 0;
  const winners: number[] = [];
  for (const index of eligible) {
    const value = scores[index]?.[side] ?? 0;
    if (side === 'low' && value <= 0) continue;
    if (value > best) {
      best = value;
      winners.length = 0;
      winners.push(index);
    } else if (value === best && value > 0) {
      winners.push(index);
    }
  }
  return best > 0 ? winners : [];
}

/**
 * Fractional hi/lo settlement for Monte Carlo equity. A qualifying low splits
 * the layer in half; otherwise the high hand takes it all. Ties split equally,
 * which naturally produces scoops and quartering.
 */
export function settleLayerFractional(
  amount: number,
  eligible: readonly number[],
  scores: ReadonlyArray<ShowdownScore>,
  out: Float64Array,
): void {
  if (amount <= 0 || eligible.length === 0) return;
  const highWinners = bestIndices(eligible, scores, 'high');
  const lowWinners = bestIndices(eligible, scores, 'low');
  if (highWinners.length === 0) return;
  if (lowWinners.length === 0) {
    const share = amount / highWinners.length;
    for (const index of highWinners) out[index] += share;
    return;
  }
  const highShare = amount / 2 / highWinners.length;
  const lowShare = amount / 2 / lowWinners.length;
  for (const index of highWinners) out[index] += highShare;
  for (const index of lowWinners) out[index] += lowShare;
}

function distributeInteger(
  pot: number,
  winners: readonly number[],
  order: readonly number[],
  out: number[],
): void {
  if (pot <= 0 || winners.length === 0) return;
  const base = Math.floor(pot / winners.length);
  let remainder = pot - base * winners.length;
  for (const index of winners) out[index] += base;
  const position = new Map<number, number>();
  for (let i = 0; i < order.length; i++) position.set(order[i], i);
  const ordered = winners.slice().sort((a, b) => (position.get(a) ?? a) - (position.get(b) ?? b));
  for (let i = 0; i < ordered.length && remainder > 0; i++, remainder--) {
    out[ordered[i]] += 1;
  }
}

/**
 * Integer settlement for a deterministic showdown preview. The high half
 * receives the odd chip; odd chips inside a tied half go to the earliest winner
 * in the supplied clockwise order (left of the button).
 */
export function settleLayerInteger(
  amount: number,
  eligible: readonly number[],
  scores: ReadonlyArray<ShowdownScore>,
  order: readonly number[] = eligible,
): LayerSettlement {
  const shares = new Array<number>(scores.length).fill(0);
  const highWinners = bestIndices(eligible, scores, 'high');
  const lowWinners = bestIndices(eligible, scores, 'low');
  const hasLow = lowWinners.length > 0 && highWinners.length > 0;
  const highPot = hasLow ? Math.ceil(amount / 2) : amount;
  const lowPot = hasLow ? amount - highPot : 0;
  distributeInteger(highPot, highWinners, order, shares);
  distributeInteger(lowPot, lowWinners, order, shares);
  return {
    amount,
    highWinners,
    lowWinners,
    highPot,
    lowPot,
    shares,
  };
}
