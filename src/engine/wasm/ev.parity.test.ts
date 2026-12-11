import { describe, expect, it } from 'vitest';
import { classWeightsToComboWeights } from '../belief/comboRange';
import { DEFAULT_PROFILES, type PolicyProfile } from '../belief/policy';
import { parseCards } from '../cards';
import { parseRange } from '../notation';
import {
  CandidateEvEngine,
  type CandidateEvConfig,
  type EvPlayerState,
  type HeroCandidate,
} from '../ev/candidateEv';
import { forceWasmEngine, getCore } from '../../wasm/core';
import { WasmEvEngine } from './evAdapter';

forceWasmEngine();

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
  player(id, label, { belief: classWeightsToComboWeights(parseRange(notation).weights), ...over });

const PROFILES = new Map<string, PolicyProfile>([
  ['balanced', DEFAULT_PROFILES.get('balanced')!],
  ['tight', DEFAULT_PROFILES.get('tight')!],
  ['bluffy', DEFAULT_PROFILES.get('bluffy')!],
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
  trials: 3000,
  seed: 41,
  ...over,
});

function runBoth(input: CandidateEvConfig): {
  ts: ReturnType<CandidateEvEngine['result']>;
  wasm: ReturnType<WasmEvEngine['result']>;
} {
  const core = getCore();
  if (!core) throw new Error('WASM core is not initialized');
  const ts = new CandidateEvEngine(input);
  const wasm = new WasmEvEngine(input, core);
  for (let guard = 0; guard < 10_000 && !ts.done; guard++) ts.step(100_000);
  for (let guard = 0; guard < 10_000 && !wasm.done; guard++) wasm.step(100_000);
  return { ts: ts.result(), wasm: wasm.result() };
}

function expectParity(
  ts: ReturnType<CandidateEvEngine['result']>,
  wasm: ReturnType<WasmEvEngine['result']>,
): void {
  expect(wasm.trials).toBe(ts.trials);
  expect(wasm.totalPot).toBe(ts.totalPot);
  ts.candidates.forEach((candidate, index) => {
    const other = wasm.candidates[index];
    expect(other.ev).toBeCloseTo(candidate.ev, 12);
    expect(other.ci95).toBeCloseTo(candidate.ci95, 12);
    expect(other.foldEquity).toBeCloseTo(candidate.foldEquity, 12);
    expect(other.foldEv).toBeCloseTo(candidate.foldEv, 12);
    expect(other.calledEv).toBeCloseTo(candidate.calledEv, 12);
    expect(other.callProbability).toBeCloseTo(candidate.callProbability, 12);
    expect(other.requiredEquity ?? -1).toBeCloseTo(candidate.requiredEquity ?? -1, 12);
    expect(other.showdownShare ?? -1).toBeCloseTo(candidate.showdownShare ?? -1, 12);
    expect(other.breakdown).toHaveLength(candidate.breakdown.length);
    candidate.breakdown.forEach((entry, position) => {
      expect(other.breakdown[position].outcome).toBe(entry.outcome);
      expect(other.breakdown[position].probability).toBeCloseTo(entry.probability, 12);
      expect(other.breakdown[position].averagePayoff).toBeCloseTo(entry.averagePayoff, 12);
    });
  });
}

describe('WASM EV parity', () => {
  it('matches a fixed-hand river call', () => {
    const { ts, wasm } = runBoth(
      config({
        players: [
          fixedPlayer(0, 'Hero', '2c 3d', { totalCommitted: 50 }),
          fixedPlayer(1, 'Villain', '4h 5d', { totalCommitted: 100, committedStreet: 50 }),
        ],
        board: parseCards('As Ks Qs Js Ts'),
        currentPotLayers: [{ amount: 150, eligiblePlayerIds: [0, 1] }],
        currentBet: 50,
        candidates: [{ kind: 'call' }],
        trials: 1000,
      }),
    );
    expectParity(ts, wasm);
  });

  it('matches belief players, profiles, and aggressive candidates on a flop', () => {
    const players = [
      beliefPlayer(0, 'Hero', '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+'),
      beliefPlayer(1, 'Tight', 'TT+,AJs+,KQs,AKo', { profileId: 'tight' }),
      beliefPlayer(2, 'Bluffy', '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+', {
        profileId: 'bluffy',
        totalCommitted: 100,
      }),
      fixedPlayer(3, 'Short', 'Ac Ad', { totalCommitted: 100, allIn: true }),
    ];
    const candidates: HeroCandidate[] = [
      { kind: 'fold' },
      { kind: 'check' },
      { kind: 'bet', amount: 100 },
      { kind: 'bet', amount: 300 },
    ];
    const { ts, wasm } = runBoth(
      config({
        players,
        board: parseCards('Ah 7d 2c'),
        currentPotLayers: [{ amount: 200, eligiblePlayerIds: [0, 1, 2, 3] }],
        candidates,
        trials: 2_000,
      }),
    );
    expectParity(ts, wasm);
  });

  it('matches preflop bucket-based fold equity', () => {
    const { ts, wasm } = runBoth(
      config({
        players: [
          beliefPlayer(0, 'Hero', 'QQ+,AKs,AKo'),
          beliefPlayer(1, 'V1', '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+'),
          beliefPlayer(2, 'V2', 'TT+,AJs+,KQs,AKo', { totalCommitted: 50 }),
        ],
        currentBet: 0,
        currentPotLayers: [{ amount: 50, eligiblePlayerIds: [0, 1, 2] }],
        candidates: [{ kind: 'check' }, { kind: 'bet', amount: 50 }, { kind: 'bet', amount: 150 }],
        trials: 2_000,
        seed: 77,
      }),
    );
    expectParity(ts, wasm);
  });
});
