import { describe, expect, it } from 'vitest';
import { MonteCarloEngine, type EquityConfig, type PlayerSpec } from '../equity';
import { parseRange } from '../notation';
import { emptyRange } from '../range';
import { forceWasmEngine, getCore } from '../../wasm/core';
import { WasmEquityEngine } from './equityAdapter';

forceWasmEngine();

const WIDE = parseRange('22+,A2s+,K9s+,KQo,QTs+,JTs,T9s,98s,ATo+,KJo+').weights;
const TIGHT = parseRange('TT+,AJs+,KQs,AKo').weights;

function rangePlayer(label: string, weights: Uint8Array): PlayerSpec {
  return { label, weights };
}

function fixedPlayer(label: string, cards: [number, number]): PlayerSpec {
  return { label, weights: emptyRange(), fixedHand: cards };
}

function runBoth(config: EquityConfig): {
  ts: ReturnType<MonteCarloEngine['result']>;
  wasm: ReturnType<WasmEquityEngine['result']>;
} {
  const core = getCore();
  if (!core) throw new Error('WASM core is not initialized');
  const ts = new MonteCarloEngine(config);
  const wasm = new WasmEquityEngine(config, core);
  for (let guard = 0; guard < 10_000 && !ts.done; guard++) ts.step(100_000);
  for (let guard = 0; guard < 10_000 && !wasm.done; guard++) wasm.step(100_000);
  return { ts: ts.result(), wasm: wasm.result() };
}

function expectParity(
  ts: ReturnType<MonteCarloEngine['result']>,
  wasm: ReturnType<WasmEquityEngine['result']>,
): void {
  expect(wasm.trials).toBe(ts.trials);
  expect(wasm.players).toHaveLength(ts.players.length);
  ts.players.forEach((player, index) => {
    const other = wasm.players[index];
    expect(other.label).toBe(player.label);
    expect(other.equity).toBeCloseTo(player.equity, 12);
    expect(other.win).toBeCloseTo(player.win, 12);
    expect(other.tie).toBeCloseTo(player.tie, 12);
    expect(other.ci95).toBeCloseTo(player.ci95, 12);
  });
}

describe('WASM equity session parity', () => {
  it('matches fixed AA vs KK', () => {
    const { ts, wasm } = runBoth({
      players: [fixedPlayer('AA', [48, 49]), fixedPlayer('KK', [44, 45])],
      board: [],
      trials: 5_000,
      seed: 42,
    });
    expectParity(ts, wasm);
  });

  it('matches six players with ranges on a flop', () => {
    const board = [12 * 4 + 2, 11 * 4 + 3, 7 * 4];
    const { ts, wasm } = runBoth({
      players: [
        rangePlayer('Hero', WIDE),
        rangePlayer('V2', TIGHT),
        rangePlayer('V3', WIDE),
        rangePlayer('V4', TIGHT),
        rangePlayer('V5', WIDE),
        rangePlayer('V6', TIGHT),
      ],
      board,
      trials: 3_000,
      seed: 7,
    });
    expectParity(ts, wasm);
  });

  it('matches ten players preflop', () => {
    const players = Array.from({ length: 10 }, (_, index) =>
      rangePlayer(`Seat ${index + 1}`, index % 2 === 0 ? WIDE : TIGHT),
    );
    const { ts, wasm } = runBoth({ players, board: [], trials: 2_000, seed: 123 });
    expectParity(ts, wasm);
  });

  it('maps validation errors to EquityError codes', () => {
    const core = getCore();
    if (!core) throw new Error('WASM core is not initialized');
    expect(
      () =>
        new WasmEquityEngine(
          {
            players: [fixedPlayer('AA', [48, 49]), fixedPlayer('AA2', [48, 50])],
            board: [],
            trials: 10,
            seed: 1,
          },
          core,
        ),
    ).toThrowError(expect.objectContaining({ code: 'DUPLICATE_CARD' }));
  });
});
