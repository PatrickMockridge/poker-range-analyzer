import { describe, expect, it } from 'vitest';
import { classWeightsToComboWeights } from '../belief/comboRange';
import { BUCKET } from '../belief/buckets';
import { DEFAULT_PROFILES, normalizeProfile, type PolicyProfile } from '../belief/policy';
import { parseCards } from '../cards';
import { parseRange } from '../notation';
import {
  CandidateEvEngine,
  EvError,
  runCandidateEv,
  type CandidateEvConfig,
  type EvErrorCode,
  type EvPlayerState,
  type HeroCandidate,
} from './candidateEv';

const fixedCards = (text: string): [number, number] => {
  const [a, b] = parseCards(text);
  return [a, b];
};

const player = (id: number, label: string, over: Partial<EvPlayerState> = {}): EvPlayerState => ({
  id,
  label,
  profileId: 'balanced',
  stack: 1000,
  totalCommitted: 0,
  committedStreet: 0,
  allIn: false,
  folded: false,
  ...over,
});

const fixedPlayer = (id: number, label: string, text: string, over: Partial<EvPlayerState> = {}) =>
  player(id, label, { fixedHand: fixedCards(text), ...over });

const beliefPlayer = (
  id: number,
  label: string,
  notation: string,
  over: Partial<EvPlayerState> = {},
) =>
  player(id, label, {
    belief: classWeightsToComboWeights(parseRange(notation).weights),
    ...over,
  });

function facingProfile(id: string, fold: number): PolicyProfile {
  const base = DEFAULT_PROFILES.get('balanced')!;
  const facingFreq = { ...base.facingFreq };
  for (const bucket of [BUCKET.VALUE, BUCKET.MEDIUM, BUCKET.DRAW, BUCKET.AIR]) {
    facingFreq[bucket] = { fold, call: 1 - fold, raise: 0 };
  }
  return normalizeProfile({ ...base, id, facingFreq });
}

const PROFILES = new Map<string, PolicyProfile>([
  ['balanced', DEFAULT_PROFILES.get('balanced')!],
  ['foldAlways', facingProfile('foldAlways', 1)],
  ['foldHalf', facingProfile('foldHalf', 0.5)],
]);

const config = (
  over: Partial<CandidateEvConfig> & Pick<CandidateEvConfig, 'players' | 'candidates'>,
): CandidateEvConfig => ({
  heroId: 0,
  board: [],
  deadCards: [],
  currentPotLayers: [],
  currentBet: 0,
  profiles: PROFILES,
  trials: 5000,
  seed: 1,
  ...over,
});

function expectCode(fn: () => unknown, code: EvErrorCode): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(EvError);
    expect((error as EvError).code).toBe(code);
    return;
  }
  throw new Error(`Expected EvError ${code}`);
}

const royal = parseCards('As Ks Qs Js Ts');

