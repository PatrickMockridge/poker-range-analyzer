import { test } from 'vitest';
import { MonteCarloEngine, type PlayerSpec } from '../equity';
import { VariantEquityEngine, type VariantEquityPlayerSpec } from '../equity/variantEquity';
import { evaluate7 } from '../evaluator';
import { parseRange } from '../notation';
import { parseVariantRange } from '../variant/notation';
import { expandVariantRange } from '../variant/sparseRange';
import { forceWasmEngine, getCore } from '../../wasm/core';
import { WasmEquityEngine } from '../wasm/equityAdapter';
import { WasmVariantEquityEngine } from '../wasm/variantEquityAdapter';

const WIDE = parseRange('22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+').weights;
const TIGHT = parseRange('TT+,AJs+,KQs,AKo').weights;

const player = (label: string, weights: Uint8Array): PlayerSpec => ({ label, weights });

forceWasmEngine();
const CORE = getCore();
if (!CORE) throw new Error('WASM core is not initialized');

const BOARD = [12 * 4 + 2, 11 * 4 + 3, 7 * 4];

function runTsEquity(players: PlayerSpec[], board: number[], trials: number): void {
  const engine = new MonteCarloEngine({ players, board, trials, seed: 2 });
  while (!engine.done) engine.step(100_000);
  engine.result();
}

function runWasmEquity(players: PlayerSpec[], board: number[], trials: number): void {
  const engine = new WasmEquityEngine({ players, board, trials, seed: 2 }, CORE!);
  while (!engine.done) engine.step(100_000);
  engine.result();
}

const omahaBelief = (text: string) =>
  expandVariantRange(parseVariantRange(text, 'omaha-hilo', 4).range, 4);
const omahaPlayers: VariantEquityPlayerSpec[] = [
  { id: 0, label: 'Hero', belief: omahaBelief('AA**,KK**') },
  { id: 1, label: 'V1', belief: omahaBelief('A2**,QJ**') },
  { id: 2, label: 'V2', belief: omahaBelief('AKQJ/ds,9876/ds') },
];

function runTsOmaha(): void {
  const engine = new VariantEquityEngine({
    variant: 'omaha-hilo',
    players: omahaPlayers,
    board: BOARD,
    potLayers: [{ amount: 300, eligiblePlayerIds: [0, 1, 2] }],
    trials: 400,
    seed: 3,
  });
  while (!engine.done) engine.step(10_000);
  engine.result();
}

function runWasmOmaha(): void {
  const engine = new WasmVariantEquityEngine(
    {
      variant: 'omaha-hilo',
      players: omahaPlayers,
      board: BOARD,
      potLayers: [{ amount: 300, eligiblePlayerIds: [0, 1, 2] }],
      trials: 400,
      seed: 3,
    },
    CORE!,
  );
  while (!engine.done) engine.step(10_000);
  engine.result();
}

const hands: number[][] = [];
{
  let state = 123456789;
  const rand = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let hand = 0; hand < 1000; hand++) {
    const deck = Array.from({ length: 52 }, (_, index) => index);
    for (let i = 0; i < 7; i++) {
      const j = i + Math.floor(rand() * (52 - i));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    hands.push(deck.slice(0, 7));
  }
}

let sink = 0;

test('WASM vs TypeScript throughput', async ({ bench }) => {
  await bench('evaluate7: 1,000 hands (TS)', () => {
    let acc = 0;
    for (const hand of hands)
      acc += evaluate7(hand[0], hand[1], hand[2], hand[3], hand[4], hand[5], hand[6]);
    sink += acc;
  }).run();

  await bench('evaluate7: 1,000 hands (WASM)', () => {
    let acc = 0;
    for (const hand of hands) {
      acc += CORE!.evaluate7(hand[0], hand[1], hand[2], hand[3], hand[4], hand[5], hand[6]);
    }
    sink += acc;
  }).run();

  await bench('equity: 10 players preflop, 5k trials (TS)', () => {
    runTsEquity(
      Array.from({ length: 10 }, (_, index) =>
        player(`Seat ${index + 1}`, index % 2 === 0 ? WIDE : TIGHT),
      ),
      [],
      5_000,
    );
  }).run();

  await bench('equity: 10 players preflop, 5k trials (WASM)', () => {
    runWasmEquity(
      Array.from({ length: 10 }, (_, index) =>
        player(`Seat ${index + 1}`, index % 2 === 0 ? WIDE : TIGHT),
      ),
      [],
      5_000,
    );
  }).run();

  await bench('equity: 6 players flop, 5k trials (TS)', () => {
    runTsEquity(
      [WIDE, TIGHT, WIDE, TIGHT, WIDE, TIGHT].map((weights, index) =>
        player(`Seat ${index + 1}`, weights),
      ),
      BOARD,
      5_000,
    );
  }).run();

  await bench('equity: 6 players flop, 5k trials (WASM)', () => {
    runWasmEquity(
      [WIDE, TIGHT, WIDE, TIGHT, WIDE, TIGHT].map((weights, index) =>
        player(`Seat ${index + 1}`, weights),
      ),
      BOARD,
      5_000,
    );
  }).run();

  await bench('Omaha Hi-Lo equity: 3 players, 400 trials (TS)', () => {
    runTsOmaha();
  }).run();

  await bench('Omaha Hi-Lo equity: 3 players, 400 trials (WASM)', () => {
    runWasmOmaha();
  }).run();

  void sink;
});
