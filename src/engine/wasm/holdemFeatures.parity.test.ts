import { describe, expect, it } from 'vitest';
import { BoardFeatureCache } from '../belief/features';
import { parseCards } from '../cards';
import { forceTsEngine, forceWasmEngine } from '../../wasm/core';

describe('WASM Hold’em feature table parity', () => {
  it('matches preflop, flop, turn, and river tables', () => {
    const boards = [
      [],
      parseCards('Ah 7d 2c'),
      parseCards('Ah 7d 2c Ts'),
      parseCards('Ah 7d 2c Ts 9h'),
    ];
    for (const board of boards) {
      forceTsEngine(true);
      const ts = new BoardFeatureCache().get(board);
      forceWasmEngine();
      const wasm = new BoardFeatureCache().get(board);
      expect(wasm.valid).toEqual(ts.valid);
      expect(wasm.category).toEqual(ts.category);
      expect(wasm.percentile).toEqual(ts.percentile);
      expect(wasm.bucket).toEqual(ts.bucket);
      expect(wasm.drawFlags).toEqual(ts.drawFlags);
      expect(wasm.overcards).toEqual(ts.overcards);
      expect(wasm.score).toEqual(ts.score);
    }
  });
});
