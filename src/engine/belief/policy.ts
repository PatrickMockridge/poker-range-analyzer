import type { Street } from '../hand/types';
import { BUCKET, type Bucket } from './buckets';

export type SizeBucket = 'tiny' | 'small' | 'medium' | 'large' | 'overbet' | 'allin';

const SIZE_BUCKETS: readonly SizeBucket[] = [
  'tiny',
  'small',
  'medium',
  'large',
  'overbet',
  'allin',
];

const BUCKETS: readonly Bucket[] = [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR];

export interface FacingFrequencies {
  fold: number;
  call: number;
  raise: number;
}

export interface PolicyProfile {
  id: string;
  label: string;
  description: string;
  /** P(bet | checked to) by bucket. P(check) = 1 - betFreq. */
  betFreq: Record<Bucket, number>;
  /** Facing a bet/raise; normalized to sum to 1 per bucket. */
  facingFreq: Record<Bucket, FacingFrequencies>;
  /** P(size | bet) by bucket; sums to 1. */
  betSizeMix: Record<Bucket, Record<SizeBucket, number>>;
  /** P(size | raise) by bucket; sums to 1. */
  raiseSizeMix: Record<Bucket, Record<SizeBucket, number>>;
  version: number;
}

export interface PolicyContext {
  street: Street;
  facing: 'none' | 'bet' | 'allin';
  sizeBucket: SizeBucket | null;
  potFraction: number | null;
  liveOpponents: number;
  inPosition: boolean;
  /** 0..1: how much this combo blocks opponents' strong hands. */
  blockerScore?: number;
  /** 0..1: quality of a draw (flush/OESD high, gutshot lower). */
  drawQuality?: number;
}

export type ObservedChoice =
  | { kind: 'check' }
  | { kind: 'fold' }
  | { kind: 'call' }
  | { kind: 'bet'; size: SizeBucket }
  | { kind: 'raise'; size: SizeBucket };

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

function normalizeMix(mix: Record<SizeBucket, number>): Record<SizeBucket, number> {
  const out = { ...mix };
  let total = 0;
  for (const key of SIZE_BUCKETS) total += Math.max(0, out[key] ?? 0);
  if (total <= 0) return { tiny: 0, small: 0, medium: 1, large: 0, overbet: 0, allin: 0 };
  for (const key of SIZE_BUCKETS) out[key] = Math.max(0, out[key] ?? 0) / total;
  return out;
}

function normalizeFacing(facing: FacingFrequencies): FacingFrequencies {
  const fold = Math.max(0, facing.fold);
  const call = Math.max(0, facing.call);
  const raise = Math.max(0, facing.raise);
  const total = fold + call + raise;
  if (total <= 0) return { fold: 1, call: 0, raise: 0 };
  return { fold: fold / total, call: call / total, raise: raise / total };
}

const BET_SIZE_MIX: Record<Bucket, Record<SizeBucket, number>> = {
  [BUCKET.VALUE]: { tiny: 0.05, small: 0.2, medium: 0.4, large: 0.25, overbet: 0.07, allin: 0.03 },
  [BUCKET.MEDIUM]: { tiny: 0.15, small: 0.45, medium: 0.3, large: 0.08, overbet: 0.02, allin: 0 },
  [BUCKET.DRAW]: { tiny: 0.1, small: 0.35, medium: 0.35, large: 0.15, overbet: 0.03, allin: 0.02 },
  [BUCKET.AIR]: { tiny: 0.05, small: 0.2, medium: 0.3, large: 0.3, overbet: 0.1, allin: 0.05 },
};

const RAISE_SIZE_MIX: Record<Bucket, Record<SizeBucket, number>> = {
  [BUCKET.VALUE]: { tiny: 0, small: 0.1, medium: 0.35, large: 0.35, overbet: 0.15, allin: 0.05 },
  [BUCKET.MEDIUM]: { tiny: 0, small: 0.25, medium: 0.45, large: 0.2, overbet: 0.08, allin: 0.02 },
  [BUCKET.DRAW]: { tiny: 0, small: 0.15, medium: 0.35, large: 0.3, overbet: 0.15, allin: 0.05 },
  [BUCKET.AIR]: { tiny: 0, small: 0.1, medium: 0.25, large: 0.35, overbet: 0.2, allin: 0.1 },
};

interface ProfileSeed {
  id: string;
  label: string;
  description: string;
  bet: [number, number, number, number];
  fold: [number, number, number, number];
  call: [number, number, number, number];
  raise: [number, number, number, number];
}

