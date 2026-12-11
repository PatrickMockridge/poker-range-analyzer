// @spec P-REIFY P-GUARD P-TERM U-LOCAL
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { SerializedSidePotConfig } from '../workers/protocol';
import type { EquityWorkerClient, JobHandlers, JobResult } from '../workers/workerClient';
import { useEquityWorker } from './useEquityWorker';

class FakeClient {
  handlers: JobHandlers | null = null;
  warmed = false;
  disposed = false;
  cancelled = false;

  run(_request: unknown, handlers: JobHandlers): number {
    this.handlers = handlers;
    return 1;
  }

  warmup(): void {
    this.warmed = true;
  }

  cancel(): void {
    this.cancelled = true;
    this.handlers?.onCancelled();
  }

  dispose(): void {
    this.disposed = true;
  }
}

function setup() {
  const client = new FakeClient();
  const hook = renderHook(() =>
    useEquityWorker({ createClient: () => client as unknown as EquityWorkerClient }),
  );
  return { client, hook };
}

const config = {} as SerializedSidePotConfig;
const result = { trials: 10 } as JobResult;

describe('worker.equity process', () => {
  it('reifies start, progress, result, cancel, and reset into job state', () => {
    const { client, hook } = setup();
    act(() => hook.result.current.runSidePotEquity(config, 'sig-a'));
    expect(hook.result.current.state.status).toBe('running');
    expect(hook.result.current.state.signature).toBe('sig-a');
    expect(hook.result.current.state.kind).toBe('sidepot');

    act(() =>
      client.handlers?.onProgress?.({
        type: 'progress',
        jobId: 1,
        phase: 'showdown',
        trialsDone: 4,
        trialsTotal: 10,
        elapsedMs: 1,
      }),
    );
    expect(hook.result.current.state.progress).toMatchObject({ done: 4, total: 10 });

    act(() => client.handlers?.onResult(result));
    expect(hook.result.current.state.status).toBe('done');
    expect(hook.result.current.state.result).toBe(result);

    act(() => hook.result.current.reset());
    expect(hook.result.current.state.status).toBe('idle');
    expect(hook.result.current.state.signature).toBeNull();
  });

  it('maps worker errors and cancellation', () => {
    const { client, hook } = setup();
    act(() => hook.result.current.runSidePotEquity(config, 'sig'));
    act(() => client.handlers?.onError({ code: 'E', message: 'bad' }));
    expect(hook.result.current.state.status).toBe('error');
    expect(hook.result.current.state.error).toMatchObject({ code: 'E' });

    act(() => hook.result.current.runSidePotEquity(config, 'sig'));
    act(() => hook.result.current.cancel());
    expect(client.cancelled).toBe(true);
    expect(hook.result.current.state.status).toBe('cancelled');
  });

  it('disposes a constructed client on unmount', () => {
    const { client, hook } = setup();
    act(() => hook.result.current.runSidePotEquity(config, 'sig'));
    hook.unmount();
    expect(client.disposed).toBe(true);
  });
});
