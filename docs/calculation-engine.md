# Calculation engine

The numeric engine is Rust compiled to WebAssembly (`rust/poker-core`). The committed
wasm-pack package is in `src/wasm/pkg`, so build, test, and deploy do not require Rust. The
TypeScript engine remains the oracle and fallback.

## What is in Rust

- evaluators: Hold'em, Omaha high/low, draw;
- bit-exact sfc32/splitmix32 RNG;
- dense and sparse sampling;
- Hold'em/side-pot/variant equity;
- candidate EV;
- Hold'em/Omaha/draw feature tables;
- the draw post-draw sampler.

React, replay, legal actions, pot construction, state, notation/preset text handling, and the
book scenario compiler remain TypeScript.

## Retained sessions

WASM is not called per trial. Each job constructs a session once with flattened typed arrays;
the hot loop stays inside Rust. TS adapters in `src/engine/wasm/` implement the same
`step`/`done`/`snapshot`/`result` shape as the TypeScript engines. Only small result packets
cross the boundary. Each worker owns its own WASM instance, so GitHub Pages needs no
COOP/COEP headers.

`src/wasm/core.ts` loads the module in the browser, `src/wasm/setupTest.ts` initializes it
synchronously for Vitest, and `forceTsEngine()`/`forceWasmEngine()` select the engine in
tests.

## Worker fan-out

`src/workers/workerClient.ts` is a pooled client:

- up to `min(4, hardwareConcurrency - 1)` module workers per hook;
- deterministic logical shards (`shardCountFor`, `deriveShardSeed`, `shardTrials`) in
  `src/workers/mergeResults.ts`;
- trial-weighted result merging and pooled 95% confidence intervals;
- job progress aggregation, cancellation, idle warmup, and per-job shard routing;
- exact heads-up jobs run on one worker and are not sharded.

Sharding is independent of worker count: reruns produce the same answer regardless of how
many cores are available. See
[Testing](testing.md) for the merge and parity tests.

## Coverage job

`src/engine/coverage/` exposes exact Hold'em coverage and sampled Omaha/draw coverage. Hold'em
runs synchronously in the main thread because 52 hypothetical feature tables cost tens of
milliseconds. Omaha and draw run through the `coverage` worker job: the range is stride-sampled
to a bounded number of active combos, the request carries the sparse ids and weights, and the
result reports both the used and total combo counts. Coverage is one shot, not Monte Carlo;
progress is coarse (start/end) and cancellation is cooperative between jobs. The worker protocol
adds `SerializedCoverageConfig` and `toCoverageConfig`, and the client keeps coverage unsharded.
If the worker does not answer within a short grace period, the Coverage tab computes a
500-combo synchronous fallback so the view remains usable when workers are unavailable.

## Equivalence

Parity tests compare the TypeScript and WASM implementations:

- evaluators, RNG streams, combinadics;
- equity, side pots, variant equity/EV;
- feature tables and draw features;
- the post-draw sampler.

Results are asserted exactly (or within `1e-12`) for identical seeds/configs. The TypeScript
engine is the oracle; the WASM path must match it.

## Measured speedups

Single-core Node 22 measurements from `npm run bench`:

| Benchmark                        | TypeScript |     WASM |
| -------------------------------- | ---------: | -------: |
| `evaluate7` per 1,000 hands      |   0.283 ms | 0.140 ms |
| 10-player preflop, 5k trials     |      65 ms |   9.9 ms |
| 6-player flop, 5k trials         |    30.5 ms |   4.7 ms |
| Omaha Hi-Lo 3-player, 400 trials |    27.6 ms |   8.5 ms |

The browser pool adds wall-clock parallelism. Sharded 20k-trial jobs run in tens of
milliseconds on a typical multi-core machine.

## Rebuilding the package

```bash
npm run wasm
```

Requires rustc, the `wasm32-unknown-unknown` target, wasm-pack, and wasm-opt. wasm-pack's
optimizer is disabled in `rust/poker-core/Cargo.toml` because the system binaryen rejects the
bulk-memory instructions emitted by rustc 1.95; the committed module is built without
wasm-opt.

`npm test`, `npm run build`, and `npm run deploy` use the committed package and do not require
Rust. Rebuild and commit `src/wasm/pkg` whenever Rust changes.

## Known limits

- Sharded runs merge per-shard statistics; the pooled interval is an approximation.
- Exact heads-up equity is not sharded.
- Conditioned beliefs are computed synchronously on the main thread; the heavy kernels are
  WASM, but a very slow device may see a frame hitch on draw-precise settings.
- The WASM package is fetched on load (~100 KB gzipped); if instantiation fails, the app uses
  the TypeScript engine.

For the model's poker limits, see [Limitations](limitations.md) and the book's
[assumptions page](https://patrickmockridge.github.io/poker-range-analyzer/book/reference/assumptions-and-limits.html).
