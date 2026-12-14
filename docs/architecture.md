# Architecture

The app is a React + TypeScript single-page application. Its numeric engine is Rust compiled
to WebAssembly, with a TypeScript oracle and fallback. The state is a hand-replay model: the
user edits a setup and an action line, and derived state is recomputed from scratch.

For the poker concepts behind the code, see the book's
[How the range checker thinks](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/setup-and-replay.html)
part.

## Layers

```
src/components/      React UI: analyzer, simulator, shared header
src/components/sim/  simulator setup, table, controls, result, history, review banner
src/state/           analyzer reducer, selectors, shared job config builders, range defaults
src/hooks/           worker hooks (equity, EV) and the simulator controller
src/sim/             pure simulator: deal, replay machine, policy, session, review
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

`AnalyzerSeatState` carries `fixedHand` (a belief pin) and `revealedHand` (display-only cards
from a simulated-hand review). `toHandState` includes only `fixedHand`; revealed cards never
enter the belief engine.

`createInitialAnalyzerState()` starts in Hold'em with two seats, 1,000-chip stacks, 10/20
blinds, and the button on seat 0. `LOAD_SCENARIO` replaces the state with a compiled book
example and increments `scenarioNonce`, which resets worker results. `RESET_HAND` returns a
fresh state and also increments the nonce.

`toHandState()` converts analyzer state to the engine's `HandState`. The engine never imports
React or analyzer state.

The formal model — reducers as pure folds, π-calculus worker channels, the reification theorem,
and the executable clause registry — is in [State management](state-management.md). Every live
control/output carries a `data-control-id`/`data-output-id` and a manifest row in
`src/spec/controls.ts`.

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

## Coverage

- `src/engine/coverage/holdem.ts` — exact next-card coverage over the 1326-combo feature table.
- `src/engine/coverage/omaha.ts` — sampled Omaha Hi-Lo coverage via `OmahaFeatureCache`.
- `src/engine/coverage/draw.ts` — replacement-card improvement coverage for 5-card draw.
- `src/components/analyzer/CoveragePanel.tsx` — the Coverage tab, a pure projection of the
  selected seat's current range, board, and dead cards.
- Hold'em computes synchronously; Omaha/draw use the `coverage` worker job
  (`src/engine/runJobs.ts` → `src/workers/equity.worker.ts`).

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

## Simulator

`src/sim/` is a pure domain layer that plays hands against engine-driven opponents. The
`machine.ts` state machine builds a `HandState`, reuses `replayHand`/`getLegalActions`, and
settles with the same side-pot/hi-lo settlement code as the analyzer. The policy layer uses
the shared feature caches, conditioning functions, profiles, and equity/EV engines; an
internal all-revealed replay validates cards while each decision receives only a public view
plus the acting seat's cards.

`src/hooks/useSimController.ts` schedules NPC actions and all-in runout steps. The simulator
reducer owns session stacks, automatic rebuys, button rotation, and completed-hand history.
See [Hand simulator](simulator.md) for the difficulty table, fairness boundary, and review
conversion.

## UI

The duplicated headers were replaced by `src/components/AppHeader.tsx`, which renders the
status badges, the book-example picker, the precision selector, the Analyzer/Simulator mode
switch, and the Book link (`/book/`, new tab). `src/examples/useExampleLoader.ts` reads
`?example=<id>`, compiles the scenario, and dispatches `LOAD_SCENARIO`.

`src/App.tsx` also owns the top-level mode (`?mode=sim`), the simulator reducer, and the
review context. Simulated hands are converted to a `ScenarioDefinition` by
`src/sim/review.ts`, compiled, and loaded with `LOAD_SCENARIO`; a banner in the analyzer
toggles display-only revealed cards or returns to the simulator.

`src/App.tsx` renders `HoldemApp` or `VariantApp`; both use the shared header and reset the
equity/EV hooks when `scenarioNonce` changes. The app root exposes `data-app-ready` and
`data-loaded-example` for screenshot automation.

## Further reading

- [Games](games.md)
- [Range model](range-model.md)
- [Calculation engine](calculation-engine.md)
- [Scenarios](scenarios.md)