function makeProfile(seed: ProfileSeed): PolicyProfile {
  const betFreq = {
    [BUCKET.VALUE]: clamp01(seed.bet[0]),
    [BUCKET.MEDIUM]: clamp01(seed.bet[1]),
    [BUCKET.DRAW]: clamp01(seed.bet[2]),
    [BUCKET.AIR]: clamp01(seed.bet[3]),
  } as Record<Bucket, number>;
  const facingFreq = {
    [BUCKET.VALUE]: { fold: seed.fold[0], call: seed.call[0], raise: seed.raise[0] },
    [BUCKET.MEDIUM]: { fold: seed.fold[1], call: seed.call[1], raise: seed.raise[1] },
    [BUCKET.DRAW]: { fold: seed.fold[2], call: seed.call[2], raise: seed.raise[2] },
    [BUCKET.AIR]: { fold: seed.fold[3], call: seed.call[3], raise: seed.raise[3] },
  } as Record<Bucket, FacingFrequencies>;
  for (const bucket of BUCKETS) facingFreq[bucket] = normalizeFacing(facingFreq[bucket]);

  return {
    id: seed.id,
    label: seed.label,
    description: seed.description,
    betFreq,
    facingFreq,
    betSizeMix: {
      [BUCKET.VALUE]: normalizeMix(BET_SIZE_MIX[BUCKET.VALUE]),
      [BUCKET.MEDIUM]: normalizeMix(BET_SIZE_MIX[BUCKET.MEDIUM]),
      [BUCKET.DRAW]: normalizeMix(BET_SIZE_MIX[BUCKET.DRAW]),
      [BUCKET.AIR]: normalizeMix(BET_SIZE_MIX[BUCKET.AIR]),
    } as Record<Bucket, Record<SizeBucket, number>>,
    raiseSizeMix: {
      [BUCKET.VALUE]: normalizeMix(RAISE_SIZE_MIX[BUCKET.VALUE]),
      [BUCKET.MEDIUM]: normalizeMix(RAISE_SIZE_MIX[BUCKET.MEDIUM]),
      [BUCKET.DRAW]: normalizeMix(RAISE_SIZE_MIX[BUCKET.DRAW]),
      [BUCKET.AIR]: normalizeMix(RAISE_SIZE_MIX[BUCKET.AIR]),
    } as Record<Bucket, Record<SizeBucket, number>>,
    version: 1,
  };
}

const PROFILE_SEEDS: ProfileSeed[] = [
  {
    id: 'balanced',
    label: 'Balanced',
    description: 'A mixed strategy with value, semi-bluffs, and some air.',
    bet: [0.8, 0.45, 0.35, 0.12],
    fold: [0, 0.35, 0.25, 0.75],
    call: [0.65, 0.6, 0.6, 0.2],
    raise: [0.35, 0.05, 0.15, 0.05],
  },
  {
    id: 'tight',
    label: 'Tight',
    description: 'Fewer bluffs and semi-bluffs; folds marginal hands.',
    bet: [0.8, 0.35, 0.2, 0.05],
    fold: [0, 0.55, 0.45, 0.9],
    call: [0.7, 0.42, 0.5, 0.08],
    raise: [0.3, 0.03, 0.05, 0.02],
  },
  {
    id: 'lag',
    label: 'Loose-aggressive',
    description: 'Bets and raises a wide range, including many draws.',
    bet: [0.85, 0.55, 0.5, 0.28],
    fold: [0, 0.25, 0.15, 0.6],
    call: [0.55, 0.6, 0.55, 0.3],
    raise: [0.45, 0.15, 0.3, 0.1],
  },
  {
    id: 'passive',
    label: 'Passive',
    description: 'Checks and calls far more than it bets or raises.',
    bet: [0.45, 0.25, 0.1, 0.03],
    fold: [0, 0.4, 0.35, 0.8],
    call: [0.85, 0.58, 0.6, 0.18],
    raise: [0.15, 0.02, 0.05, 0.02],
  },
  {
    id: 'station',
    label: 'Calling station',
    description: 'Calls almost anything; rarely bets, raises, or folds.',
    bet: [0.35, 0.2, 0.06, 0.02],
    fold: [0, 0.15, 0.1, 0.5],
    call: [0.9, 0.83, 0.85, 0.48],
    raise: [0.1, 0.02, 0.05, 0.02],
  },
  {
    id: 'bluffy',
    label: 'Bluffy',
    description: 'Widens semi-bluffs and air, especially with blockers.',
    bet: [0.8, 0.5, 0.55, 0.4],
    fold: [0, 0.3, 0.15, 0.55],
    call: [0.5, 0.5, 0.45, 0.25],
    raise: [0.5, 0.2, 0.4, 0.2],
  },
];

