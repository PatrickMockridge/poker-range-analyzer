import { describe, expect, it } from 'vitest';
import { BUCKET } from './buckets';
import {
  actionLikelihood,
  DEFAULT_PROFILES,
  effectiveBetFrequency,
  SIZE_BUCKETS,
  sizeBucketOfAction,
  sizeBucketOfBet,
  type PolicyContext,
} from './policy';

const context = (over: Partial<PolicyContext> = {}): PolicyContext => ({
  street: 'flop',
  facing: 'none',
  sizeBucket: 'medium',
  potFraction: 0.75,
  liveOpponents: 1,
  inPosition: false,
  blockerScore: 0,
  drawQuality: 0,
  ...over,
});

describe('policy profiles', () => {
  it('contains the expected profiles with normalized facing frequencies', () => {
    for (const id of ['balanced', 'tight', 'lag', 'passive', 'station', 'bluffy']) {
      const profile = DEFAULT_PROFILES.get(id)!;
      expect(profile).toBeDefined();
      for (const bucket of [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR]) {
        const f = profile.facingFreq[bucket];
        expect(f.fold + f.call + f.raise).toBeCloseTo(1, 9);
        const mix = profile.betSizeMix[bucket];
        expect(SIZE_BUCKETS.reduce((sum, size) => sum + mix[size], 0)).toBeCloseTo(1, 9);
        const raiseMix = profile.raiseSizeMix[bucket];
        expect(SIZE_BUCKETS.reduce((sum, size) => sum + raiseMix[size], 0)).toBeCloseTo(1, 9);
      }
    }
  });

  it('has directional profile differences', () => {
    const tight = DEFAULT_PROFILES.get('tight')!;
    const lag = DEFAULT_PROFILES.get('lag')!;
    const station = DEFAULT_PROFILES.get('station')!;
    const bluffy = DEFAULT_PROFILES.get('bluffy')!;
    expect(lag.betFreq[BUCKET.DRAW]).toBeGreaterThan(tight.betFreq[BUCKET.DRAW]);
    expect(bluffy.betFreq[BUCKET.AIR]).toBeGreaterThan(tight.betFreq[BUCKET.AIR]);
    expect(station.facingFreq[BUCKET.MEDIUM].fold).toBeLessThan(
      tight.facingFreq[BUCKET.MEDIUM].fold,
    );
  });
});

describe('likelihoods', () => {
  it('makes check plus bet sum to one', () => {
    const profile = DEFAULT_PROFILES.get('balanced')!;
    for (const bucket of [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR]) {
      const check = actionLikelihood(profile, bucket, { kind: 'check' }, context());
      let bet = 0;
      for (const size of SIZE_BUCKETS) {
        bet += actionLikelihood(profile, bucket, { kind: 'bet', size }, context());
      }
      expect(check + bet).toBeCloseTo(1, 9);
    }
  });

  it('makes fold, call, and raise sum to one when facing a bet', () => {
    const profile = DEFAULT_PROFILES.get('balanced')!;
    for (const bucket of [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR]) {
      const facing = context({ facing: 'bet' });
      let total = 0;
      total += actionLikelihood(profile, bucket, { kind: 'fold' }, facing);
      total += actionLikelihood(profile, bucket, { kind: 'call' }, facing);
      for (const size of SIZE_BUCKETS) {
        total += actionLikelihood(profile, bucket, { kind: 'raise', size }, facing);
      }
      expect(total).toBeCloseTo(1, 9);
    }
  });

  it('boosts air bets with blockers and draw bets with draw quality', () => {
    const profile = DEFAULT_PROFILES.get('balanced')!;
    const noBlocker = effectiveBetFrequency(profile, BUCKET.AIR, context({ blockerScore: 0 }));
    const blocker = effectiveBetFrequency(profile, BUCKET.AIR, context({ blockerScore: 1 }));
    expect(blocker).toBeGreaterThan(noBlocker);

    const weakDraw = effectiveBetFrequency(profile, BUCKET.DRAW, context({ drawQuality: 0 }));
    const strongDraw = effectiveBetFrequency(profile, BUCKET.DRAW, context({ drawQuality: 1 }));
    expect(strongDraw).toBeGreaterThan(weakDraw);
  });

  it('rejects impossible observations', () => {
    const profile = DEFAULT_PROFILES.get('balanced')!;
    expect(
      actionLikelihood(profile, BUCKET.VALUE, { kind: 'check' }, context({ facing: 'bet' })),
    ).toBe(0);
    expect(
      actionLikelihood(
        profile,
        BUCKET.VALUE,
        { kind: 'bet', size: 'medium' },
        context({ facing: 'bet' }),
      ),
    ).toBe(0);
    expect(
      actionLikelihood(
        profile,
        BUCKET.VALUE,
        { kind: 'raise', size: 'medium' },
        context({ facing: 'allin' }),
      ),
    ).toBe(0);
  });
});

describe('size buckets', () => {
  it('maps pot fractions to buckets', () => {
    expect(sizeBucketOfBet(0.2)).toBe('tiny');
    expect(sizeBucketOfBet(0.5)).toBe('small');
    expect(sizeBucketOfBet(0.9)).toBe('medium');
    expect(sizeBucketOfBet(1.4)).toBe('large');
    expect(sizeBucketOfBet(2)).toBe('overbet');
    expect(sizeBucketOfAction(0.5, true)).toBe('allin');
  });
});
