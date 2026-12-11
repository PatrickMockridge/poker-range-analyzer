import { test } from 'vitest';
import type { PlayerSpec } from '../equity';
import { runEquity } from '../equity';
import { parseRange } from '../notation';
import { emptyRange } from '../range';

const WIDE = parseRange('22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+').weights;
const TIGHT = parseRange('TT+,AJs+,KQs,AKo').weights;

const player = (label: string, weights: Uint8Array): PlayerSpec => ({ label, weights });
const fixed = (label: string, cards: [number, number]): PlayerSpec => ({
  label,
  weights: emptyRange(),
  fixedHand: cards,
});

const BOARD = [12 * 4 + 2, 11 * 4 + 3, 7 * 4 + 0]; // Ah Kd 9c-ish valid distinct cards

test('equity throughput', async ({ bench }) => {
  await bench('2 players preflop (fixed AA vs KK), 5k trials', () => {
    runEquity({
      players: [fixed('AA', [48, 49]), fixed('KK', [44, 45])],
      board: [],
      trials: 5000,
      seed: 1,
    });
  }).run();

  await bench('6 players on a flop, 5k trials', () => {
    runEquity({
      players: [
        player('Hero', WIDE),
        player('V2', TIGHT),
        player('V3', WIDE),
        player('V4', TIGHT),
        player('V5', WIDE),
        player('V6', TIGHT),
      ],
      board: BOARD,
      trials: 5000,
      seed: 2,
    });
  }).run();

  await bench('10 players preflop, 5k trials', () => {
    runEquity({
      players: [
        player('Hero', WIDE),
        player('V2', WIDE),
        player('V3', TIGHT),
        player('V4', WIDE),
        player('V5', TIGHT),
        player('V6', WIDE),
        player('V7', TIGHT),
        player('V8', WIDE),
        player('V9', TIGHT),
        player('V10', WIDE),
      ],
      board: [],
      trials: 5000,
      seed: 3,
    });
  }).run();
});
