import { describe, expect, it } from 'vitest';
import { runEquityJob, runVariantEquityJob } from '../runJobs';
import { parseRange } from '../notation';
import { parseVariantRange } from '../variant/notation';
import { expandVariantRange } from '../variant/sparseRange';
import { forceTsEngine, forceWasmEngine } from '../../wasm/core';

const WIDE = parseRange('22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+').weights;
const TIGHT = parseRange('TT+,AJs+,KQs,AKo').weights;

describe('runJobs engine selection', () => {
  it('uses the WASM equity session when the core is ready', async () => {
    forceWasmEngine();
    const result = await runEquityJob({
      players: [WIDE, TIGHT, WIDE, TIGHT, WIDE, TIGHT].map((weights, index) => ({
        label: `Seat ${index + 1}`,
        weights,
      })),
      board: [12 * 4 + 2, 11 * 4 + 3, 7 * 4],
      trials: 600,
      seed: 5,
    });
    expect(result.trials).toBeGreaterThan(0);
    expect(result.players).toHaveLength(6);
    expect(
      Math.abs(result.players.reduce((sum, player) => sum + player.equity, 0) - 1),
    ).toBeLessThan(1e-9);
  });

  it('falls back to the TypeScript equity session when WASM is off', async () => {
    forceTsEngine(true);
    const result = await runEquityJob({
      players: [
        { label: 'A', weights: WIDE },
        { label: 'B', weights: TIGHT },
      ],
      board: [],
      trials: 300,
      seed: 9,
    });
    expect(result.trials).toBeGreaterThan(0);
  });

  it('runs a WASM Omaha variant job', async () => {
    forceWasmEngine();
    const belief = (text: string) =>
      expandVariantRange(parseVariantRange(text, 'omaha-hilo', 4).range, 4);
    const result = await runVariantEquityJob({
      variant: 'omaha-hilo',
      players: [
        { id: 0, label: 'Hero', belief: belief('AA**,KK**') },
        { id: 1, label: 'V1', belief: belief('A2**,QJ**') },
      ],
      board: [12 * 4 + 2, 11 * 4 + 3, 7 * 4],
      potLayers: [{ amount: 200, eligiblePlayerIds: [0, 1] }],
      trials: 300,
      seed: 4,
    });
    expect(result.trials).toBeGreaterThan(0);
    expect(result.players).toHaveLength(2);
  });
});
