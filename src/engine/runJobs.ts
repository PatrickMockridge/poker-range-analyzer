import type { Card } from './cards';
import { analyzeOutsVsField, type OutsVsFieldReport } from './draws';
import {
  SidePotEquityEngine,
  type SidePotEquityConfig,
  type SidePotEquityResult,
} from './equity/sidePotEquity';
import {
  CandidateEvEngine,
  type CandidateEvConfig,
  type CandidateEvReport,
} from './ev/candidateEv';
import {
  VariantEquityEngine,
  type VariantEquityConfig,
  type VariantEquityResult,
} from './equity/variantEquity';
import {
  VariantEvEngine,
  type VariantEvConfig,
  type VariantEvReport,
} from './ev/variantCandidateEv';
import {
  CancelledError,
  MonteCarloEngine,
  isExactEligible,
  runExact,
  type EquityConfig,
  type EquityResult,
  type PlayerSpec,
} from './equity';
import { drawCoverage } from './coverage/draw';
import { holdemCoverage } from './coverage/holdem';
import { omahaCoverage } from './coverage/omaha';
import type { CoverageJobConfig, CoverageResult } from './coverage/types';
import { UsedCards } from './sampling';
import { getCore } from '../wasm/core';
import { WasmEquityEngine } from './wasm/equityAdapter';
import { WasmEvEngine } from './wasm/evAdapter';
import { WasmSidePotEngine } from './wasm/sidePotAdapter';
import { WasmVariantEquityEngine } from './wasm/variantEquityAdapter';
import { WasmVariantEvEngine } from './wasm/variantEvAdapter';
import { runOutsWasm } from './wasm/outsAdapter';

export interface JobProgress {
  done: number;
  total: number;
  equities?: number[];
  elapsedMs: number;
}

export interface JobHooks {
  onProgress?: (progress: JobProgress) => void;
  isCancelled?: () => boolean;
}

export interface OutsJobConfig {
  hero: readonly [Card, Card];
  board: readonly Card[];
  villains: readonly PlayerSpec[];
  seed: number;
  threshold?: number;
  maxEvaluations?: number;
}

function disposeEngine(engine: unknown): void {
  const dispose = (engine as { dispose?: () => void } | null)?.dispose;
  if (typeof dispose === 'function') dispose.call(engine);
}

const yieldToEventLoop = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

/**
 * Run an equity job in ~8-24 ms slices, yielding between slices so the worker
 * can process cancellation messages and post progress. Exact jobs run in one
 * synchronous pass (bounded by the exact budget).
 */
export async function runEquityJob(
  config: EquityConfig,
  hooks: JobHooks = {},
): Promise<EquityResult> {
  const started = Date.now();
  if (isExactEligible(config)) {
    hooks.onProgress?.({ done: 0, total: 1, elapsedMs: 0 });
    return runExact(config, {
      onProgress: (done, total) =>
        hooks.onProgress?.({ done, total, elapsedMs: Date.now() - started }),
      isCancelled: hooks.isCancelled,
    });
  }

  const core = getCore();
  const engine = core ? new WasmEquityEngine(config, core) : new MonteCarloEngine(config);
  let chunk = 2000;
  let lastProgress = 0;

  while (!engine.done) {
    if (hooks.isCancelled?.()) {
      disposeEngine(engine);
      throw new CancelledError();
    }

    const chunkStart = Date.now();
    engine.step(chunk);
    const chunkMs = Date.now() - chunkStart;

    if (chunkMs < 8) chunk = Math.min(chunk * 2, 50_000);
    else if (chunkMs > 24) chunk = Math.max(250, chunk >> 1);

    const now = Date.now();
    if (now - lastProgress >= 100 || engine.done) {
      lastProgress = now;
      hooks.onProgress?.({
        done: engine.accepted,
        total: engine.target,
        equities: engine.snapshot().map((player) => player.equity),
        elapsedMs: now - started,
      });
    }
    await yieldToEventLoop();
  }

  return engine.result();
}

/** Side-pot equity over per-combo beliefs, sliced for progress and cancel. */
export async function runSidePotEquityJob(
  config: SidePotEquityConfig,
  hooks: JobHooks = {},
): Promise<SidePotEquityResult> {
  const started = Date.now();
  const core = getCore();
  const engine = core ? new WasmSidePotEngine(config, core) : new SidePotEquityEngine(config);
  let chunk = 2000;
  let lastProgress = 0;

  while (!engine.done) {
    if (hooks.isCancelled?.()) {
      disposeEngine(engine);
      throw new CancelledError();
    }
    const chunkStart = Date.now();
    engine.step(chunk);
    const chunkMs = Date.now() - chunkStart;

    if (chunkMs < 8) chunk = Math.min(chunk * 2, 50_000);
    else if (chunkMs > 24) chunk = Math.max(250, chunk >> 1);

    const now = Date.now();
    if (now - lastProgress >= 100 || engine.done) {
      lastProgress = now;
      hooks.onProgress?.({
        done: engine.accepted,
        total: engine.target,
        equities: engine.snapshot().map((player) => player.equity),
        elapsedMs: now - started,
      });
    }
    await yieldToEventLoop();
  }
  return engine.result();
}

