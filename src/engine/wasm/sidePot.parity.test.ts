import { describe, expect, it } from 'vitest';
import { COMBO_CLASS, COMBO_COUNT, type Card } from '../cards';
import {
  SidePotEquityEngine,
  type SidePotEquityConfig,
  type SidePotPlayerSpec,
} from '../equity/sidePotEquity';
import { parseRange } from '../notation';
import { forceWasmEngine, getCore } from '../../wasm/core';
import { WasmSidePotEngine } from './sidePotAdapter';

forceWasmEngine();

function beliefFromNotation(text: string): Float32Array {
  const weights = parseRange(text).weights;
  const belief = new Float32Array(COMBO_COUNT);
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    belief[combo] = weights[COMBO_CLASS[combo]];
  }
  return belief;
}

const WIDE = beliefFromNotation('22+,A2s+,K9s+,KQo,QTs+,JTs,T9s,98s,ATo+,KJo+');
const TIGHT = beliefFromNotation('TT+,AJs+,KQs,AKo');

function runBoth(config: SidePotEquityConfig): {
  ts: ReturnType<SidePotEquityEngine['result']>;
  wasm: ReturnType<WasmSidePotEngine['result']>;
} {
  const core = getCore();
  if (!core) throw new Error('WASM core is not initialized');
  const ts = new SidePotEquityEngine(config);
  const wasm = new WasmSidePotEngine(config, core);
  for (let guard = 0; guard < 10_000 && !ts.done; guard++) ts.step(100_000);
  for (let guard = 0; guard < 10_000 && !wasm.done; guard++) wasm.step(100_000);
  return { ts: ts.result(), wasm: wasm.result() };
}

function expectParity(
  ts: ReturnType<SidePotEquityEngine['result']>,
  wasm: ReturnType<WasmSidePotEngine['result']>,
): void {
  expect(wasm.trials).toBe(ts.trials);
  expect(wasm.totalPot).toBe(ts.totalPot);
  ts.players.forEach((player, index) => {
    const other = wasm.players[index];
    expect(other.id).toBe(player.id);
    expect(other.label).toBe(player.label);
    expect(other.equity).toBeCloseTo(player.equity, 12);
    expect(other.chipsEv).toBeCloseTo(player.chipsEv, 12);
    expect(other.win).toBeCloseTo(player.win, 12);
    expect(other.tie).toBeCloseTo(player.tie, 12);
    expect(other.ci95).toBeCloseTo(player.ci95, 12);
    expect(other.byLayer).toHaveLength(player.byLayer.length);
    player.byLayer.forEach((value, layer) => {
      expect(other.byLayer[layer]).toBeCloseTo(value, 12);
    });
  });
}

const BOARD: Card[] = [12 * 4 + 2, 11 * 4 + 3, 7 * 4];

describe('WASM side-pot equity parity', () => {
  it('matches four players with a side pot on a flop', () => {
    const players: SidePotPlayerSpec[] = [
      { id: 0, label: 'Hero', belief: WIDE },
      { id: 1, label: 'V2', belief: TIGHT },
      { id: 2, label: 'V3', belief: WIDE },
      { id: 3, label: 'V4', fixedHand: [4 * 4, 4 * 4 + 1] as const },
    ];
    const { ts, wasm } = runBoth({
      players,
      board: BOARD,
      deadCards: [],
      potLayers: [
        { amount: 300, eligiblePlayerIds: [0, 1, 2, 3] },
        { amount: 200, eligiblePlayerIds: [0, 2, 3] },
        { amount: 100, eligiblePlayerIds: [0, 3] },
      ],
      trials: 3_000,
      seed: 99,
    });
    expectParity(ts, wasm);
  });

  it('matches all-in short stacks and dead cards preflop', () => {
    const players: SidePotPlayerSpec[] = [
      { id: 3, label: 'Short', belief: TIGHT },
      { id: 7, label: 'Mid', belief: WIDE },
      { id: 9, label: 'Big', belief: TIGHT },
    ];
    const { ts, wasm } = runBoth({
      players,
      board: [],
      deadCards: [0, 51],
      potLayers: [
        { amount: 150, eligiblePlayerIds: [3, 7, 9] },
        { amount: 450, eligiblePlayerIds: [7, 9] },
      ],
      trials: 2_500,
      seed: 5,
    });
    expectParity(ts, wasm);
  });

  it('maps validation errors to SidePotEquityError codes', () => {
    const core = getCore();
    if (!core) throw new Error('WASM core is not initialized');
    expect(
      () =>
        new WasmSidePotEngine(
          {
            players: [
              { id: 0, label: 'A', belief: WIDE },
              { id: 0, label: 'B', belief: TIGHT },
            ],
            board: [],
            potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
            trials: 10,
            seed: 1,
          },
          core,
        ),
    ).toThrowError(expect.objectContaining({ code: 'INVALID_PLAYER' }));
    expect(
      () =>
        new WasmSidePotEngine(
          {
            players: [
              { id: 0, label: 'A', belief: new Float32Array(COMBO_COUNT) },
              { id: 1, label: 'B', belief: TIGHT },
            ],
            board: [],
            potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
            trials: 10,
            seed: 1,
          },
          core,
        ),
    ).toThrowError(expect.objectContaining({ code: 'INVALID_BELIEF' }));
  });
});
