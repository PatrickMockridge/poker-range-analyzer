import { describe, expect, it } from 'vitest';
import { evaluate5, evaluate6, evaluate7 } from '../evaluator';
import { evaluateOmahaHigh, evaluateOmahaLow } from '../evaluatorOmaha';
import { STRAIGHT_HIGH } from '../evaluatorTables';
import { Rng } from '../rng';
import { forceWasmEngine, getCore, type WasmCore } from '../../wasm/core';

forceWasmEngine();

function core(): WasmCore {
  const wasm = getCore();
  if (!wasm) throw new Error('WASM core is not initialized');
  return wasm;
}

const DECK = Array.from({ length: 52 }, (_, index) => index);

function shuffled(rng: Rng, count: number): number[] {
  const deck = DECK.slice();
  for (let i = 0; i < count; i++) {
    const j = i + rng.nextInt(52 - i);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, count);
}

function drawDistinct(rng: Rng, used: Set<number>, count: number): number[] {
  const deck = DECK.filter((card) => !used.has(card));
  const result: number[] = [];
  while (result.length < count) {
    const card = deck[rng.nextInt(deck.length)];
    if (!result.includes(card)) {
      result.push(card);
      used.add(card);
    }
  }
  return result;
}

describe('WASM evaluator parity', () => {
  it('matches evaluate5 on random hands', () => {
    const wasm = core();
    const rng = new Rng(1);
    for (let i = 0; i < 20_000; i++) {
      const [a, b, c, d, e] = shuffled(rng, 5);
      expect(wasm.evaluate5(a, b, c, d, e)).toBe(evaluate5(a, b, c, d, e));
    }
  });

  it('matches evaluate6 on random hands', () => {
    const wasm = core();
    const rng = new Rng(2);
    for (let i = 0; i < 20_000; i++) {
      const [a, b, c, d, e, f] = shuffled(rng, 6);
      expect(wasm.evaluate6(a, b, c, d, e, f)).toBe(evaluate6(a, b, c, d, e, f));
    }
  });

  it('matches evaluate7 on random hands', () => {
    const wasm = core();
    const rng = new Rng(3);
    for (let i = 0; i < 20_000; i++) {
      const [a, b, c, d, e, f, g] = shuffled(rng, 7);
      expect(wasm.evaluate7(a, b, c, d, e, f, g)).toBe(evaluate7(a, b, c, d, e, f, g));
    }
  });

  it('matches the straight table for every mask', () => {
    const wasm = core();
    for (let mask = 0; mask < 8192; mask++) {
      expect(wasm.straight_high(mask)).toBe(STRAIGHT_HIGH[mask]);
    }
  });

  it('matches Omaha high and low on random boards', () => {
    const wasm = core();
    const rng = new Rng(4);
    for (let i = 0; i < 4_000; i++) {
      const hole = shuffled(rng, 4);
      const boardLength = 3 + rng.nextInt(3);
      const used = new Set(hole);
      const boardCards = drawDistinct(rng, used, boardLength);
      expect(wasm.evaluate_omaha_high(new Uint8Array(hole), new Uint8Array(boardCards))).toBe(
        evaluateOmahaHigh(hole, boardCards),
      );
      expect(wasm.evaluate_omaha_low(new Uint8Array(hole), new Uint8Array(boardCards))).toBe(
        evaluateOmahaLow(hole, boardCards),
      );
    }
  });
});

describe('WASM RNG parity', () => {
  it('matches next() for multiple seeds', () => {
    const wasm = core();
    for (const seed of [0, 1, 42, 0xdeadbeef, 0xffffffff]) {
      const values = wasm.rng_values(seed, 2_000);
      const rng = new Rng(seed);
      for (const value of values) {
        expect(value).toBe(rng.next());
      }
    }
  });

  it('matches nextInt() for dense samplers', () => {
    const wasm = core();
    for (const n of [2, 52, 1326]) {
      const values = wasm.rng_ints(123456, n, 2_000);
      const rng = new Rng(123456);
      for (const value of values) {
        expect(value).toBe(rng.nextInt(n));
      }
    }
  });
});
