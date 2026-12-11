// @spec P-POOL P-NAME P-GUARD P-CANCEL P-TERM P-BISIM
import { describe, expect, it } from 'vitest';
import type { EquityResult } from '../engine/equity';
import type { JobRequest, WorkerRequest, WorkerResponse } from './protocol';
import { EquityWorkerClient, type WorkerLike } from './workerClient';

class FakeWorker implements WorkerLike {
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  readonly posted: WorkerRequest[] = [];
  terminated = false;

  postMessage(message: WorkerRequest): void {
    this.posted.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  respond(message: WorkerResponse): void {
    this.onmessage?.({ data: message } as MessageEvent<WorkerResponse>);
  }
}

function equityRequest(trials = 3000): JobRequest {
  return {
    type: 'equity',
    config: {
      players: [
        { label: 'a', weights: new Uint8Array(169) },
        { label: 'b', weights: new Uint8Array(169) },
      ],
      board: [],
      trials,
      seed: 77,
    },
  };
}

function equityResult(trials: number): EquityResult {
  return {
    method: 'monte-carlo',
    trials,
    elapsedMs: 0,
    seed: 77,
    players: [
      { label: 'a', equity: 0.6, win: 0.6, tie: 0, ci95: 0.01 },
      { label: 'b', equity: 0.4, win: 0.4, tie: 0, ci95: 0.01 },
    ],
    warnings: [],
  };
}

function harness(poolSize = 2): {
  client: EquityWorkerClient;
  created: FakeWorker[];
  shards: () => Array<{ worker: FakeWorker; request: WorkerRequest }>;
} {
  const created: FakeWorker[] = [];
  const client = new EquityWorkerClient({
    poolSize,
    workerFactory: () => {
      const worker = new FakeWorker();
      created.push(worker);
      return worker;
    },
    now: () => 0,
  });
  const shards = (): Array<{ worker: FakeWorker; request: WorkerRequest }> =>
    created.flatMap((worker) =>
      worker.posted
        .filter((request) => request.type !== 'cancel')
        .map((request) => ({ worker, request })),
    );
  return { client, created, shards };
}

function finish(
  created: FakeWorker[],
  responded: Set<number>,
  resultFor: (trials: number) => EquityResult,
): void {
  for (let guard = 0; guard < 100; guard++) {
    const pending = created
      .flatMap((worker) =>
        worker.posted
          .filter((request) => request.type !== 'cancel')
          .map((request) => ({ worker, request })),
      )
      .filter(({ request }) => !responded.has(request.jobId));
    if (pending.length === 0) return;
    for (const { worker, request } of pending) {
      responded.add(request.jobId);
      const trials =
        request.type === 'outs' ? 1 : (request as { config: { trials: number } }).config.trials;
      worker.respond({ type: 'result', jobId: request.jobId, result: resultFor(trials) });
    }
  }
  throw new Error('shards did not drain');
}

describe('worker client protocol model', () => {
  it('P-POOL fans out shards over a bounded pool and merges once', () => {
    const { client, created, shards } = harness(2);
    let results = 0;
    let merged: EquityResult | null = null;
    client.run(equityRequest(), {
      onResult: (result) => {
        results++;
        merged = result as EquityResult;
      },
      onError: () => {
        throw new Error('unexpected error');
      },
      onCancelled: () => {
        throw new Error('unexpected cancel');
      },
    });
    expect(created).toHaveLength(2);
    expect(shards().length).toBe(2);
    finish(created, new Set(), equityResult);
    expect(results).toBe(1);
    expect(merged!.trials).toBe(3000);
    client.dispose();
  });

  it('P-NAME allocates fresh job ids and generations', () => {
    const { client, created, shards } = harness(1);
    client.run(equityRequest(1000), {
      onResult: () => undefined,
      onError: () => undefined,
      onCancelled: () => undefined,
    });
    const first = shards()[0]!.request.jobId;
    client.cancel();
    client.run(equityRequest(1000), {
      onResult: () => undefined,
      onError: () => undefined,
      onCancelled: () => undefined,
    });
    const second = shards().at(-1)!.request.jobId;
    expect(second).toBeGreaterThan(first);
    finish(created, new Set(), equityResult);
    client.dispose();
  });

  it('P-GUARD drops duplicate and old-generation results', () => {
    const { client, shards } = harness(1);
    let firstResults = 0;
    client.run(equityRequest(1000), {
      onResult: () => firstResults++,
      onError: () => undefined,
      onCancelled: () => undefined,
    });
    const old = shards()[0]!;
    client.run(equityRequest(1000), {
      onResult: () => undefined,
      onError: () => undefined,
      onCancelled: () => undefined,
    });
    old.worker.respond({
      type: 'result',
      jobId: old.request.jobId,
      result: equityResult(1000),
    });
    expect(firstResults).toBe(0);
  });

  it('P-GUARD ignores duplicate terminal messages', () => {
    const { client, shards } = harness(1);
    let results = 0;
    client.run(equityRequest(1000), {
      onResult: () => results++,
      onError: () => undefined,
      onCancelled: () => undefined,
    });
    const first = shards()[0]!;
    first.worker.respond({
      type: 'result',
      jobId: first.request.jobId,
      result: equityResult(1000),
    });
    first.worker.respond({
      type: 'result',
      jobId: first.request.jobId,
      result: equityResult(1000),
    });
    first.worker.respond({ type: 'cancelled', jobId: first.request.jobId });
    expect(results).toBe(1);
    client.dispose();
  });

  it('P-CANCEL notifies once and ignores the late result', () => {
    const { client, shards } = harness(1);
    let cancelled = 0;
    let results = 0;
    client.run(equityRequest(1000), {
      onResult: () => results++,
      onError: () => undefined,
      onCancelled: () => cancelled++,
    });
    const first = shards()[0]!;
    client.cancel();
    first.worker.respond({
      type: 'result',
      jobId: first.request.jobId,
      result: equityResult(1000),
    });
    expect(cancelled).toBe(1);
    expect(results).toBe(0);
    client.dispose();
  });

  it('P-TERM reports one terminal outcome for a worker error', () => {
    const { client, shards } = harness(1);
    let results = 0;
    let errors = 0;
    client.run(equityRequest(1000), {
      onResult: () => results++,
      onError: () => errors++,
      onCancelled: () => undefined,
    });
    const first = shards()[0]!;
    first.worker.respond({
      type: 'error',
      jobId: first.request.jobId,
      code: 'E',
      message: 'boom',
    });
    first.worker.respond({
      type: 'result',
      jobId: first.request.jobId,
      result: equityResult(1000),
    });
    expect(errors).toBe(1);
    expect(results).toBe(0);
    client.dispose();
  });

  it('aggregates progress across shards', () => {
    const { client, shards } = harness(2);
    const progress: number[] = [];
    client.run(equityRequest(3000), {
      onProgress: (update) => progress.push(update.trialsDone),
      onResult: () => undefined,
      onError: () => undefined,
      onCancelled: () => undefined,
    });
    const first = shards()[0]!;
    first.worker.respond({
      type: 'progress',
      jobId: first.request.jobId,
      phase: 'sampling',
      trialsDone: 25,
      trialsTotal: 1000,
      elapsedMs: 1,
    });
    expect(progress.at(-1)).toBe(25);
    client.dispose();
  });

  it('dispose terminates every worker', () => {
    const { client, created } = harness(3);
    client.warmup();
    expect(created).toHaveLength(3);
    client.dispose();
    expect(created.every((worker) => worker.terminated)).toBe(true);
  });
});
