import type { CoverageResult } from '../engine/coverage/types';
import type { OutsVsFieldReport } from '../engine/draws';
import { isExactEligible, type EquityResult } from '../engine/equity';
import type { SidePotEquityResult } from '../engine/equity/sidePotEquity';
import type { CandidateEvReport } from '../engine/ev/candidateEv';
import type { VariantEquityResult } from '../engine/equity/variantEquity';
import type { VariantEvReport } from '../engine/ev/variantCandidateEv';
import { deriveShardSeed, mergeJobResults, shardCountFor, shardTrials } from './mergeResults';
import {
  toEquityConfig,
  type JobPhase,
  type JobRequest,
  type WorkerProgress,
  type WorkerRequest,
  type WorkerResponse,
} from './protocol';

export type JobResult =
  | EquityResult
  | OutsVsFieldReport
  | SidePotEquityResult
  | CandidateEvReport
  | VariantEquityResult
  | VariantEvReport
  | CoverageResult;

export interface JobError {
  code: string;
  message: string;
  playerIndex?: number;
}

export interface JobHandlers {
  onProgress?: (progress: WorkerProgress) => void;
  onResult: (result: JobResult) => void;
  onError: (error: JobError) => void;
  onCancelled: () => void;
}

/**
 * The subset of `Worker` the pool uses. Tests supply a controllable fake so the π protocol
 * (sharding, generations, stale messages, cancellation) can be exercised without a browser.
 */
