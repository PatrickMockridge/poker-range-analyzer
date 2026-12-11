import {
  SidePotEquityEngine,
  type SidePotEquityConfig,
  type SidePotEquityResult,
} from '../engine/equity/sidePotEquity';
import {
  VariantEquityEngine,
  type VariantEquityConfig,
  type VariantEquityResult,
} from '../engine/equity/variantEquity';
import {
  CandidateEvEngine,
  type CandidateEvConfig,
  type CandidateEvReport,
} from '../engine/ev/candidateEv';
import {
  VariantEvEngine,
  type VariantEvConfig,
  type VariantEvReport,
} from '../engine/ev/variantCandidateEv';
import { WasmSidePotEngine } from '../engine/wasm/sidePotAdapter';
import { WasmVariantEquityEngine } from '../engine/wasm/variantEquityAdapter';
import { WasmEvEngine } from '../engine/wasm/evAdapter';
import { WasmVariantEvEngine } from '../engine/wasm/variantEvAdapter';
import { getCore } from '../wasm/core';

type SyncEngine<T> = {
  readonly done: boolean;
  step(maxAttempts: number): void;
  result(): T;
  dispose?: () => void;
};

function drain<T>(engine: SyncEngine<T>, attempts: number): T {
  try {
    while (!engine.done) engine.step(attempts);
    return engine.result();
  } finally {
    engine.dispose?.();
  }
}

/**
 * Run a side-pot equity calculation synchronously.
 *
 * Design: the WASM engine is preferred when loaded, and the TypeScript engine is the fallback so
 * both paths produce parity results.
 *
 * @spec P-PARITY, S-DET
 */
export function runSidePotSync(config: SidePotEquityConfig): SidePotEquityResult {
  const core = getCore();
  const engine = core ? new WasmSidePotEngine(config, core) : new SidePotEquityEngine(config);
  return drain(engine, Math.max(1000, config.trials));
}

/**
 * Run a variant equity calculation synchronously.
 *
 * Design: the WASM engine is preferred when loaded, with the TypeScript engine as the parity
 * fallback.
 *
 * @spec P-PARITY, S-DET
 */
export function runVariantEquitySync(config: VariantEquityConfig): VariantEquityResult {
  const core = getCore();
  const engine = core ? new WasmVariantEquityEngine(config, core) : new VariantEquityEngine(config);
  return drain(engine, 5000);
}

/**
 * Run a candidate EV calculation synchronously.
 *
 * Design: the WASM engine is preferred when loaded, with the TypeScript engine as the parity
 * fallback.
 *
 * @spec P-PARITY, S-DET
 */
export function runEvSync(config: CandidateEvConfig): CandidateEvReport {
  const core = getCore();
  const engine = core ? new WasmEvEngine(config, core) : new CandidateEvEngine(config);
  return drain(engine, Math.max(1000, config.trials));
}

/**
 * Run a variant candidate EV calculation synchronously.
 *
 * Design: the WASM engine is preferred when loaded, with the TypeScript engine as the parity
 * fallback.
 *
 * @spec P-PARITY, S-DET
 */
export function runVariantEvSync(config: VariantEvConfig): VariantEvReport {
  const core = getCore();
  const engine = core ? new WasmVariantEvEngine(config, core) : new VariantEvEngine(config);
  return drain(engine, 2000);
}