export const DEFAULT_PROFILES: ReadonlyMap<string, PolicyProfile> = new Map(
  PROFILE_SEEDS.map((seed) => {
    const profile = makeProfile(seed);
    return [profile.id, profile];
  }),
);

export const PROFILE_IDS: readonly string[] = PROFILE_SEEDS.map((seed) => seed.id);

export function normalizeProfile(profile: PolicyProfile): PolicyProfile {
  const betFreq = { ...profile.betFreq };
  for (const bucket of BUCKETS) betFreq[bucket] = clamp01(betFreq[bucket]);
  const facingFreq = { ...profile.facingFreq };
  for (const bucket of BUCKETS) facingFreq[bucket] = normalizeFacing(facingFreq[bucket]);
  const betSizeMix = { ...profile.betSizeMix };
  const raiseSizeMix = { ...profile.raiseSizeMix };
  for (const bucket of BUCKETS) {
    betSizeMix[bucket] = normalizeMix(betSizeMix[bucket]);
    raiseSizeMix[bucket] = normalizeMix(raiseSizeMix[bucket]);
  }
  return { ...profile, betFreq, facingFreq, betSizeMix, raiseSizeMix };
}

export function sizeBucketOfBet(potFraction: number | null | undefined): SizeBucket {
  if (potFraction === null || potFraction === undefined || !Number.isFinite(potFraction)) {
    return 'medium';
  }
  if (potFraction <= 0.33) return 'tiny';
  if (potFraction <= 0.6) return 'small';
  if (potFraction <= 1) return 'medium';
  if (potFraction <= 1.5) return 'large';
  return 'overbet';
}

export function sizeBucketOfAction(
  potFraction: number | null | undefined,
  isAllIn: boolean,
): SizeBucket {
  return isAllIn ? 'allin' : sizeBucketOfBet(potFraction);
}

/**
 * Bet frequency after blocker/draw adjustment. Air with blockers and strong
 * draws are more likely to be bet; weak air less likely.
 */
export function effectiveBetFrequency(
  profile: PolicyProfile,
  bucket: Bucket,
  context: PolicyContext,
): number {
  let frequency = clamp01(profile.betFreq[bucket]);
  if (bucket === BUCKET.AIR) {
    const blocker = context.blockerScore ?? 0;
    frequency = clamp01(frequency * (0.5 + clamp01(blocker)));
  } else if (bucket === BUCKET.DRAW) {
    const quality = context.drawQuality ?? 0.5;
    frequency = clamp01(frequency * (0.5 + clamp01(quality)));
  }
  return frequency;
}

export function actionLikelihood(
  profile: PolicyProfile,
  bucket: Bucket,
  choice: ObservedChoice,
  context: PolicyContext,
): number {
  const betFrequency = effectiveBetFrequency(profile, bucket, context);
  switch (choice.kind) {
    case 'check':
      return context.facing !== 'none' ? 0 : clamp01(1 - betFrequency);
    case 'bet': {
      if (context.facing !== 'none') return 0;
      const mix = profile.betSizeMix[bucket] ?? profile.betSizeMix[BUCKET.MEDIUM];
      return clamp01(betFrequency * (mix[choice.size] ?? 0));
    }
    case 'fold':
      if (context.facing === 'none') return 0;
      return profile.facingFreq[bucket].fold;
    case 'call':
      if (context.facing === 'none') return 0;
      return profile.facingFreq[bucket].call;
    case 'raise': {
      if (context.facing === 'none' || context.facing === 'allin') return 0;
      const mix = profile.raiseSizeMix[bucket] ?? profile.raiseSizeMix[BUCKET.MEDIUM];
      return clamp01(profile.facingFreq[bucket].raise * (mix[choice.size] ?? 0));
    }
    default:
      return 0;
  }
}

export function defaultProfile(): PolicyProfile {
  return DEFAULT_PROFILES.get('balanced')!;
}

export function profileById(id: string | undefined): PolicyProfile {
  return (id && DEFAULT_PROFILES.get(id)) || defaultProfile();
}

/** Convenience for tests/UI: probability of each action class by bucket. */
export function betLikelihoodTotal(
  profile: PolicyProfile,
  bucket: Bucket,
  context: PolicyContext,
): number {
  const frequency = effectiveBetFrequency(profile, bucket, context);
  const mix = profile.betSizeMix[bucket];
  return SIZE_BUCKETS.reduce((sum, size) => sum + frequency * mix[size], 0);
}

export { SIZE_BUCKETS };
