import { describe, expect, it } from 'vitest';
import {
  VariantEquityEngine,
  type VariantEquityConfig,
  type VariantEquityPlayerSpec,
} from '../equity/variantEquity';
import { parseVariantRange } from '../variant/notation';
import { expandVariantRange } from '../variant/sparseRange';
import type { SparseBelief } from '../variant/types';
import { forceWasmEngine, getCore } from '../../wasm/core';
import { WasmVariantEquityEngine } from './variantEquityAdapter';

forceWasmEngine();

function omahaBelief(text: string): SparseBelief {
  return expandVariantRange(parseVariantRange(text, 'omaha-hilo', 4).range, 4);
}

function drawBelief(text: string): SparseBelief {
  return expandVariantRange(parseVariantRange(text, 'five-card-draw', 5).range, 5);
}

function runBoth(config: VariantEquityConfig): {
  ts: ReturnType<VariantEquityEngine['result']>;
  wasm: ReturnType<WasmVariantEquityEngine['result']>;
} {
  const core = getCore();
  if (!core) throw new Error('WASM core is not initialized');
  const ts = new VariantEquityEngine(config);
  const wasm = new WasmVariantEquityEngine(config, core);
  for (let guard = 0; guard < 10_000 && !ts.done; guard++) ts.step(100_000);
  for (let guard = 0; guard < 10_000 && !wasm.done; guard++) wasm.step(100_000);
  return { ts: ts.result(), wasm: wasm.result() };
}

function expectParity(
  ts: ReturnType<VariantEquityEngine['result']>,
  wasm: ReturnType<WasmVariantEquityEngine['result']>,
): void {
  expect(wasm.trials).toBe(ts.trials);
  expect(wasm.totalPot).toBe(ts.totalPot);
  expect(wasm.hiLo).toBe(ts.hiLo);
  expect(wasm.variant).toBe(ts.variant);
  ts.players.forEach((player, index) => {
    const other = wasm.players[index];
    expect(other.id).toBe(player.id);
    expect(other.label).toBe(player.label);
    expect(other.equity).toBeCloseTo(player.equity, 12);
    expect(other.chipsEv).toBeCloseTo(player.chipsEv, 12);
    expect(other.win).toBeCloseTo(player.win, 12);
    expect(other.tie).toBeCloseTo(player.tie, 12);
    expect(other.ci95).toBeCloseTo(player.ci95, 12);
    expect(other.highEquity).toBeCloseTo(player.highEquity, 12);
    expect(other.lowEquity).toBeCloseTo(player.lowEquity, 12);
    expect(other.scoop).toBeCloseTo(player.scoop, 12);
    expect(other.quartered).toBeCloseTo(player.quartered, 12);
    player.byLayer.forEach((value, layer) => {
      expect(other.byLayer[layer]).toBeCloseTo(value, 12);
    });
  });
}

describe('WASM variant equity parity', () => {
  it('matches Omaha Hi-Lo with side pots, a fixed hand and a folded seat', () => {
    const players: VariantEquityPlayerSpec[] = [
      { id: 0, label: 'Hero', belief: omahaBelief('AA**,KK**'), folded: false },
      { id: 1, label: 'V2', belief: omahaBelief('A2**,QJ**'), folded: false },
      {
        id: 2,
        label: 'V3',
        fixedHand: [12 * 4, 11 * 4 + 1, 10 * 4 + 2, 9 * 4 + 3] as const,
        folded: false,
      },
      { id: 3, label: 'Folded', folded: true },
    ];
    const { ts, wasm } = runBoth({
      variant: 'omaha-hilo',
      players,
      board: [2 * 4, 5 * 4 + 1, 7 * 4 + 2],
      deadCards: [0],
      potLayers: [
        { amount: 400, eligiblePlayerIds: [0, 1, 2] },
        { amount: 200, eligiblePlayerIds: [0, 1] },
      ],
      trials: 2_000,
      seed: 17,
    });
    expectParity(ts, wasm);
    expect(wasm.players[3].equity).toBe(0);
  });

  it('matches 5-card draw with a fixed hand', () => {
    const players: VariantEquityPlayerSpec[] = [
      { id: 10, label: 'Hero', belief: drawBelief('AA***,KK***'), folded: false },
      { id: 11, label: 'V2', belief: drawBelief('AKQJ9/flush,A2345/4flush'), folded: false },
      {
        id: 12,
        label: 'V3',
        fixedHand: [12 * 4, 11 * 4 + 1, 10 * 4 + 2, 9 * 4 + 3, 8 * 4] as const,
        folded: false,
      },
    ];
    const { ts, wasm } = runBoth({
      variant: 'five-card-draw',
      players,
      board: [],
      potLayers: [
        { amount: 300, eligiblePlayerIds: [10, 11, 12] },
        { amount: 150, eligiblePlayerIds: [10, 12] },
      ],
      trials: 1_500,
      seed: 23,
    });
    expectParity(ts, wasm);
  });
});
