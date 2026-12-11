# Architecture

The app is a React + TypeScript single-page application. Its numeric engine is Rust compiled
to WebAssembly, with a TypeScript oracle and fallback. The state is a hand-replay model: the
user edits a setup and an action line, and derived state is recomputed from scratch.

For the poker concepts behind the code, see the book's
[How the range checker thinks](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/setup-and-replay.html)
part.

## Layers

```
src/components/      React UI: setup, seat strip, timelines, action entry, inspector
src/state/           analyzer reducer, selectors, shared job config builders
src/hooks/           worker hooks (equity, EV)
src/examples/        book scenario definitions, compiler, measurement, checks
src/engine/          pure TypeScript engine: cards, replay, beliefs, equity, EV
src/engine/wasm/     WASM session adapters and parity tests
src/workers/         worker protocol, sharded pool client, result merging
src/wasm/            loaders and the committed wasm-pack package
rust/poker-core/     Rust numeric engine
```

## State

`src/state/analyzerReducer.ts` defines `AnalyzerState`: variant, betting structure, fixed-limit
config, seats, button, blinds/ante, board, actions, profiles, trust, UI state, and the loaded
book example id. The reducer actions cover setup edits, action entry, range editing, profile
editing, selection, and book scenario loading.

`createInitialAnalyzerState()` starts in Hold'em with two seats, 1,000-chip stacks, 10/20
blinds, and the button on seat 0. `LOAD_SCENARIO` replaces the state with a compiled book
example and increments `scenarioNonce`, which resets worker results. `RESET_HAND` returns a
fresh state and also increments the nonce.

`toHandState()` converts analyzer state to the engine's `HandState`. The engine never imports
React or analyzer state.

## Replay

`src/engine/hand/replay.ts` is the source of truth for turn order, legal actions, street
closure, all-ins, pot layers, and uncalled returns. Positions come from
`src/engine/hand/positions.ts`; betting rules come from `src/engine/hand/betting.ts`. A replay
error disables equity/EV.

For the rules modeled, see [Games](games.md) and the book's
[Setup, replay, and legal action](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/setup-and-replay.html).

## Beliefs

`src/engine/belief/conditioning.ts` handles Hold'em:

- starting ranges are 169-class weights;
- conditioning converts them to per-combo beliefs, applies dead cards, and reweights by the
  profile likelihood at each action node;
- the node keeps prior, posterior, likelihood, composition, kept/dropped classes, and warnings.

Omaha uses `conditioningVariant.ts` and sparse beliefs; 5-card draw uses `conditioningDraw.ts`,
the public draw count, and sampled hidden replacements. Shared feature caches live in
`features.ts`, `omahaFeatures.ts`, and `drawFeatures.ts`.

The model update is documented in the book's
[How ranges become beliefs](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/ranges-to-beliefs.html).

## Equity and EV

- `src/engine/equity/sidePotEquity.ts` — Hold'em and side-pot equity.
- `src/engine/equity/variantEquity.ts` — Omaha Hi-Lo and draw equity.
- `src/engine/ev/candidateEv.ts` — Hold'em candidate EV and fold equity.
- `src/engine/ev/variantCandidateEv.ts` — Omaha/draw candidate EV.
- `src/state/jobConfigs.ts` — shared builders used by both the panels and the book-number
  generator, so the book measures the same inputs the UI runs.

The panels call the builders with `randomSeed()`; the book checks call them with fixed seeds.

## Workers and WASM

`src/workers/workerClient.ts` owns a pool of module workers. Jobs are split into deterministic
shards (`mergeResults.ts`), results are merged with trial-weighted means and pooled confidence
intervals, and cancellation drops queued shards. Each worker has its own WASM instance. See
[Calculation engine](calculation-engine.md).

## UI

The duplicated headers were replaced by `src/components/AppHeader.tsx`, which renders the
status badges, the book-example picker, the precision selector, and the Book link
(`/book/`, new tab). `src/examples/useExampleLoader.ts` reads `?example=<id>`, compiles the
scenario, and dispatches `LOAD_SCENARIO`.

`src/App.tsx` renders `HoldemApp` or `VariantApp`; both use the shared header and reset the
equity/EV hooks when `scenarioNonce` changes. The app root exposes `data-app-ready` and
`data-loaded-example` for screenshot automation.

## Further reading

- [Games](games.md)
- [Range model](range-model.md)
- [Calculation engine](calculation-engine.md)
- [Scenarios](scenarios.md)
