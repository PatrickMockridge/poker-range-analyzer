// @spec P-SYNTAX
import { describe, expect, it } from 'vitest';
import type {
  JobRequest,
  SerializedEquityConfig,
  SerializedEvConfig,
  SerializedOutsConfig,
  SerializedSidePotConfig,
  SerializedVariantEquityConfig,
  SerializedVariantEvConfig,
  WorkerRequest,
  WorkerResponse,
  WorkerResult,
} from './protocol';

const equity: SerializedEquityConfig = {
  players: [{ label: 'hero', weights: new Uint8Array(169) }],
  board: [1, 2, 3],
  trials: 10,
  seed: 7,
};

const requests: JobRequest[] = [
  { type: 'equity', config: equity },
  { type: 'outs', config: {} as SerializedOutsConfig },
  { type: 'sidepot-equity', config: {} as SerializedSidePotConfig },
  { type: 'ev', config: {} as SerializedEvConfig },
  { type: 'variant-equity', config: {} as SerializedVariantEquityConfig },
  { type: 'variant-ev', config: {} as SerializedVariantEvConfig },
];

describe('worker protocol laws', () => {
  it('P-SYNTAX round-trips every request variant through structured clone', () => {
    expect(new Set(requests.map((request) => request.type)).size).toBe(6);
    for (const request of requests) {
      const message: WorkerRequest = { ...request, jobId: 42 } as WorkerRequest;
      const clone = structuredClone(message);
      expect(clone.type).toBe(request.type);
      expect(clone.jobId).toBe(42);
    }
  });

  it('P-SYNTAX preserves typed-array range weights', () => {
    const clone = structuredClone(requests[0]) as Extract<JobRequest, { type: 'equity' }>;
    expect(clone.config.players[0].weights).toBeInstanceOf(Uint8Array);
    expect(clone.config.players[0].weights).toHaveLength(169);
    expect(clone.config.seed).toBe(7);
  });

  it('P-SYNTAX round-trips cancellation and every response variant', () => {
    const cancel: WorkerRequest = { type: 'cancel', jobId: 3 };
    expect(structuredClone(cancel)).toEqual(cancel);

    const responses: WorkerResponse[] = [
      {
        type: 'progress',
        jobId: 1,
        phase: 'showdown',
        trialsDone: 10,
        trialsTotal: 20,
        elapsedMs: 5,
        equities: [0.5, 0.5],
      },
      { type: 'result', jobId: 1, result: { trials: 20 } as WorkerResult['result'] },
      { type: 'cancelled', jobId: 1 },
      { type: 'error', jobId: 1, code: 'E', message: 'bad', playerIndex: 0 },
    ];
    for (const response of responses) {
      const clone = structuredClone(response);
      expect(clone.type).toBe(response.type);
      expect(clone.jobId).toBe(1);
    }
  });
});
