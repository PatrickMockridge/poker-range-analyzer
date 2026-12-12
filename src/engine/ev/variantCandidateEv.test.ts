import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { BUCKET } from '../belief/buckets';
import { defaultProfile, type PolicyProfile } from '../belief/policy';
import { evaluateBest } from '../evaluator';
import { responseBucket, runVariantCandidateEv, type VariantEvConfig } from './variantCandidateEv';

const fixed = (text: string) => parseCards(text);

function foldyProfile(): PolicyProfile {
  const profile = defaultProfile();
  profile.facingFreq = {
    [BUCKET.VALUE]: { fold: 1, call: 0, raise: 0 },
    [BUCKET.MEDIUM]: { fold: 1, call: 0, raise: 0 },
    [BUCKET.DRAW]: { fold: 1, call: 0, raise: 0 },
    [BUCKET.AIR]: { fold: 1, call: 0, raise: 0 },
  };
  return profile;
}

const base = (over: Partial<VariantEvConfig>): VariantEvConfig => ({
  variant: 'omaha-hilo',
  heroId: 0,
  players: [],
  board: [],
  currentBet: 0,
  candidates: [],
  trials: 20,
  seed: 7,
  profiles: new Map([['foldy', foldyProfile()]]),
  ...over,
});

const players = (hero: number[], villain: number[], commitments = [50, 50]) => [
  {
    id: 0,
    label: 'Hero',
    profileId: 'foldy',
    fixedHand: hero,
    stack: 1000,
    totalCommitted: commitments[0],
    committedStreet: 0,
    allIn: false,
    folded: false,
  },
  {
    id: 1,
    label: 'Villain',
    profileId: 'foldy',
    fixedHand: villain,
    stack: 1000,
    totalCommitted: commitments[1],
    committedStreet: 0,
    allIn: false,
    folded: false,
  },
];

describe('variant candidate EV', () => {
  it('computes fold, check, and bet EV with full fold equity', () => {
    const report = runVariantCandidateEv(
      base({
        board: fixed('2c 3d 4h 8s Kc'),
        players: players(fixed('As 5d 6c 7c'), fixed('Kd Qh Js Td')),
        candidates: [
          { id: 'fold', label: 'Fold', kind: 'fold', amount: 0 },
          { id: 'check', label: 'Check', kind: 'check', amount: 0 },
          { id: 'bet', label: 'Bet 50', kind: 'bet', amount: 50 },
        ],
      }),
    );
    expect(report.candidates[0].ev).toBeCloseTo(0, 10);
    expect(report.candidates[1].ev).toBeCloseTo(100, 10);
    expect(report.candidates[2].ev).toBeCloseTo(100, 10);
    expect(report.candidates[2].foldEquity).toBeCloseTo(1, 10);
    expect(report.candidates[2].heroHighShare).toBeCloseTo(50, 10);
    expect(report.candidates[2].heroLowShare).toBeCloseTo(50, 10);
  });

  it('computes call EV and required equity', () => {
    const report = runVariantCandidateEv(
      base({
        board: fixed('2c 3d 4h 8s Kc'),
        players: players(fixed('As 5d 6c 7c'), fixed('Kd Qh Js Td'), [50, 100]),
        currentBet: 50,
        candidates: [{ id: 'call', label: 'Call 50', kind: 'call', amount: 50 }],
      }),
    );
    expect(report.candidates[0].ev).toBeCloseTo(150, 10);
    expect(report.candidates[0].requiredEquity).toBeCloseTo(0.25, 10);
  });

  it('splits hi-lo showdown shares', () => {
    const report = runVariantCandidateEv(
      base({
        board: fixed('2c 3d 4h 5s Kc'),
        players: players(fixed('As 6d Qd Jd'), fixed('Ad 7h Ks Kd'), [50, 50]),
        candidates: [{ id: 'check', label: 'Check', kind: 'check', amount: 0 }],
      }),
    );
    // Hero wins the low half; villain wins the high half with trips.
    expect(report.candidates[0].ev).toBeCloseTo(50, 10);
    expect(report.candidates[0].heroHighShare).toBeCloseTo(0, 10);
    expect(report.candidates[0].heroLowShare).toBeCloseTo(50, 10);
  });

  it('supports postdraw fixed-hand EV', () => {
    const report = runVariantCandidateEv(
      base({
        variant: 'five-card-draw',
        players: players(fixed('As Ad 2c 3d 4h'), fixed('Ks Qh Js 9d 8c')),
        candidates: [
          { id: 'check', label: 'Check', kind: 'check', amount: 0 },
          { id: 'bet', label: 'Bet 50', kind: 'bet', amount: 50 },
        ],
      }),
    );
    expect(report.candidates[0].ev).toBeCloseTo(100, 10);
    expect(report.candidates[1].ev).toBeCloseTo(100, 10);
    expect(report.notes.join(' ')).toContain('Post-draw EV only');
  });

  it('rejects invalid configurations', () => {
    expect(() =>
      runVariantCandidateEv(
        base({
          board: fixed('Ah Kd'),
          players: players(fixed('As Ks Qs Js'), fixed('2c 3d 4h 5c')),
          candidates: [{ id: 'check', label: 'Check', kind: 'check', amount: 0 }],
        }),
      ),
    ).toThrow();
  });
});

describe('responseBucket', () => {
  it('maps five-card-draw pairs to Medium regardless of rank', () => {
    const score = (cards: string) => evaluateBest(fixed(cards));
    expect(responseBucket('five-card-draw', { high: score('Qh Qd 7c 5d 3s'), low: 0 })).toBe(
      BUCKET.MEDIUM,
    );
    expect(responseBucket('five-card-draw', { high: score('Jh Jd 7c 5d 3s'), low: 0 })).toBe(
      BUCKET.MEDIUM,
    );
    expect(responseBucket('five-card-draw', { high: score('Qh Qd 7c 7d 3s'), low: 0 })).toBe(
      BUCKET.VALUE,
    );
    expect(responseBucket('five-card-draw', { high: score('Qh Jd 7c 5d 3s'), low: 0 })).toBe(
      BUCKET.AIR,
    );
  });
});
