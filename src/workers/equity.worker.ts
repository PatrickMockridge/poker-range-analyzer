import { CancelledError, EquityError } from '../engine/equity';
import { SidePotEquityError } from '../engine/equity/sidePotEquity';
import { VariantEquityError } from '../engine/equity/variantEquity';
import { EvError } from '../engine/ev/candidateEv';
import { VariantEvError } from '../engine/ev/variantCandidateEv';
import {
  runCoverageJob,
  runEquityJob,
  runEvJob,
  runOutsJob,
  runSidePotEquityJob,
  runVariantEquityJob,
  runVariantEvJob,
  type JobProgress,
} from '../engine/runJobs';
import { loadCore } from '../wasm/core';
import {
  deserializePlayers,
  toCoverageConfig,
  toEquityConfig,
  toEvConfig,
  toSidePotEquityConfig,
  toVariantEquityConfig,
  toVariantEvConfig,
  type JobPhase,
  type WorkerRequest,
  type WorkerResponse,
} from './protocol';

const ctx = globalThis as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

let activeJobId = -1;
let cancelledJobId = -1;

function postIfCurrent(jobId: number, response: WorkerResponse): void {
  if (jobId === activeJobId) ctx.postMessage(response);
}

function describeError(error: unknown): { code: string; message: string; playerIndex?: number } {
  if (error instanceof EquityError) {
    return { code: error.code, message: error.message, playerIndex: error.playerIndex };
  }
  if (error instanceof SidePotEquityError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof EvError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof VariantEquityError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof VariantEvError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof Error) return { code: 'INTERNAL', message: error.message };
  return { code: 'INTERNAL', message: String(error) };
}

async function handle(request: WorkerRequest): Promise<void> {
  if (request.type === 'cancel') {
    cancelledJobId = request.jobId;
    return;
  }

  const jobId = request.jobId;
  if (activeJobId !== -1 && activeJobId !== jobId) cancelledJobId = activeJobId;
  activeJobId = jobId;
  const isCancelled = (): boolean => cancelledJobId === jobId;
  const makeProgress =
    (phase: JobPhase) =>
    (progress: JobProgress): void =>
      postIfCurrent(jobId, {
        type: 'progress',
        jobId,
        phase,
        trialsDone: progress.done,
        trialsTotal: progress.total,
        elapsedMs: progress.elapsedMs,
        equities: progress.equities,
      });

  try {
    if (request.type === 'equity') {
      const result = await runEquityJob(toEquityConfig(request.config), {
        onProgress: makeProgress('sampling'),
        isCancelled,
      });
      postIfCurrent(jobId, { type: 'result', jobId, result });
    } else if (request.type === 'outs') {
      const result = await runOutsJob(
        {
          hero: request.config.hero as [number, number],
          board: request.config.board,
          villains: deserializePlayers(request.config.villains),
          seed: request.config.seed,
          threshold: request.config.threshold,
          maxEvaluations: request.config.maxEvaluations,
        },
        { onProgress: makeProgress('sampling'), isCancelled },
      );
      postIfCurrent(jobId, { type: 'result', jobId, result });
    } else if (request.type === 'sidepot-equity') {
      const result = await runSidePotEquityJob(toSidePotEquityConfig(request.config), {
        onProgress: makeProgress('showdown'),
        isCancelled,
      });
      postIfCurrent(jobId, { type: 'result', jobId, result });
    } else if (request.type === 'variant-equity') {
      const result = await runVariantEquityJob(toVariantEquityConfig(request.config), {
        onProgress: makeProgress('showdown'),
        isCancelled,
      });
      postIfCurrent(jobId, { type: 'result', jobId, result });
    } else if (request.type === 'variant-ev') {
      const result = await runVariantEvJob(toVariantEvConfig(request.config), {
        onProgress: makeProgress('ev'),
        isCancelled,
      });
      postIfCurrent(jobId, { type: 'result', jobId, result });
    } else if (request.type === 'coverage') {
      const result = await runCoverageJob(toCoverageConfig(request.config), {
        onProgress: makeProgress('finalizing'),
        isCancelled,
      });
      postIfCurrent(jobId, { type: 'result', jobId, result });
    } else {
      const result = await runEvJob(toEvConfig(request.config), {
        onProgress: makeProgress('ev'),
        isCancelled,
      });
      postIfCurrent(jobId, { type: 'result', jobId, result });
    }
  } catch (error) {
    if (error instanceof CancelledError || isCancelled()) {
      postIfCurrent(jobId, { type: 'cancelled', jobId });
      return;
    }
    postIfCurrent(jobId, { type: 'error', jobId, ...describeError(error) });
  }
}

// Each worker owns its own WASM instance. Messages are held until the module
// resolves so the first job never races the fetch/instantiation.
const ready = loadCore();

ctx.onmessage = (event: MessageEvent<WorkerRequest>): void => {
  void ready.then(() => handle(event.data));
};
