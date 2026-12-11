// @spec P-TERM P-GUARD P-REIFY U-LOCAL
import { describe, expect, it } from 'vitest';
import type { JobResult } from '../workers/workerClient';
import {
  INITIAL_JOB_STATE,
  JOB_ACTION_TYPES,
  jobReducer,
  selectJobStale,
  type WorkerJobState,
} from './jobReducer';

const result = { trials: 10 } as JobResult;
const error = { code: 'TEST', message: 'failed' };

function running(): WorkerJobState {
  return jobReducer(INITIAL_JOB_STATE, {
    type: 'JOB_START',
    kind: 'sidepot',
    signature: 'sig-a',
  });
}

describe('jobReducer', () => {
  it('starts idle with no signature', () => {
    expect(INITIAL_JOB_STATE).toEqual({
      status: 'idle',
      kind: null,
      progress: null,
      result: null,
      error: null,
      signature: null,
    });
  });

  it('starts a generation by replacing the whole cell', () => {
    const done = jobReducer(running(), { type: 'JOB_RESULT', result });
    const next = jobReducer(done, {
      type: 'JOB_START',
      kind: 'ev',
      signature: 'sig-b',
    });
    expect(next).toEqual({
      status: 'running',
      kind: 'ev',
      progress: null,
      result: null,
      error: null,
      signature: 'sig-b',
    });
  });

  it('accepts progress only while running', () => {
    const progress = { done: 5, total: 10, elapsedMs: 20 };
    const state = jobReducer(running(), { type: 'JOB_PROGRESS', progress });
    expect(state.progress).toEqual(progress);

    const done = jobReducer(state, { type: 'JOB_RESULT', result });
    const late = jobReducer(done, {
      type: 'JOB_PROGRESS',
      progress: { done: 6, total: 10, elapsedMs: 30 },
    });
    expect(late).toBe(done);
  });

  it('makes result, error, and cancellation mutually exclusive', () => {
    const done = jobReducer(running(), { type: 'JOB_RESULT', result });
    expect(done.status).toBe('done');
    expect(jobReducer(done, { type: 'JOB_ERROR', error })).toBe(done);
    expect(jobReducer(done, { type: 'JOB_CANCELLED' })).toBe(done);
    expect(jobReducer(done, { type: 'JOB_RESULT', result })).toBe(done);

    const failed = jobReducer(running(), { type: 'JOB_ERROR', error });
    expect(failed.status).toBe('error');
    expect(jobReducer(failed, { type: 'JOB_RESULT', result })).toBe(failed);

    const cancelled = jobReducer(running(), { type: 'JOB_CANCELLED' });
    expect(cancelled.status).toBe('cancelled');
    expect(jobReducer(cancelled, { type: 'JOB_RESULT', result })).toBe(cancelled);
  });

  it('resets to the shared idle cell', () => {
    const done = jobReducer(running(), { type: 'JOB_RESULT', result });
    expect(jobReducer(done, { type: 'JOB_RESET' })).toBe(INITIAL_JOB_STATE);
    expect(jobReducer(INITIAL_JOB_STATE, { type: 'JOB_RESET' })).toBe(INITIAL_JOB_STATE);
  });

  it('keeps the start signature through terminal states', () => {
    const done = jobReducer(running(), { type: 'JOB_RESULT', result });
    expect(done.signature).toBe('sig-a');
    const failed = jobReducer(running(), { type: 'JOB_ERROR', error });
    expect(failed.signature).toBe('sig-a');
  });

  it('detects stale results by signature only when a result exists', () => {
    expect(selectJobStale(INITIAL_JOB_STATE, 'sig-a')).toBe(false);
    const inFlight = running();
    expect(selectJobStale(inFlight, 'sig-b')).toBe(false);
    const done = jobReducer(inFlight, { type: 'JOB_RESULT', result });
    expect(selectJobStale(done, 'sig-a')).toBe(false);
    expect(selectJobStale(done, 'sig-b')).toBe(true);
  });

  it('is pure and deterministic', () => {
    const state = Object.freeze(running());
    const action = Object.freeze({ type: 'JOB_RESULT' as const, result });
    const a = jobReducer(state, action);
    const b = jobReducer(state, action);
    expect(a).toEqual(b);
    expect(state.status).toBe('running');
    expect(state.result).toBeNull();
  });

  it('lists every action constructor once', () => {
    expect(new Set(JOB_ACTION_TYPES).size).toBe(JOB_ACTION_TYPES.length);
    expect(JOB_ACTION_TYPES).toEqual([
      'JOB_START',
      'JOB_PROGRESS',
      'JOB_RESULT',
      'JOB_ERROR',
      'JOB_CANCELLED',
      'JOB_RESET',
    ]);
  });
});
