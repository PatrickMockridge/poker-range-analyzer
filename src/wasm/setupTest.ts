import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { initSync } from './pkg/poker_core.js';
import { forceTsEngine, markCoreReady } from './core.js';

// Vitest runs in Node: instantiate synchronously from disk instead of fetching
// a file:// URL. The same committed package is used by the browser build.
initSync({
  module: readFileSync(fileURLToPath(new URL('./pkg/poker_core_bg.wasm', import.meta.url))),
});
markCoreReady();
// Existing engine tests exercise the TypeScript oracle by default. Tests that
// target the WASM path opt in with forceWasmEngine().
forceTsEngine(true);
