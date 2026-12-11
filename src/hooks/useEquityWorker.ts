import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  SerializedEquityConfig,
  SerializedEvConfig,
  SerializedOutsConfig,
  SerializedSidePotConfig,
  SerializedVariantEquityConfig,
  SerializedVariantEvConfig,
} from '../workers/protocol';
import { EquityWorkerClient, type JobError, type JobResult } from '../workers/workerClient';

export type JobKind = 'equity' | 'outs' | 'sidepot' | 'ev' | 'variant-equity' | 'variant-ev';
export type JobStatus = 'idle' | 'running' | 'done' | 'error' | 'cancelled';

export interface ProgressState {
  done: number;
  total: number;
  equities?: number[];
  elapsedMs: number;
}

export interface WorkerJobState {
  status: JobStatus;
  kind: JobKind | null;
  progress: ProgressState | null;
  result: JobResult | null;
  error: JobError | null;
}

const INITIAL: WorkerJobState = {
  status: 'idle',
  kind: null,
  progress: null,
  result: null,
  error: null,
};

export function useEquityWorker() {
  const clientRef = useRef<EquityWorkerClient | null>(null);
  const [state, setState] = useState<WorkerJobState>(INITIAL);

  useEffect(() => {
    return () => {
      clientRef.current?.dispose();
      clientRef.current = null;
    };
  }, []);

  const getClient = useCallback((): EquityWorkerClient => {
    if (!clientRef.current) clientRef.current = new EquityWorkerClient();
    return clientRef.current;
  }, []);

  // Warm the worker pool after the first paint so the first Run does not pay
  // worker startup and WASM instantiation.
  useEffect(() => {
    const timer = window.setTimeout(() => getClient().warmup(), 1200);
    return () => window.clearTimeout(timer);
  }, [getClient]);

  const start = useCallback(
    (
      kind: JobKind,
      request:
        | { type: 'equity'; config: SerializedEquityConfig }
        | { type: 'outs'; config: SerializedOutsConfig }
        | { type: 'sidepot-equity'; config: SerializedSidePotConfig }
        | { type: 'ev'; config: SerializedEvConfig }
        | { type: 'variant-equity'; config: SerializedVariantEquityConfig }
        | { type: 'variant-ev'; config: SerializedVariantEvConfig },
    ) => {
      setState({ status: 'running', kind, progress: null, result: null, error: null });
      getClient().run(request, {
        onProgress: (progress) =>
          setState((prev) =>
            prev.status === 'running'
              ? {
                  ...prev,
                  progress: {
                    done: progress.trialsDone,
                    total: progress.trialsTotal ?? progress.trialsDone,
                    equities: progress.equities,
                    elapsedMs: progress.elapsedMs,
                  },
                }
              : prev,
          ),
        onResult: (result) => setState((prev) => ({ ...prev, status: 'done', result })),
        onError: (error) => setState((prev) => ({ ...prev, status: 'error', error })),
        onCancelled: () => setState((prev) => ({ ...prev, status: 'cancelled' })),
      });
    },
    [getClient],
  );

  const runEquity = useCallback(
    (config: SerializedEquityConfig) => start('equity', { type: 'equity', config }),
    [start],
  );
  const runOuts = useCallback(
    (config: SerializedOutsConfig) => start('outs', { type: 'outs', config }),
    [start],
  );
  const runSidePotEquity = useCallback(
    (config: SerializedSidePotConfig) => start('sidepot', { type: 'sidepot-equity', config }),
    [start],
  );
  const runEv = useCallback(
    (config: SerializedEvConfig) => start('ev', { type: 'ev', config }),
    [start],
  );
  const runVariantEquity = useCallback(
    (config: SerializedVariantEquityConfig) =>
      start('variant-equity', { type: 'variant-equity', config }),
    [start],
  );
  const runVariantEv = useCallback(
    (config: SerializedVariantEvConfig) => start('variant-ev', { type: 'variant-ev', config }),
    [start],
  );
  const cancel = useCallback(() => getClient().cancel(), [getClient]);

  const reset = useCallback(() => {
    clientRef.current?.cancel();
    setState(INITIAL);
  }, []);

  return {
    state,
    runEquity,
    runOuts,
    runSidePotEquity,
    runEv,
    runVariantEquity,
    runVariantEv,
    cancel,
    reset,
  };
}