describe('candidate EV', () => {
  it('matches the closed-form call EV on a tied river', () => {
    const result = runCandidateEv(
      config({
        players: [
          fixedPlayer(0, 'Hero', '2c 3d', {
            totalCommitted: 50,
            committedStreet: 0,
          }),
          fixedPlayer(1, 'Villain', '4h 5d', {
            totalCommitted: 100,
            committedStreet: 50,
          }),
        ],
        board: royal,
        currentPotLayers: [{ amount: 150, eligiblePlayerIds: [0, 1] }],
        currentBet: 50,
        candidates: [{ kind: 'call' }],
        trials: 1000,
      }),
    );
    const call = result.candidates[0];
    expect(call.ev).toBeCloseTo(50, 9); // 0.5 × 200 − 50
    expect(call.requiredEquity).toBeCloseTo(0.25, 9); // 50 / 200 final pot
    expect(call.assumptions.length).toBeGreaterThan(0);
  });

  it('computes check EV as the side-pot-aware share of the current pot', () => {
    const result = runCandidateEv(
      config({
        players: [
          fixedPlayer(0, 'Hero', '2c 3d', { totalCommitted: 100 }),
          fixedPlayer(1, 'Short', '4h 5d', {
            totalCommitted: 50,
            allIn: true,
            stack: 0,
          }),
          fixedPlayer(2, 'Deep', '6c 7d', { totalCommitted: 100 }),
        ],
        board: royal,
        currentPotLayers: [
          { amount: 150, eligiblePlayerIds: [0, 1, 2] },
          { amount: 100, eligiblePlayerIds: [0, 2] },
        ],
        candidates: [{ kind: 'check' }],
        trials: 1000,
      }),
    );
    expect(result.candidates[0].ev).toBeCloseTo(100, 9); // 50 main + 50 side
  });

  it('wins the current pot when a bet is always folded to', () => {
    const result = runCandidateEv(
      config({
        players: [
          fixedPlayer(0, 'Hero', '2c 3d', { totalCommitted: 50 }),
          fixedPlayer(1, 'Villain', '4h 5d', {
            profileId: 'foldAlways',
            totalCommitted: 50,
          }),
        ],
        board: royal,
        currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
        candidates: [{ kind: 'bet', amount: 50 }],
        trials: 500,
      }),
    );
    const bet = result.candidates[0];
    expect(bet.ev).toBeCloseTo(100, 9);
    expect(bet.foldEquity).toBeCloseTo(1, 9);
    expect(bet.foldEv).toBeCloseTo(100, 9);
    expect(bet.callProbability).toBeCloseTo(0, 9);
    expect(bet.breakdown[0].outcome).toBe('all-fold');
  });

  it('blends fold equity and called EV', () => {
    const board = parseCards('As Kd 7c 2h 3s');
    const result = runCandidateEv(
      config({
        players: [
          fixedPlayer(0, 'Hero', 'Ac Ah', { totalCommitted: 50 }),
          fixedPlayer(1, 'Villain', 'Kc Kh', {
            profileId: 'foldHalf',
            totalCommitted: 50,
          }),
        ],
        board,
        currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
        candidates: [{ kind: 'bet', amount: 50 }],
        trials: 20_000,
        seed: 7,
      }),
    );
    const bet = result.candidates[0];
    // Half the time: win 100 immediately. Half: called, win 200, net 150.
    expect(bet.ev).toBeCloseTo(125, 0);
    expect(bet.foldEquity).toBeCloseTo(0.5, 1);
    expect(bet.foldEv).toBeCloseTo(50, 0);
    expect(bet.calledEv).toBeCloseTo(150, 0);
    expect(bet.callProbability).toBeCloseTo(0.5, 1);
  });

  it('multiplies fold probability across multiple opponents', () => {
    const result = runCandidateEv(
      config({
        players: [
          fixedPlayer(0, 'Hero', '2c 3d', { totalCommitted: 50 }),
          fixedPlayer(1, 'V1', '4h 5d', {
            profileId: 'foldHalf',
            totalCommitted: 50,
          }),
          fixedPlayer(2, 'V2', '6c 7d', {
            profileId: 'foldHalf',
            totalCommitted: 50,
          }),
          fixedPlayer(3, 'V3', '8c 9d', {
            profileId: 'foldHalf',
            totalCommitted: 50,
          }),
        ],
        board: royal,
        currentPotLayers: [{ amount: 200, eligiblePlayerIds: [0, 1, 2, 3] }],
        candidates: [{ kind: 'bet', amount: 50 }],
        trials: 20_000,
        seed: 11,
      }),
    );
    expect(result.candidates[0].foldEquity).toBeCloseTo(0.125, 1);
    expect(result.candidates[0].callProbability).toBeCloseTo(0.875, 1);
  });

  it('is deterministic for a fixed seed', () => {
    const base = config({
      players: [
        fixedPlayer(0, 'Hero', 'Ac Ah', { totalCommitted: 50 }),
        fixedPlayer(1, 'Villain', 'Kc Kh', {
          profileId: 'foldHalf',
          totalCommitted: 50,
        }),
      ],
      board: parseCards('As Kd 7c 2h 3s'),
      currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
      candidates: [{ kind: 'bet', amount: 50 }],
      trials: 3000,
      seed: 5,
    });
    const a = runCandidateEv(base);
    const b = runCandidateEv(base);
    expect(a.candidates[0].ev).toEqual(b.candidates[0].ev);
  });

  it('supports multiple candidates in one run', () => {
    const result = runCandidateEv(
      config({
        players: [
          fixedPlayer(0, 'Hero', 'Ac Ah', { totalCommitted: 50 }),
          fixedPlayer(1, 'Villain', 'Kc Kh', {
            profileId: 'foldHalf',
            totalCommitted: 50,
          }),
        ],
        board: parseCards('As Kd 7c 2h 3s'),
        currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
        candidates: [
          { kind: 'fold' },
          { kind: 'check' },
          { kind: 'bet', amount: 50 },
        ] as HeroCandidate[],
        trials: 3000,
      }),
    );
    expect(result.candidates).toHaveLength(3);
    expect(result.candidates[0].ev).toBe(0);
    expect(result.candidates[2].ev).toBeGreaterThan(result.candidates[1].ev);
  });
});

