export type PotOddsVerdict = 'call' | 'fold';

/**
 * Pot before villain's bet is `pot`, hero calls `bet`.
 * Break-even equity = bet / (pot + 2*bet).
 */
export function requiredEquity(potBeforeBet: number, bet: number): number {
  if (!Number.isFinite(potBeforeBet) || !Number.isFinite(bet) || potBeforeBet < 0 || bet < 0) {
    throw new Error('Pot and bet must be non-negative numbers');
  }
  return bet / (potBeforeBet + 2 * bet);
}

/** Expected value of calling, assuming hero wins `pot + bet` when ahead. */
export function evCall(potBeforeBet: number, bet: number, equity: number): number {
  return equity * (potBeforeBet + bet) - (1 - equity) * bet;
}

export function potOddsVerdict(equity: number, required: number, tolerance = 0): PotOddsVerdict {
  return equity + tolerance >= required ? 'call' : 'fold';
}

export interface PotOddsResult {
  requiredEquity: number;
  equity: number;
  margin: number;
  verdict: PotOddsVerdict;
  evCall: number;
}

export function evaluatePotOdds(
  potBeforeBet: number,
  bet: number,
  equity: number,
  tolerance = 0,
): PotOddsResult {
  const required = requiredEquity(potBeforeBet, bet);
  return {
    requiredEquity: required,
    equity,
    margin: equity - required,
    verdict: potOddsVerdict(equity, required, tolerance),
    evCall: evCall(potBeforeBet, bet, equity),
  };
}
