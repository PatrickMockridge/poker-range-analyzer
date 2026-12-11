import { describe, expect, it } from 'vitest';
import { drawFeatureOf } from '../belief/drawFeatures';
import { buildPostDrawBelief } from '../belief/drawModel';
import { Rng } from '../rng';
import { parseVariantRange } from '../variant/notation';
import { expandVariantRange } from '../variant/sparseRange';
import { comboRank } from '../variant/combinadics';
import { UsedCards } from '../sampling';
import { forceTsEngine, forceWasmEngine, getCore } from '../../wasm/core';

const DECK = Array.from({ length: 52 }, (_, index) => index);

function randomHand(rng: Rng): number[] {
  const out: number[] = [];
  while (out.length < 5) {
    const card = DECK[rng.nextInt(52)];
    if (!out.includes(card)) out.push(card);
  }
  return out;
}

describe('WASM draw feature parity', () => {
  it('matches drawFeatureOf on random hands', () => {
    forceWasmEngine();
    const core = getCore();
    if (!core) throw new Error('WASM core is not initialized');
    const rng = new Rng(12);
    for (let iteration = 0; iteration < 2_000; iteration++) {
      const cards = randomHand(rng);
      const expected = drawFeatureOf(cards);
      const packet = core.draw_feature_packet(Uint32Array.of(comboRank(cards)), 5);
      expect(packet[0]).toBe(expected.score);
      expect(packet[1]).toBe(expected.category);
      expect(packet[2]).toBe(expected.pairRank);
      expect(packet[3]).toBe(expected.tripsRank);
      expect(packet[4]).toBe(expected.maxSuit);
      expect(packet[5] !== 0).toBe(expected.flushDraw);
      expect(['none', 'gutshot', 'oesd', 'double-gutshot'][packet[6]]).toBe(expected.straightDraw);
      expect(packet[7]).toBeCloseTo(expected.drawQuality, 12);
      expect(packet[8]).toBe(expected.highCards);
      expect(packet[9]).toBe(expected.drawCountHint);
      expect(packet[10]).toBe(expected.bucket);
    }
  });
});

describe('WASM post-draw belief parity', () => {
  it('matches the TypeScript sampler for the same seed', () => {
    const belief = expandVariantRange(
      parseVariantRange('AA***,KK***,AKQJ9/flush,A2345/4flush', 'five-card-draw', 5).range,
      5,
    );
    for (const drawCount of [0, 1, 2, 3, 5]) {
      forceTsEngine(true);
      const ts = buildPostDrawBelief(belief, drawCount, new UsedCards(), 300, new Rng(4242));
      forceWasmEngine();
      const core = getCore();
      if (!core) throw new Error('WASM core is not initialized');
      const packet = core.build_post_draw(
        belief.comboIds,
        belief.weights,
        drawCount,
        0,
        0,
        300,
        4242,
      );
      const count = packet[0];
      expect(count).toBe(ts.comboIds.length);
      for (let index = 0; index < count; index++) {
        expect(packet[1 + index]).toBe(ts.comboIds[index]);
        expect(packet[1 + count + index]).toBeCloseTo(ts.weights[index], 6);
      }
    }
  });
});