describe('candidate EV validation', () => {
  it('validates the hero, board, layers, and candidates', () => {
    expectCode(
      () =>
        runCandidateEv(
          config({
            heroId: 9,
            players: [fixedPlayer(0, 'A', 'Ac Ad'), fixedPlayer(1, 'B', 'Kc Kd')],
            candidates: [{ kind: 'check' }],
          }),
        ),
      'INVALID_PLAYER',
    );
    expectCode(
      () =>
        runCandidateEv(
          config({
            players: [fixedPlayer(0, 'A', 'Ac Ad'), fixedPlayer(1, 'B', 'Kc Kd')],
            board: parseCards('2c'),
            candidates: [{ kind: 'check' }],
          }),
        ),
      'INVALID_BOARD',
    );
    expectCode(
      () =>
        runCandidateEv(
          config({
            players: [fixedPlayer(0, 'A', 'Ac Ad'), fixedPlayer(1, 'B', 'Kc Kd')],
            currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 9] }],
            candidates: [{ kind: 'check' }],
          }),
        ),
      'INVALID_LAYER',
    );
    expectCode(
      () =>
        runCandidateEv(
          config({
            players: [fixedPlayer(0, 'A', 'Ac Ad'), fixedPlayer(1, 'B', 'Kc Kd')],
            candidates: [],
          }),
        ),
      'INVALID_CANDIDATE',
    );
    expectCode(
      () =>
        runCandidateEv(
          config({
            players: [fixedPlayer(0, 'A', 'Ac Ad'), fixedPlayer(1, 'B', 'Kc Kd')],
            currentBet: 50,
            candidates: [{ kind: 'bet', amount: 50 }],
          }),
        ),
      'INVALID_CANDIDATE',
    );
    expectCode(
      () =>
        runCandidateEv(
          config({
            players: [fixedPlayer(0, 'A', 'Ac Ad'), fixedPlayer(1, 'B', 'Kc Kd')],
            currentBet: 0,
            candidates: [{ kind: 'call' }],
          }),
        ),
      'INVALID_CANDIDATE',
    );
  });

  it('rejects empty beliefs and folded eligible players', () => {
    expectCode(
      () =>
        runCandidateEv(
          config({
            players: [
              player(0, 'Hero', { belief: new Float32Array(1326) }),
              fixedPlayer(1, 'B', 'Kc Kd'),
            ],
            candidates: [{ kind: 'check' }],
          }),
        ),
      'INVALID_BELIEF',
    );
    expectCode(
      () =>
        runCandidateEv(
          config({
            players: [fixedPlayer(0, 'A', 'Ac Ad'), fixedPlayer(1, 'B', 'Kc Kd', { folded: true })],
            currentPotLayers: [{ amount: 100, eligiblePlayerIds: [1] }],
            candidates: [{ kind: 'check' }],
          }),
        ),
      'INVALID_LAYER',
    );
  });
});

describe('engine lifecycle', () => {
  it('exposes progress-oriented steps', () => {
    const engine = new CandidateEvEngine(
      config({
        players: [
          beliefPlayer(0, 'Hero', 'AA,KK', { totalCommitted: 50 }),
          beliefPlayer(1, 'Villain', 'AA,KK', {
            profileId: 'foldHalf',
            totalCommitted: 50,
          }),
        ],
        board: parseCards('As Kd 7c'),
        currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
        candidates: [{ kind: 'bet', amount: 50 }],
        trials: 1000,
        seed: 3,
      }),
    );
    engine.step(100);
    expect(engine.accepted).toBe(100);
    expect(engine.done).toBe(false);
    while (!engine.done) engine.step(500);
    const result = engine.result();
    expect(result.trials).toBe(1000);
  });
});