export interface WorkerLike {
  onmessage: ((event: MessageEvent<WorkerResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  postMessage(message: WorkerRequest): void;
  terminate(): void;
}

export interface EquityWorkerClientOptions {
  /** Pool size before hardware clamping; defaults to `hardwareConcurrency - 1` capped at 4. */
  poolSize?: number;
  /** Worker constructor seam; defaults to a Vite module worker running `equity.worker.ts`. */
  workerFactory?: () => WorkerLike;
  /** Clock seam for elapsed times; defaults to `Date.now`. */
  now?: () => number;
}

interface PoolWorker {
  worker: WorkerLike;
  busy: boolean;
  jobId: number;
}

interface ShardRoute {
  index: number;
  worker: PoolWorker;
}

interface ShardProgress {
  done: number;
  total: number;
  equities?: number[];
}

interface ActiveJob {
  generation: number;
  request: JobRequest;
  handlers: JobHandlers;
  shards: JobRequest[];
  shardTrials: number[];
  startedAt: number;
  nextShard: number;
  results: (JobResult | null)[];
  progress: Map<number, ShardProgress>;
  phase: JobPhase;
  finished: boolean;
}

function shardRequest(request: JobRequest, index: number, count: number, seed: number): JobRequest {
  const trials = (total: number): number => shardTrials(total, index, count);
  switch (request.type) {
    case 'equity':
      return {
        type: 'equity',
        config: { ...request.config, trials: trials(request.config.trials), seed },
      };
    case 'sidepot-equity':
      return {
        type: 'sidepot-equity',
        config: { ...request.config, trials: trials(request.config.trials), seed },
      };
    case 'variant-equity':
      return {
        type: 'variant-equity',
        config: { ...request.config, trials: trials(request.config.trials), seed },
      };
    case 'ev':
      return {
        type: 'ev',
        config: { ...request.config, trials: trials(request.config.trials), seed },
      };
    case 'variant-ev':
      return {
        type: 'variant-ev',
        config: { ...request.config, trials: trials(request.config.trials), seed },
      };
    default:
      return request;
  }
}

function requestTrials(request: JobRequest): number {
  if (request.type === 'outs') return 1;
  return request.config.trials;
}

function requestSeed(request: JobRequest): number {
  return request.config.seed;
}

function isExactJob(request: JobRequest): boolean {
  if (request.type !== 'equity') return false;
  try {
    return isExactEligible(toEquityConfig(request.config));
  } catch {
    return false;
  }
}

/**
 * Sharded worker-pool client for equity, outs, side-pot, EV, and variant jobs.
 *
 * Design: shards are routed to pool workers by job id and a monotonically increasing generation,
 * so messages from a superseded job are dropped; cancellation is cooperative and dispose
 * terminates the pool. Message names and generations gate every transition.
 *
 * @spec P-POOL, P-NAME, P-GUARD, P-CANCEL, P-TERM
 */
export class EquityWorkerClient {
  private readonly poolSize: number;
  private readonly workerFactory: () => WorkerLike;
  private readonly now: () => number;
  private readonly workers: PoolWorker[] = [];
  private readonly routes = new Map<number, ShardRoute>();
  private nextJobId = 1;
  private generation = 0;
  private active: ActiveJob | null = null;

  constructor(options: EquityWorkerClientOptions = {}) {
    const hardware =
      typeof navigator !== 'undefined' && navigator.hardwareConcurrency
        ? navigator.hardwareConcurrency
        : 4;
    const defaultPool = Math.max(1, Math.min(4, hardware - 1));
    this.poolSize = Math.max(1, Math.min(4, options.poolSize ?? defaultPool));
    this.workerFactory =
      options.workerFactory ??
      (() => new Worker(new URL('./equity.worker.ts', import.meta.url), { type: 'module' }));
    this.now = options.now ?? (() => Date.now());
  }

  private createWorker(): PoolWorker {
    const worker = this.workerFactory();
    const entry: PoolWorker = { worker, busy: false, jobId: 0 };
    worker.onmessage = (event: MessageEvent<WorkerResponse>): void =>
      this.onMessage(entry, event.data);
    worker.onerror = (event): void =>
      this.failJob({
        code: 'WORKER',
        message: event.message || 'The equity worker failed',
      });
    return entry;
  }

  private ensureWorkers(count: number): void {
    while (this.workers.length < count) {
      this.workers.push(this.createWorker());
    }
  }

  /** Instantiate workers early so the first run does not pay startup cost. */
  warmup(): void {
    this.ensureWorkers(this.poolSize);
  }

  private cancelActive(notify: boolean): void {
    const job = this.active;
    if (!job) return;
    job.finished = true;
    for (const entry of this.workers) {
      if (!entry.busy) continue;
      entry.worker.postMessage({ type: 'cancel', jobId: entry.jobId } satisfies WorkerRequest);
      entry.busy = false;
    }
    this.routes.clear();
    this.active = null;
    if (notify) job.handlers.onCancelled();
  }

  private failJob(error: JobError): void {
    const job = this.active;
    if (!job || job.finished) return;
    job.finished = true;
    for (const entry of this.workers) {
      if (!entry.busy) continue;
      entry.worker.postMessage({ type: 'cancel', jobId: entry.jobId } satisfies WorkerRequest);
      entry.busy = false;
    }
    this.routes.clear();
    this.active = null;
    job.handlers.onError(error);
  }

  private dispatch(): void {
    const job = this.active;
    if (!job || job.finished) return;
    for (const entry of this.workers) {
      if (entry.busy || job.nextShard >= job.shards.length) continue;
      const index = job.nextShard++;
      const shard = job.shards[index];
      const jobId = this.nextJobId++;
      entry.busy = true;
      entry.jobId = jobId;
      this.routes.set(jobId, { index, worker: entry });
      entry.worker.postMessage({ ...shard, jobId } as WorkerRequest);
    }
    if (job.nextShard >= job.shards.length && job.results.every((result) => result !== null)) {
      this.finishJob();
    }
  }

  private finishJob(): void {
    const job = this.active;
    if (!job || job.finished) return;
    job.finished = true;
    const results = job.results as JobResult[];
    const merged = mergeJobResults(
      job.request.type,
      results,
      requestSeed(job.request),
      this.now() - job.startedAt,
    );
    for (const entry of this.workers) {
      entry.busy = false;
      entry.jobId = 0;
    }
    this.routes.clear();
    this.active = null;
    job.handlers.onResult(merged);
  }

  private emitProgress(job: ActiveJob): void {
    let done = 0;
    let total = 0;
    let equitySum: number[] | undefined;
    let weight = 0;
    for (let index = 0; index < job.shards.length; index++) {
      const progress = job.progress.get(index);
      if (!progress) continue;
      done += progress.done;
      total += progress.total;
      if (progress.equities && progress.done > 0) {
        if (!equitySum) equitySum = progress.equities.map(() => 0);
        progress.equities.forEach((value, player) => {
          equitySum![player] += value * progress.done;
        });
        weight += progress.done;
      }
    }
    job.handlers.onProgress?.({
      type: 'progress',
      jobId: job.generation,
      phase: job.phase,
      trialsDone: done,
      trialsTotal: total,
      elapsedMs: this.now() - job.startedAt,
      equities: equitySum && weight > 0 ? equitySum.map((value) => value / weight) : undefined,
    });
  }

  private onMessage(entry: PoolWorker, message: WorkerResponse): void {
    const route = this.routes.get(message.jobId);
    if (!route || route.worker !== entry) return;
    const job = this.active;
    if (!job || job.finished) return;

    switch (message.type) {
      case 'progress':
        job.phase = message.phase;
        job.progress.set(route.index, {
          done: message.trialsDone,
          total: message.trialsTotal ?? job.shardTrials[route.index],
          equities: message.equities,
        });
        this.emitProgress(job);
        break;
      case 'result':
        job.results[route.index] = message.result;
        job.progress.set(route.index, {
          done: job.shardTrials[route.index],
          total: job.shardTrials[route.index],
        });
        this.routes.delete(message.jobId);
        entry.busy = false;
        entry.jobId = 0;
        this.dispatch();
        break;
      case 'cancelled':
        this.routes.delete(message.jobId);
        entry.busy = false;
        entry.jobId = 0;
        if (job.generation === this.generation) {
          this.cancelActive(true);
        }
        break;
      case 'error':
        this.routes.delete(message.jobId);
        entry.busy = false;
        entry.jobId = 0;
        this.failJob({
          code: message.code,
          message: message.message,
          playerIndex: message.playerIndex,
        });
        break;
    }
  }

  /** Start a job, cancelling any job that is still running. Returns its id. */
  run(request: JobRequest, handlers: JobHandlers): number {
    this.cancelActive(false);
    const generation = ++this.generation;
    const trials = requestTrials(request);
    const exact = isExactJob(request);
    const count = exact ? 1 : shardCountFor(request.type, trials);
    const baseSeed = requestSeed(request);
    const shards: JobRequest[] = [];
    const shardTrialsList: number[] = [];
    for (let index = 0; index < count; index++) {
      const shard = shardRequest(request, index, count, deriveShardSeed(baseSeed, index));
      shards.push(shard);
      shardTrialsList.push(requestTrials(shard));
    }

    const job: ActiveJob = {
      generation,
      request,
      handlers,
      shards,
      shardTrials: shardTrialsList,
      startedAt: this.now(),
      nextShard: 0,
      results: shards.map(() => null),
      progress: new Map(),
      phase: request.type === 'ev' || request.type === 'variant-ev' ? 'ev' : 'sampling',
      finished: false,
    };
    this.active = job;
    this.ensureWorkers(Math.min(this.poolSize, count));
    this.dispatch();
    return generation;
  }

  cancel(): void {
    if (!this.active) return;
    this.cancelActive(true);
  }

  dispose(): void {
    this.active = null;
    this.routes.clear();
    for (const entry of this.workers) entry.worker.terminate();
    this.workers.length = 0;
  }
}
