import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initSync } from './pkg/poker_core.js';
import { forceTsEngine, markCoreReady } from './core.js';

// Vitest runs in Node: instantiate synchronously from disk instead of fetching
// a file URL. The jsdom environment can report an http import.meta.url, so fall
// back to the repo-relative committed package path.
const wasmUrl = new URL('./pkg/poker_core_bg.wasm', import.meta.url);
const wasmPath =
  wasmUrl.protocol === 'file:'
    ? fileURLToPath(wasmUrl)
    : join(process.cwd(), 'src/wasm/pkg/poker_core_bg.wasm');

initSync({ module: readFileSync(wasmPath) });
markCoreReady();
// Existing engine tests exercise the TypeScript oracle by default. Tests that
// target the WASM path opt in with forceWasmEngine().
forceTsEngine(true);
