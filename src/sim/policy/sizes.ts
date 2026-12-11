import type { Bucket } from '../../engine/belief/buckets';
import type { PolicyProfile, SizeBucket } from '../../engine/belief/policy';
import type { LegalAction } from '../../engine/hand/types';
import type { SimChoice } from '../types';
import type { NpcInput } from './types';

export interface PolicyCandidate {
  choice: SimChoice;
  /** Size bucket used by the profile prior; null for non-aggressive actions. */
  size: SizeBucket | null;
  /** Fraction of the current pot added by the action. */
  potFraction: number;
  /** Street commitment after the action (raise-to or bet total). */
  evAmount: number | null;
}

const BET_FRACTIONS: Record<SizeBucket, number> = {
  tiny: 0.25,
  small: 0.4,
  medium: 0.75,
  large: 1.2,
  overbet: 1.6,
  allin: 1,
};

const PREFLOP_FACTORS: Record<SizeBucket, number> = {
  tiny: 2.5,
  small: 3,
  medium: 3.5,
  large: 4,
  overbet: 5,
  allin: 1,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function profileSizes(profile: PolicyProfile, bucket: Bucket, kind: 'bet' | 'raise'): SizeBucket[] {
  const mix = kind === 'bet' ? profile.betSizeMix[bucket] : profile.raiseSizeMix[bucket];
  const entries = (Object.keys(mix) as SizeBucket[])
    .filter((size) => (mix[size] ?? 0) > 0)
    .sort((a, b) => (mix[b] ?? 0) - (mix[a] ?? 0));
  return entries.length > 0 ? entries : ['medium'];
}

function betCandidate(
  input: NpcInput,
  legal: Extract<LegalAction, { kind: 'bet' }>,
  size: SizeBucket,
): PolicyCandidate | null {
  const actor = input.view.seats[input.seatId];
  const preflop = input.view.street === 'preflop' || input.view.street === 'predraw';
  let target: number;
  if (size === 'allin') target = actor.committedStreet + legal.max;
  else if (preflop) target = Math.round(input.view.bigBlind * PREFLOP_FACTORS[size]);
  else target = Math.round(actor.committedStreet + input.view.pot * BET_FRACTIONS[size]);
  const chips = clamp(target - actor.committedStreet, legal.min, legal.max);
  if (chips <= 0) return null;
  return {
    choice: { kind: 'bet', amount: chips },
    size,
    potFraction: input.view.pot > 0 ? chips / input.view.pot : 0,
    evAmount: actor.committedStreet + chips,
  };
}

function raiseCandidate(
  input: NpcInput,
  legal: Extract<LegalAction, { kind: 'raise' }>,
  size: SizeBucket,
): PolicyCandidate | null {
  const actor = input.view.seats[input.seatId];
  const preflop = input.view.street === 'preflop' || input.view.street === 'predraw';
  let target: number;
  if (size === 'allin') target = legal.maxRaiseTo;
  else if (preflop) target = Math.round(input.view.currentBet * PREFLOP_FACTORS[size]);
  else target = Math.round(input.view.currentBet + input.view.pot * BET_FRACTIONS[size]);
  const raiseTo = clamp(target, legal.minRaiseTo, legal.maxRaiseTo);
  if (raiseTo <= input.view.currentBet) return null;
  return {
    choice: { kind: 'raise', raiseTo },
    size,
    potFraction: input.view.pot > 0 ? (raiseTo - actor.committedStreet) / input.view.pot : 0,
    evAmount: raiseTo,
  };
}

/**
 * Enumerate deduplicated action candidates from the legal set and profile size mix.
 *
 * Design: order and size choices are a pure reduction over legal actions and the profile table,
 * so the same node yields the same candidate list; sizes are clamped to legal bounds.
 *
 * @spec S-REDUCE, S-DET
 */
export function buildCandidates(
  input: NpcInput,
  bucket: Bucket,
  sizeChoices: number,
): PolicyCandidate[] {
  const candidates: PolicyCandidate[] = [];
  const seen = new Set<string>();
  const push = (candidate: PolicyCandidate | null): void => {
    if (!candidate) return;
    const key =
      candidate.choice.kind === 'bet'
        ? `bet:${candidate.choice.amount}`
        : candidate.choice.kind === 'raise'
          ? `raise:${candidate.choice.raiseTo}`
          : candidate.choice.kind;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(candidate);
  };

  const has = (kind: LegalAction['kind']): boolean =>
    input.legal.some((action) => action.kind === kind);
  if (has('fold')) push({ choice: { kind: 'fold' }, size: null, potFraction: 0, evAmount: null });
  if (has('check')) push({ choice: { kind: 'check' }, size: null, potFraction: 0, evAmount: null });
  const call = input.legal.find((action) => action.kind === 'call');
  if (call && call.kind === 'call') {
    push({
      choice: { kind: 'call', amount: call.amount },
      size: null,
      potFraction: 0,
      evAmount: null,
    });
  }

  const bet = input.legal.find((action) => action.kind === 'bet');
  if (bet && bet.kind === 'bet') {
    const sizes = profileSizes(input.profile, bucket, 'bet').slice(0, sizeChoices);
    for (const size of sizes) push(betCandidate(input, bet, size));
    if (bet.min === bet.max) {
      push({
        choice: { kind: 'bet', amount: bet.min },
        size: 'medium',
        potFraction: input.view.pot > 0 ? bet.min / input.view.pot : 0,
        evAmount: input.view.seats[input.seatId].committedStreet + bet.min,
      });
    }
  }

  const raise = input.legal.find((action) => action.kind === 'raise');
  if (raise && raise.kind === 'raise') {
    const sizes = profileSizes(input.profile, bucket, 'raise').slice(0, sizeChoices);
    for (const size of sizes) push(raiseCandidate(input, raise, size));
    if (raise.minRaiseTo === raise.maxRaiseTo) {
      push({
        choice: { kind: 'raise', raiseTo: raise.minRaiseTo },
        size: 'medium',
        potFraction:
          input.view.pot > 0
            ? (raise.minRaiseTo - input.view.seats[input.seatId].committedStreet) / input.view.pot
            : 0,
        evAmount: raise.minRaiseTo,
      });
    }
  }

  return candidates;
}

/**
 * Compute the profile prior weight for a candidate action at the current bucket.
 *
 * Design: folds the profile's action and size frequencies into a positive weight, keeping the
 * reduction deterministic and free of sampled state.
 *
 * @spec S-REDUCE, S-DET
 */
export function priorForCandidate(
  input: NpcInput,
  candidate: PolicyCandidate,
  bucket: Bucket,
  betFrequency: number,
): number {
  const profile = input.profile;
  switch (candidate.choice.kind) {
    case 'check':
      return Math.max(1e-6, 1 - betFrequency);
    case 'bet': {
      const legal = input.legal.find((action) => action.kind === 'bet');
      if (legal && legal.kind === 'bet' && legal.min === legal.max) return 1;
      const mix = profile.betSizeMix[bucket];
      const weight = candidate.size ? (mix[candidate.size] ?? 0) : 0;
      return Math.max(1e-6, betFrequency * weight);
    }
    case 'fold':
      return Math.max(1e-6, profile.facingFreq[bucket].fold);
    case 'call':
      return Math.max(1e-6, profile.facingFreq[bucket].call);
    case 'raise': {
      const legal = input.legal.find((action) => action.kind === 'raise');
      if (legal && legal.kind === 'raise' && legal.minRaiseTo === legal.maxRaiseTo) {
        return 1;
      }
      const mix = profile.raiseSizeMix[bucket];
      const weight = candidate.size ? (mix[candidate.size] ?? 0) : 0;
      return Math.max(1e-6, profile.facingFreq[bucket].raise * weight);
    }
    case 'draw':
      return 1;
  }
}
