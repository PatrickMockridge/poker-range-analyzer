import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILES } from '../belief/policy';
import { parseCards } from '../cards';
import {
  VariantEvEngine,
  type VariantEvConfig,
  type VariantEvPlayerSpec,
} from '../ev/variantCandidateEv';
import { parseVariantRange } from '../variant/notation';
import { expandVariantRange } from '../variant/sparseRange';
import { forceWasmEngine, getCore } from '../../wasm/core';
import { WasmVariantEvEngine } from './variantEvAdapter';

forceWasmEngine();

const fixed = (text: string) => parseCards(text);

const player = (
  id: number,
  label: string,
  over: Partial<VariantEvPlayerSpec>,
): VariantEvPlayerSpec => ({
  id,
  label,
  profileId: 'balanced',
  stack: 1000,
  totalCommitted: 50,
  committedStreet: 0,
  allIn: false,
  folded: false,
  ...over,
});

const fixedPlayer = (
  id: number,
  label: string,
  text: string,
  over: Partial<VariantEvPlayerSpec> = {},
) => player(id, label, { fixedHand: fixed(text), ...over });

const beliefPlayer = (
  id: number,
  label: string,
  text: string,
  over: Partial<VariantEvPlayerSpec> = {},
) =>
  player(id, label, {
    belief: expandVariantRange(parseVariantRange(text, 'omaha-hilo', 4).range, 4),
    ...over,
  });

function runBoth(config: VariantEvConfig): {
  ts: ReturnType<VariantEvEngine['result']>;
  wasm: ReturnType<WasmVariantEvEngine['result']>;
} {
  const core = getCore();
  if (!core) throw new Error('WASM core is not initialized');
  const ts = new VariantEvEngine(config);
  const wasm = new WasmVariantEvEngine(config, core);
  for (let guard = 0; guard < 10_000 && !ts.done; guard++) ts.step(100_000);
  for (let guard = 0; guard < 10_000 && !wasm.done; guard++) wasm.step(100_000);
  return { ts: ts.result(), wasm: wasm.result() };
}

function expectParity(
  ts: ReturnType<VariantEvEngine['result']>,
  wasm: ReturnType<WasmVariantEvEngine['result']>,
): void {
  expect(wasm.trials).toBe(ts.trials);
  expect(wasm.hiLo).toBe(ts.hiLo);
  ts.candidates.forEach((candidate, index) => {
    const other = wasm.candidates[index];
    expect(other.id).toBe(candidate.id);
    expect(other.kind).toBe(candidate.kind);
    expect(other.ev).toBeCloseTo(candidate.ev, 12);
    expect(other.ci95).toBeCloseTo(candidate.ci95, 12);
    expect(other.foldEquity).toBeCloseTo(candidate.foldEquity, 12);
    expect(other.foldEv).toBeCloseTo(candidate.foldEv, 12);
    expect(other.calledEv).toBeCloseTo(candidate.calledEv, 12);
    expect(other.callProbability).toBeCloseTo(candidate.callProbability, 12);
    expect(other.requiredEquity ?? -1).toBeCloseTo(candidate.requiredEquity ?? -1, 12);
    expect(other.heroHighShare).toBeCloseTo(candidate.heroHighShare, 12);
    expect(other.heroLowShare).toBeCloseTo(candidate.heroLowShare, 12);
  });
}

describe('WASM variant EV parity', () => {
  it('matches fixed-hand Omaha fold/check/bet', () => {
    const { ts, wasm } = runBoth({
      variant: 'omaha-hilo',
      heroId: 0,
      players: [fixedPlayer(0, 'Hero', 'As 5d 6c 7c'), fixedPlayer(1, 'Villain', 'Kd Qh Js Td')],
      board: fixed('2c 3d 4h 8s Kc'),
      currentBet: 0,
      candidates: [
        { id: 'fold', label: 'Fold', kind: 'fold', amount: 0 },
        { id: 'check', label: 'Check', kind: 'check', amount: 0 },
        { id: 'bet', label: 'Bet 50', kind: 'bet', amount: 50 },
      ],
      trials: 50,
      seed: 7,
      profiles: new Map([['balanced', DEFAULT_PROFILES.get('balanced')!]]),
    });
    expectParity(ts, wasm);
  });

  it('matches a call and required equity', () => {
    const { ts, wasm } = runBoth({
      variant: 'omaha-hilo',
      heroId: 0,
      players: [
        fixedPlayer(0, 'Hero', 'As 5d 6c 7c', { totalCommitted: 50 }),
        fixedPlayer(1, 'Villain', 'Kd Qh Js Td', {
          totalCommitted: 100,
          committedStreet: 50,
        }),
      ],
      board: fixed('2c 3d 4h 8s Kc'),
      currentBet: 50,
      candidates: [{ id: 'call', label: 'Call 50', kind: 'call', amount: 50 }],
      trials: 50,
      seed: 11,
      profiles: new Map([['balanced', DEFAULT_PROFILES.get('balanced')!]]),
    });
    expectParity(ts, wasm);
  });

  it('matches Omaha belief ranges with fold/call responders', () => {
    const { ts, wasm } = runBoth({
      variant: 'omaha-hilo',
      heroId: 0,
      players: [
        beliefPlayer(0, 'Hero', 'AA**,KK**'),
        beliefPlayer(1, 'Tight', 'A2**,QJ**', { profileId: 'tight' }),
        fixedPlayer(2, 'Short', 'Ac Ad Kh Qd', {
          totalCommitted: 100,
          allIn: true,
        }),
      ],
      board: [],
      currentBet: 0,
      candidates: [
        { id: 'check', label: 'Check', kind: 'check', amount: 0 },
        { id: 'bet', label: 'Bet 50', kind: 'bet', amount: 50 },
        { id: 'raise', label: 'Raise to 100', kind: 'raise', amount: 0, raiseTo: 100 },
      ],
      trials: 1_500,
      seed: 31,
      profiles: DEFAULT_PROFILES,
    });
    expectParity(ts, wasm);
  });

  it('matches post-draw fixed-hand EV', () => {
    const { ts, wasm } = runBoth({
      variant: 'five-card-draw',
      heroId: 0,
      players: [
        fixedPlayer(0, 'Hero', 'As Ad 2c 3d 4h'),
        fixedPlayer(1, 'Villain', 'Ks Qh Js 9d 8c'),
      ],
      board: [],
      currentBet: 0,
      candidates: [
        { id: 'check', label: 'Check', kind: 'check', amount: 0 },
        { id: 'bet', label: 'Bet 50', kind: 'bet', amount: 50 },
      ],
      trials: 50,
      seed: 3,
      profiles: new Map([['balanced', DEFAULT_PROFILES.get('balanced')!]]),
    });
    expectParity(ts, wasm);
  });
});