/** Candidate EV and fold equity with sliced progress and cancellation. */
export async function runEvJob(
  config: CandidateEvConfig,
  hooks: JobHooks = {},
): Promise<CandidateEvReport> {
  const started = Date.now();
  const core = getCore();
  const engine = core ? new WasmEvEngine(config, core) : new CandidateEvEngine(config);
  let chunk = 1000;
  let lastProgress = 0;

  while (!engine.done) {
    if (hooks.isCancelled?.()) {
      disposeEngine(engine);
      throw new CancelledError();
    }
    const chunkStart = Date.now();
    engine.step(chunk);
    const chunkMs = Date.now() - chunkStart;

    if (chunkMs < 8) chunk = Math.min(chunk * 2, 50_000);
    else if (chunkMs > 24) chunk = Math.max(100, chunk >> 1);

    const now = Date.now();
    if (now - lastProgress >= 100 || engine.done) {
      lastProgress = now;
      hooks.onProgress?.({
        done: engine.accepted,
        total: engine.target,
        elapsedMs: now - started,
      });
    }
    await yieldToEventLoop();
  }
  return engine.result();
}

/** Sparse variant equity (Omaha hi-lo or 5-card draw). */
export async function runVariantEquityJob(
  config: VariantEquityConfig,
  hooks: JobHooks = {},
): Promise<VariantEquityResult> {
  const started = Date.now();
  const core = getCore();
  const engine = core ? new WasmVariantEquityEngine(config, core) : new VariantEquityEngine(config);
  let chunk = 500;
  let lastProgress = 0;

  while (!engine.done) {
    if (hooks.isCancelled?.()) {
      disposeEngine(engine);
      throw new CancelledError();
    }
    const chunkStart = Date.now();
    engine.step(chunk);
    const chunkMs = Date.now() - chunkStart;
    if (chunkMs < 8) chunk = Math.min(chunk * 2, 20_000);
    else if (chunkMs > 24) chunk = Math.max(50, chunk >> 1);

    const now = Date.now();
    if (now - lastProgress >= 100 || engine.done) {
      lastProgress = now;
      hooks.onProgress?.({
        done: engine.attempts,
        total: config.trials,
        equities: engine.snapshot().map((player) => player.equity),
        elapsedMs: now - started,
      });
    }
    await yieldToEventLoop();
  }
  return engine.result();
}

/** Sparse variant candidate EV (Omaha hi-lo or post-draw). */
export async function runVariantEvJob(
  config: VariantEvConfig,
  hooks: JobHooks = {},
): Promise<VariantEvReport> {
  const started = Date.now();
  const core = getCore();
  const engine = core ? new WasmVariantEvEngine(config, core) : new VariantEvEngine(config);
  let chunk = 200;
  let lastProgress = 0;

  while (!engine.done) {
    if (hooks.isCancelled?.()) {
      disposeEngine(engine);
      throw new CancelledError();
    }
    const chunkStart = Date.now();
    engine.step(chunk);
    const chunkMs = Date.now() - chunkStart;
    if (chunkMs < 8) chunk = Math.min(chunk * 2, 10_000);
    else if (chunkMs > 24) chunk = Math.max(25, chunk >> 1);

    const now = Date.now();
    if (now - lastProgress >= 100 || engine.done) {
      lastProgress = now;
      hooks.onProgress?.({
        done: engine.attempts,
        total: config.trials,
        elapsedMs: now - started,
      });
    }
    await yieldToEventLoop();
  }
  return engine.result();
}

/**
 * Coverage is an exact projection over the sampled range, so progress is coarse (start/end).
 *
 * @spec U-COVERAGE
 */
export async function runCoverageJob(
  config: CoverageJobConfig,
  hooks: JobHooks = {},
): Promise<CoverageResult> {
  const started = Date.now();
  hooks.onProgress?.({ done: 0, total: 1, elapsedMs: 0 });
  if (hooks.isCancelled?.()) throw new CancelledError();
  const candidates = new UsedCards();
  const range = new UsedCards();
  const self = new Set(config.selfCards);
  for (const card of config.dead) {
    candidates.add(card);
    if (!self.has(card)) range.add(card);
  }
  const dead = { candidates, range };
  let result: CoverageResult;
  if (config.variant === 'holdem') {
    result = holdemCoverage(config.dense ?? new Float32Array(1326), config.board, dead);
  } else if (config.variant === 'omaha-hilo') {
    result = omahaCoverage(
      config.sparse ?? { holeSize: 4, comboIds: new Uint32Array(), weights: new Float32Array() },
      config.board,
      dead,
      config.sampleLimit,
    );
  } else {
    result = drawCoverage(
      config.sparse ?? { holeSize: 5, comboIds: new Uint32Array(), weights: new Float32Array() },
      dead,
      config.sampleLimit,
    );
  }
  if (hooks.isCancelled?.()) throw new CancelledError();
  hooks.onProgress?.({ done: 1, total: 1, elapsedMs: Date.now() - started });
  return result;
}

/** Outs-vs-field is sampled and budgeted; progress is coarse (start/end). */
export async function runOutsJob(
  config: OutsJobConfig,
  hooks: JobHooks = {},
): Promise<OutsVsFieldReport> {
  if (hooks.isCancelled?.()) throw new CancelledError();
  hooks.onProgress?.({ done: 0, total: 1, elapsedMs: 0 });
  const core = getCore();
  const report = core
    ? runOutsWasm(
        {
          hero: config.hero,
          board: config.board,
          villains: config.villains,
          seed: config.seed,
          threshold: config.threshold,
          maxEvaluations: config.maxEvaluations,
        },
        core,
      )
    : analyzeOutsVsField(config.hero, config.board, config.villains, {
        seed: config.seed,
        threshold: config.threshold,
        maxEvaluations: config.maxEvaluations,
      });
  hooks.onProgress?.({ done: 1, total: 1, elapsedMs: 0 });
  return report;
}
