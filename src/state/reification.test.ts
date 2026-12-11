// @spec P-REIFY P-GUARD P-BISIM P-TERM
import { describe, expect, it } from 'vitest';
import type { JobResult } from '../workers/workerClient';
import {
  analyzerReducer,
  createInitialAnalyzerState,
  type AnalyzerAction,
  type AnalyzerState,
} from './analyzerReducer';
import {
  INITIAL_JOB_STATE,
  jobReducer,
  selectJobStale,
  type JobAction,
  type WorkerJobState,
} from './jobReducer';

interface Pair {
  analyzer: AnalyzerState;
  job: WorkerJobState;
}

type Event =
  { kind: 'ui'; action: AnalyzerAction } | { kind: 'job'; generation: number; action: JobAction };

const result = { trials: 10 } as JobResult;
const error = { code: 'E', message: 'failed' };

function settle(pair: Pair, event: Event, liveGeneration: number): { pair: Pair; live: number } {
  if (event.kind === 'ui') {
    return {
      pair: { ...pair, analyzer: analyzerReducer(pair.analyzer, event.action) },
      live: liveGeneration,
    };
  }
  if (event.action.type === 'JOB_START') {
    return {
      pair: { ...pair, job: jobReducer(pair.job, event.action) },
      live: event.generation,
    };
  }
  if (event.generation !== liveGeneration) return { pair, live: liveGeneration };
  return { pair: { ...pair, job: jobReducer(pair.job, event.action) }, live: liveGeneration };
}

function run(events: readonly Event[]): Pair {
  let pair: Pair = { analyzer: createInitialAnalyzerState(), job: INITIAL_JOB_STATE };
  let live = 0;
  for (const event of events) {
    const next = settle(pair, event, live);
    pair = next.pair;
    live = next.live;
  }
  return pair;
}

function admitted(events: readonly Event[]): Event[] {
  const kept: Event[] = [];
  let live = 0;
  for (const event of events) {
    if (event.kind === 'ui') {
      kept.push(event);
      continue;
    }
    if (event.action.type === 'JOB_START') {
      live = event.generation;
      kept.push(event);
      continue;
    }
    if (event.generation === live) kept.push(event);
  }
  return kept;
}

function fold(events: readonly Event[]): Pair {
  return events.reduce<Pair>(
    (pair, event) =>
      event.kind === 'ui'
        ? { ...pair, analyzer: analyzerReducer(pair.analyzer, event.action) }
        : { ...pair, job: jobReducer(pair.job, event.action) },
    { analyzer: createInitialAnalyzerState(), job: INITIAL_JOB_STATE },
  );
}

function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const progress = (done: number): JobAction => ({
  type: 'JOB_PROGRESS',
  progress: { done, total: 10, elapsedMs: done },
});

const start = (generation: number): Event => ({
  kind: 'job',
  generation,
  action: { type: 'JOB_START', kind: 'sidepot', signature: `sig-${generation}` },
});

const job = (generation: number, action: JobAction): Event => ({ kind: 'job', generation, action });

const ui = (action: AnalyzerAction): Event => ({ kind: 'ui', action });

describe('reification theorem harness', () => {
  it('folds admitted events, with stale and duplicate messages as τ', () => {
    const events: Event[] = [
      start(1),
      job(1, progress(2)),
      job(1, { type: 'JOB_RESULT', result }),
      job(1, { type: 'JOB_RESULT', result }),
      job(0, { type: 'JOB_RESULT', result }),
      start(2),
      job(1, { type: 'JOB_RESULT', result }),
      job(2, progress(4)),
      job(2, { type: 'JOB_ERROR', error }),
      job(2, { type: 'JOB_CANCELLED' }),
    ];
    const implementation = run(events);
    const reference = fold(admitted(events));
    expect(implementation).toEqual(reference);
    expect(implementation.job.status).toBe('error');
  });

  it('is invariant under permutations of progress and duplicate terminals', () => {
    const basics: Event[] = [
      start(1),
      job(1, progress(1)),
      job(1, progress(2)),
      job(1, { type: 'JOB_RESULT', result }),
      job(1, { type: 'JOB_RESULT', result }),
    ];
    const baseline = run(basics);
    // Swapping adjacent progress/result pairs never changes the terminal cell.
    for (let index = 1; index < basics.length - 1; index++) {
      const swapped = [...basics];
      [swapped[index], swapped[index + 1]] = [swapped[index + 1]!, swapped[index]!];
      expect(run(swapped).job.status).toBe(baseline.job.status);
      expect(run(swapped).job.result).toEqual(baseline.job.result);
      expect(run(swapped).job.progress).toBeNull();
    }
  });

  it('commutes UI actions with unrelated progress', () => {
    const uiAction = ui({ type: 'SET_TRUST', trust: 0.3 });
    const progressAction = job(1, progress(3));
    const a = run([start(1), uiAction, progressAction]);
    const b = run([start(1), progressAction, uiAction]);
    expect(a).toEqual(b);
  });

  it('matches the reference fold over 100 seeded interleavings', () => {
    for (let trial = 0; trial < 100; trial++) {
      const rand = seeded(9000 + trial);
      const events: Event[] = [start(1)];
      let generation = 1;
      for (let index = 0; index < 30; index++) {
        const pick = Math.floor(rand() * 10);
        if (pick < 4) {
          events.push(
            ui({
              type: 'SET_TRUST',
              trust: rand(),
            }),
          );
        } else if (pick < 7) {
          events.push(job(generation, progress(Math.floor(rand() * 10))));
        } else if (pick === 7) {
          events.push(job(generation, { type: 'JOB_RESULT', result }));
        } else if (pick === 8) {
          events.push(job(generation, { type: 'JOB_ERROR', error }));
        } else {
          generation += 1;
          events.push(start(generation));
        }
      }
      expect(run(events)).toEqual(fold(admitted(events)));
    }
  });

  it('keeps a result stale when analyzer inputs change', () => {
    const state = jobReducer(INITIAL_JOB_STATE, {
      type: 'JOB_START',
      kind: 'ev',
      signature: 'before',
    });
    const done = jobReducer(state, { type: 'JOB_RESULT', result });
    expect(selectJobStale(done, 'after')).toBe(true);
    expect(selectJobStale(done, 'before')).toBe(false);
  });
});
