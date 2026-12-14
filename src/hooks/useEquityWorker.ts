import { useCallback, useEffect, useReducer, useRef } from 'react';
import { INITIAL_JOB_STATE, jobReducer, type JobKind } from '../state/jobReducer';
import type {
  SerializedCoverageConfig,
  SerializedEquityConfig,
  SerializedEvConfig,
  SerializedOutsConfig,
  SerializedSidePotConfig,
  SerializedVariantEquityConfig,
  SerializedVariantEvConfig,
} from '../workers/protocol';
import { EquityWorkerClient, type JobError, type JobResult } from '../workers/workerClient';

export type { JobKind, JobStatus, ProgressState, WorkerJobState } from '../state/jobReducer';
export { selectJobStale } from '../state/jobReducer';

type WorkerJobRequest =
  | { type: 'equity'; config: SerializedEquityConfig }
  | { type: 'outs'; config: SerializedOutsConfig }
  | { type: 'sidepot-equity'; config: SerializedSidePotConfig }
  | { type: 'ev'; config: SerializedEvConfig }
  | { type: 'variant-equity'; config: SerializedVariantEquityConfig }
  | { type: 'variant-ev'; config: SerializedVariantEvConfig }
  | { type: 'coverage'; config: SerializedCoverageConfig };

/** Optional test seam: supply a client (real or fake) instead of constructing one. */
export interface UseEquityWorkerOptions {
  createClient?: () => EquityWorkerClient;
}

/**
 * Bridge between the worker π-process and a pure job reducer.
 *
 * Design: the hook owns the client lifecycle and converts channel callbacks into `JobAction`s.
 * It never stores job fields itself; `jobReducer` is the single state cell (`P-REIFY`,
 * `U-LOCAL`). `signature` is captured at start so staleness is a selector, not panel state.
 * Effects: constructs/disposes a client, warms the pool after 1200 ms, posts worker requests.
 *
 * @spec P-REIFY, P-GUARD, P-TERM
 */
export function useEquityWorker(options: UseEquityWorkerOptions = {}) {
  const clientRef = useRef<EquityWorkerClient | null>(null);
  const [state, dispatch] = useReducer(jobReducer, INITIAL_JOB_STATE);
  const { createClient } = options;

  useEffect(() => {
    return () => {
      clientRef.current?.dispose();
      clientRef.current = null;
    };
  }, []);

  const getClient = useCallback((): EquityWorkerClient => {
    if (!clientRef.current) {
      clientRef.current = createClient ? createClient() : new EquityWorkerClient();
    }
    return clientRef.current;
  }, [createClient]);

  // Warm the worker pool after the first paint so the first Run does not pay
  // worker startup and WASM instantiation.
  useEffect(() => {
    const timer = window.setTimeout(() => getClient().warmup(), 1200);
    return () => window.clearTimeout(timer);
  }, [getClient]);

  const start = useCallback(
    (kind: JobKind, request: WorkerJobRequest, signature: string) => {
      dispatch({ type: 'JOB_START', kind, signature });
      getClient().run(request, {
        onProgress: (progress) =>
          dispatch({
            type: 'JOB_PROGRESS',
            progress: {
              done: progress.trialsDone,
              total: progress.trialsTotal ?? progress.trialsDone,
              equities: progress.equities,
              elapsedMs: progress.elapsedMs,
            },
          }),
        onResult: (result: JobResult) => dispatch({ type: 'JOB_RESULT', result }),
        onError: (error: JobError) => dispatch({ type: 'JOB_ERROR', error }),
        onCancelled: () => dispatch({ type: 'JOB_CANCELLED' }),
      });
    },
    [getClient],
  );

  const runEquity = useCallback(
    (config: SerializedEquityConfig, signature: string) =>
      start('equity', { type: 'equity', config }, signature),
    [start],
  );
  const runOuts = useCallback(
    (config: SerializedOutsConfig, signature: string) =>
      start('outs', { type: 'outs', config }, signature),
    [start],
  );
  const runSidePotEquity = useCallback(
    (config: SerializedSidePotConfig, signature: string) =>
      start('sidepot', { type: 'sidepot-equity', config }, signature),
    [start],
  );
  const runEv = useCallback(
    (config: SerializedEvConfig, signature: string) =>
      start('ev', { type: 'ev', config }, signature),
    [start],
  );
  const runVariantEquity = useCallback(
    (config: SerializedVariantEquityConfig, signature: string) =>
      start('variant-equity', { type: 'variant-equity', config }, signature),
    [start],
  );
  const runVariantEv = useCallback(
    (config: SerializedVariantEvConfig, signature: string) =>
      start('variant-ev', { type: 'variant-ev', config }, signature),
    [start],
  );
  const runCoverage = useCallback(
    (config: SerializedCoverageConfig, signature: string) =>
      start('coverage', { type: 'coverage', config }, signature),
    [start],
  );

  const cancel = useCallback(() => getClient().cancel(), [getClient]);

  const reset = useCallback(() => {
    clientRef.current?.cancel();
    dispatch({ type: 'JOB_RESET' });
  }, []);

  return {
    state,
    runEquity,
    runOuts,
    runSidePotEquity,
    runEv,
    runVariantEquity,
    runVariantEv,
    runCoverage,
    cancel,
    reset,
  };
}
