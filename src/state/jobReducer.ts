import type { JobError, JobResult } from '../workers/workerClient';

export type JobKind =
  'equity' | 'outs' | 'sidepot' | 'ev' | 'variant-equity' | 'variant-ev' | 'coverage';
export type JobStatus = 'idle' | 'running' | 'done' | 'error' | 'cancelled';

export interface ProgressState {
  done: number;
  total: number;
  equities?: number[];
  elapsedMs: number;
}

/**
 * Process-local state for one worker job channel.
 *
 * Design: the job is a small process-local cell (`P-REIFY`, `U-LOCAL`). `signature` is captured
 * when the job starts so staleness is a pure selector over state instead of duplicated panel
 * state. Terminal transitions are accepted only from `running`, which makes result, error, and
 * cancellation mutually exclusive (`P-TERM`).
 */
export interface WorkerJobState {
  status: JobStatus;
  kind: JobKind | null;
  progress: ProgressState | null;
  result: JobResult | null;
  error: JobError | null;
  /** Analyzer input signature captured at `JOB_START`; null before the first run. */
  signature: string | null;
}

/**
 * Pure transitions for a worker job cell.
 *
 * Design: channel callbacks are reified into these actions at the π boundary. Progress and
 * terminal messages are identity unless the cell is running, so a late message after a
 * terminal state is observationally τ (`P-GUARD`, `P-TERM`). `JOB_START` replaces the whole
 * cell for a new generation; `JOB_RESET` returns the shared idle state.
 */
export type JobAction =
  | { type: 'JOB_START'; kind: JobKind; signature: string }
  | { type: 'JOB_PROGRESS'; progress: ProgressState }
  | { type: 'JOB_RESULT'; result: JobResult }
  | { type: 'JOB_ERROR'; error: JobError }
  | { type: 'JOB_CANCELLED' }
  | { type: 'JOB_RESET' };

/**
 * Shared idle job state used before any run and on reset.
 *
 * Design: one shared idle literal makes every reset observationally identical, and no clock or
 * randomness is read.
 *
 * @spec P-REIFY, P-GUARD
 */
export const INITIAL_JOB_STATE: WorkerJobState = {
  status: 'idle',
  kind: null,
  progress: null,
  result: null,
  error: null,
  signature: null,
};

/**
 * Every job action constructor, used by the spec traceability audit (`T-ACTIONS`).
 *
 * Design: the list is checked against `JobAction['type']` at compile time, so a new action cannot
 * land without being declared here.
 *
 * @spec T-ACTIONS
 */
export const JOB_ACTION_TYPES = [
  'JOB_START',
  'JOB_PROGRESS',
  'JOB_RESULT',
  'JOB_ERROR',
  'JOB_CANCELLED',
  'JOB_RESET',
] as const satisfies readonly JobAction['type'][];

type MissingJobAction = Exclude<JobAction['type'], (typeof JOB_ACTION_TYPES)[number]>;
const assertJobActionsExhaustive: [MissingJobAction] extends [never] ? true : never = true;
void assertJobActionsExhaustive;

/**
 * Apply one job event.
 *
 * Design: total and pure. Terminal transitions are accepted only from `running`; every other
 * event is the identity there, which is the reducer form of the π message guard.
 *
 * @spec P-TERM, P-GUARD, P-REIFY
 */
export function jobReducer(state: WorkerJobState, action: JobAction): WorkerJobState {
  switch (action.type) {
    case 'JOB_START':
      return {
        status: 'running',
        kind: action.kind,
        progress: null,
        result: null,
        error: null,
        signature: action.signature,
      };
    case 'JOB_PROGRESS':
      return state.status === 'running' ? { ...state, progress: action.progress } : state;
    case 'JOB_RESULT':
      return state.status === 'running'
        ? { ...state, status: 'done', result: action.result, progress: null }
        : state;
    case 'JOB_ERROR':
      return state.status === 'running'
        ? { ...state, status: 'error', error: action.error, progress: null }
        : state;
    case 'JOB_CANCELLED':
      return state.status === 'running' ? { ...state, status: 'cancelled', progress: null } : state;
    case 'JOB_RESET':
      return INITIAL_JOB_STATE;
    default:
      return state;
  }
}

/**
 * True when a completed result no longer matches the current analyzer inputs.
 *
 * Design: stale detection is a projection over the job cell (`U-OUTPUT`), so panels do not keep
 * a second copy of the signature. An in-flight or idle job is never stale.
 *
 * @spec P-TERM, P-GUARD, P-REIFY
 */
export function selectJobStale(job: WorkerJobState, currentSignature: string): boolean {
  return job.result !== null && job.signature !== null && job.signature !== currentSignature;
}
