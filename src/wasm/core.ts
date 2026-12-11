import * as wasm from './pkg/poker_core.js';

export type WasmCore = typeof wasm;

type Status = 'unloaded' | 'loading' | 'ready' | 'failed';

let status: Status = 'unloaded';
let forceTs = false;

/** The loaded WASM module, or null when unavailable/forced off. */
export function getCore(): WasmCore | null {
  return status === 'ready' && !forceTs ? wasm : null;
}

export function coreStatus(): Status {
  return status;
}

/**
 * Load and instantiate the engine. Browser and worker entry points await this
 * before rendering/handling jobs; on failure the TypeScript engine is used.
 */
export async function loadCore(): Promise<boolean> {
  if (status === 'ready') return true;
  if (status === 'failed') return false;
  status = 'loading';
  try {
    await wasm.default({
      module_or_path: new URL('./pkg/poker_core_bg.wasm', import.meta.url),
    });
    status = 'ready';
    return true;
  } catch (error) {
    console.warn('WASM engine unavailable; using the TypeScript engine.', error);
    status = 'failed';
    return false;
  }
}

/** Used by the Vitest setup after a synchronous `initSync`. */
export function markCoreReady(): void {
  status = 'ready';
}

export function forceTsEngine(enable = true): void {
  forceTs = enable;
}

export function forceWasmEngine(): void {
  forceTs = false;
}
