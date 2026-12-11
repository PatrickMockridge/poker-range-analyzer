import { describe, expect, it } from 'vitest';
import { omahaFeatureOf } from '../belief/omahaFeatures';
import { comboRank } from '../variant/combinadics';
import { Rng } from '../rng';
import { forceWasmEngine, getCore } from '../../wasm/core';

forceWasmEngine();

const DECK = Array.from({ length: 52 }, (_, index) => index);

function drawDistinct(rng: Rng, count: number, used: Set<number>): number[] {
  const out: number[] = [];
  while (out.length < count) {
    const card = DECK[rng.nextInt(52)];
    if (used.has(card)) continue;
    used.add(card);
    out.push(card);
  }
  return out;
}

const HIGH_BUCKETS = ['value', 'medium', 'draw', 'air'];
const LOW_BUCKETS = ['made', 'draw', 'none'];

describe('WASM Omaha feature parity', () => {
  it('matches preflop and postflop features', () => {
    const core = getCore();
    if (!core) throw new Error('WASM core is not initialized');
    const rng = new Rng(88);
    for (const boardLength of [0, 3, 4, 5]) {
      for (let iteration = 0; iteration < 150; iteration++) {
        const used = new Set<number>();
        const hole = drawDistinct(rng, 4, used);
        const board = drawDistinct(rng, boardLength, used);
        const expected = omahaFeatureOf(hole, board);
        const packet = core.omaha_feature_packet(
          Uint32Array.of(comboRank(hole)),
          4,
          Uint8Array.from(board),
        );
        expect(packet[0]).toBe(expected.highScore);
        expect(packet[1]).toBe(expected.highCategory);
        expect(HIGH_BUCKETS[packet[2]]).toBe(expected.highBucket);
        expect(packet[3]).toBe(expected.lowScore);
        expect(LOW_BUCKETS[packet[4]]).toBe(expected.lowBucket);
        expect(packet[5] !== 0).toBe(expected.twoWay);
        expect(packet[6]).toBeCloseTo(expected.highDrawQuality, 12);
        expect(packet[7]).toBeCloseTo(expected.lowDrawQuality, 12);
        expect(packet[8]).toBe(expected.policyBucket);
      }
    }
  });
});
