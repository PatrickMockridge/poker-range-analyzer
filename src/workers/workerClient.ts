import type { OutsVsFieldReport } from '../engine/draws';
import type { EquityResult } from '../engine/equity';
import type { SidePotEquityResult } from '../engine/equity/sidePotEquity';
import type { CandidateEvReport } from '../engine/ev/candidateEv';
import type { VariantEquityResult } from '../engine/equity/variantEquity';
import type { VariantEvReport } from '../engine/ev/variantCandidateEv';
import type { JobRequest, WorkerRequest, WorkerResponse, WorkerProgress } from './protocol';

export type JobResult =
  | EquityResult
  | OutsVsFieldReport
  | SidePotEquityResult
  | CandidateEvReport
  | VariantEquityResult
  | VariantEvReport;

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

export class EquityWorkerClient {
  private worker: Worker | null = null;
  private nextJobId = 1;
  private activeJobId = 0;
  private handlers: JobHandlers | null = null;

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./equity.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>): void =>
        this.onMessage(event.data);
      this.worker.onerror = (event): void =>
        this.handlers?.onError({
          code: 'WORKER',
          message: event.message || 'The equity worker failed',
        });
    }
    return this.worker;
  }

  private onMessage(message: WorkerResponse): void {
    if (message.jobId !== this.activeJobId) return;
    const handlers = this.handlers;
    if (!handlers) return;
    switch (message.type) {
      case 'progress':
        handlers.onProgress?.(message);
        break;
      case 'result':
        this.finish();
        handlers.onResult(message.result);
        break;
      case 'cancelled':
        this.finish();
        handlers.onCancelled();
        break;
      case 'error':
        this.finish();
        handlers.onError({
          code: message.code,
          message: message.message,
          playerIndex: message.playerIndex,
        });
        break;
    }
  }

  private finish(): void {
    this.activeJobId = 0;
    this.handlers = null;
  }

  /** Start a job, cancelling any job that is still running. Returns its id. */
  run(request: JobRequest, handlers: JobHandlers): number {
    const worker = this.ensureWorker();
    if (this.activeJobId !== 0) {
      worker.postMessage({ type: 'cancel', jobId: this.activeJobId } satisfies WorkerRequest);
      this.activeJobId = 0;
    }
    const jobId = this.nextJobId++;
    this.activeJobId = jobId;
    this.handlers = handlers;
    let message: WorkerRequest;
    if (request.type === 'equity') {
      message = { type: 'equity', jobId, config: request.config };
    } else if (request.type === 'outs') {
      message = { type: 'outs', jobId, config: request.config };
    } else if (request.type === 'sidepot-equity') {
      message = { type: 'sidepot-equity', jobId, config: request.config };
    } else if (request.type === 'variant-equity') {
      message = { type: 'variant-equity', jobId, config: request.config };
    } else if (request.type === 'variant-ev') {
      message = { type: 'variant-ev', jobId, config: request.config };
    } else {
      message = { type: 'ev', jobId, config: request.config };
    }
    worker.postMessage(message);
    return jobId;
  }

  cancel(): void {
    if (!this.worker || this.activeJobId === 0) return;
    this.worker.postMessage({
      type: 'cancel',
      jobId: this.activeJobId,
    } satisfies WorkerRequest);
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.activeJobId = 0;
    this.handlers = null;
  }
}
