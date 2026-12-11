import { describe, expect, it } from 'vitest';
import { parseCards, type Card } from '../cards';
import { analyzeOutsVsField, type OutsVsFieldReport } from '../draws';
import type { PlayerSpec } from '../equity';
import { parseRange } from '../notation';
import { emptyRange } from '../range';
import { forceWasmEngine, getCore } from '../../wasm/core';
import { runOutsWasm } from './outsAdapter';

forceWasmEngine();

const WIDE = parseRange('22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+').weights;
const TIGHT = parseRange('TT+,AJs+,KQs,AKo').weights;

function villain(label: string, weights: Uint8Array): PlayerSpec {
  return { label, weights };
}

function fixedVillain(label: string, text: string): PlayerSpec {
  const cards = parseCards(text);
  return { label, weights: emptyRange(), fixedHand: [cards[0], cards[1]] };
}

function compare(ts: OutsVsFieldReport, wasm: OutsVsFieldReport): void {
  expect(wasm.baseline).toBeCloseTo(ts.baseline, 12);
  expect(wasm.trialsPerCandidate).toBe(ts.trialsPerCandidate);
  expect(wasm.outs).toHaveLength(ts.outs.length);
  ts.outs.forEach((entry, index) => {
    const other = wasm.outs[index];
    expect(other.card).toBe(entry.card);
    expect(other.equity).toBeCloseTo(entry.equity, 12);
    expect(other.delta).toBeCloseTo(entry.delta, 12);
    expect(other.tags).toEqual(entry.tags);
    expect(other.label).toBe(entry.label);
  });
}

describe('WASM outs parity', () => {
  it('matches hero outs against a two-villain flop field', () => {
    const core = getCore();
    if (!core) throw new Error('WASM core is not initialized');
    const hero = parseCards('Ah Kh') as [Card, Card];
    const board = parseCards('Qh 7h 2c');
    const villains = [villain('V1', WIDE), villain('V2', TIGHT)];
    const options = { seed: 2024, threshold: 0.02, maxEvaluations: 300_000 };
    const ts = analyzeOutsVsField(hero, board, villains, options);
    const wasm = runOutsWasm({ hero, board, villains, ...options }, core);
    compare(ts, wasm);
  });

  it('matches a fixed villain and a river board with no outs', () => {
    const core = getCore();
    if (!core) throw new Error('WASM core is not initialized');
    const hero = parseCards('9s 9d') as [Card, Card];
    const board = parseCards('9c 4h 2s 7d Kd');
    const villains = [fixedVillain('V1', 'As Ad')];
    const options = { seed: 9 };
    const ts = analyzeOutsVsField(hero, board, villains, options);
    const wasm = runOutsWasm({ hero, board, villains, ...options }, core);
    compare(ts, wasm);
    expect(wasm.outs).toHaveLength(0);
  });
});
