import { test } from 'vitest';
import { evaluate7 } from '../evaluator';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);
const HANDS: number[][] = [];
for (let h = 0; h < 1000; h++) {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 0; i < 7; i++) {
    const j = i + Math.floor(rand() * (52 - i));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  HANDS.push(deck.slice(0, 7));
}

let sink = 0;

test('evaluate7 throughput', async ({ bench }) => {
  await bench('1,000 seven-card hands', () => {
    let acc = 0;
    for (const h of HANDS) {
      acc += evaluate7(h[0], h[1], h[2], h[3], h[4], h[5], h[6]);
    }
    sink += acc;
  }).run();
});
