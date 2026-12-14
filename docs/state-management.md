# State management

This document specifies how the app manages state. It has two formal lenses. The λ-calculus
describes the pure core: state is a value, actions are a sum type, and every reducer is a total
curried function folded over a sequence of actions. The π-calculus describes the concurrent
shell: the worker pool, its channels, fresh job names, message guards, cancellation, and the
merge of sharded results.

The goal is not notation for its own sake. Every clause below has a stable id, a docstring tag in
the code, and an executable test. The control manifest in `src/spec/controls.ts` cites clauses for
every slider, button, selector, display, and output. The audit in `src/spec/traceability.test.ts`
fails if the document, the registry, the docstrings, the source attributes, the actions, and the
tests disagree.

See [Architecture](architecture.md) for the component map, [Calculation engine](calculation-engine.md)
for the numeric engine, and [Hand simulator](simulator.md) for the poker-facing simulator.

## Scope and state classes

The app has four kinds of state. Only the first is domain state in a reducer; the others are
explicitly typed and tested.

| Class        | Examples                                                       | Owner                              | Rule                                                   |
| ------------ | -------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------ |
| Domain state | `AnalyzerState`, `SimSession`, `SimHand`                       | `analyzerReducer`, `simReducer`    | Pure reducers; rendered by projection                  |
| Process cell | Equity/EV `WorkerJobState`                                     | `jobReducer` in `useEquityWorker`  | Pure transitions; channel callbacks dispatch actions   |
| Draft cell   | action amount, range notation text, setup draft, pending cards | component `useState`               | Declared in `U-LOCAL`; committed by exactly one action |
| Navigation   | `App.mode`, review context, setup open                         | `useState` in `App`/`SimulatorApp` | Declared in `U-LOCAL`; tested through the DOM          |

The async boundary obeys one rule: a worker response never mutates state directly. The client
receives it, filters stale names, and the hook reifies the outcome as a `JobAction`. This is the
`P-REIFY` clause and the reification theorem below.

## State, actions, and the reducer (λ)

### L-STATE · State is a dependent product

`AnalyzerState` is a product of fields whose well-formedness depends on other fields: the board's
shape depends on the street, each seat's variant range depends on the table variant, and the
selected action id depends on the action list. Write the analyzer state as:

```
S = Variant × Betting × FixedLimit × Seat[2..10] × ButtonSeatId
  × SmallBlind × BigBlind × Ante × Board × Action*
  × ProfileMap × Trust × UI × NextActionId × Brush
  × SetupOpen × LoadedExample × ScenarioNonce

Seat  = Id × Label × Stack × Prior × Range169 × VariantRange? × ProfileId
      × FixedHand? × RevealedHand?
Prior = {computed, action, vs?} | {chart, presetId} | manual | scenario
Board = Flop[≤3] × Turn? × River?        (Turn ⇒ |Flop| = 3; River ⇒ Turn ≠ null)
UI    = SeatId × ActionId? × Tab × GridMode × RangeDisplayMode × CoverageMetric × Precision
```

The simulator state has the same shape around `SimSession = SessionId × Config × SeatRuntime*
× ButtonSeatId × HandNumber × SimHand? × History × Incognito × ShowHands × HistoryOpen × Error`.

### L-ACTION · Actions are a discriminated sum

Each action is a constructor of a sum type with a payload product. The analyzer has 38
constructors (`SET_VARIANT` through `LOAD_SCENARIO`); the simulator has 13 (`START_SESSION`
through `SET_ERROR`); the job cell has 6 (`JOB_START` through `JOB_RESET`). The runtime tuples
`ANALYZER_ACTION_TYPES`, `SIM_ACTION_TYPES`, and `JOB_ACTION_TYPES` are checked for exhaustiveness
at compile time and by the `T-ACTIONS` audit.

```
A = Σ_{c ∈ C} A_c
R : S → A → S
```

### L-REDUCE · The reducer is curried and pure

`analyzerReducer(state, action)` and `simReducer(state, action, env)` are total functions: every
action, including an unknown or illegal one, returns a state. They perform no I/O, read no clock,
and never mutate their arguments. The simulator's ambient effects are passed through `SimEnv`
(`S-DET`), not called directly.

### L-FOLD · Dispatch streams fold

A sequence of actions is a left fold:

```
fold : S → A* → S
fold s ε        = s
fold s (α · αs) = fold (R s α) αs
fold s (xs ++ ys) = fold (fold s xs) ys
```

React delivery may batch dispatches, but the reducer order is the dispatch order. The fold law is
tested directly, not inferred from React behavior.

### L-ID · Rejected actions are identity

A typed but illegal action returns the **same state reference**. This makes rejection
observationally identical to "no event" and lets the π model treat it as τ. The guarded cases
include adding a tenth seat, removing seat 0 or shrinking below two seats, switching to the
current variant, a non-positive blind, an out-of-range button or seat selection, a malformed
board, a duplicate board card, an unknown action id, an unknown profile, and an action for an
unknown seat.

`R s α = s` for every rejected `α`. Tests assert reference equality, not deep equality.

### L-DET · Determinism and referential transparency

For the same `(s, α)`, the reducer returns a deep-equal result across runs and platforms. State
contains no hidden mutable cells. Randomness enters only as an explicit seed in an action, job
config, or `SimEnv`; the analyzer reducer and selectors contain no `Date.now`, `Math.random`, or
`performance.now`. `docstrings.test.ts` scans those sources for impure calls.

### L-INV · Well-formedness is preserved

Define `WF(s)` as: 2–10 seats with ids `0..n-1` in order; hero seat 0 present; canonical labels;
boards with at most three flop cards, a turn only after a full flop, a river only after a turn, and
no duplicate cards; action ids strictly increasing from 1 and unique; `selectedActionId` either
null or an existing id; `selectedSeatId` in range; `trust` and `brush` in `[0, 100]`; profile
facing frequencies normalized; every variant range matching `state.variant`. Then `WF(s₀)` holds
and `WF(R s α)` holds for every generated action sequence. The laws test seeds long sequences and
checks `WF` after every step.

### L-PROJ · toHandState is the belief projection

`π = toHandState : S → H` is the only path from analyzer state to the replay/belief engine. It
erases `ui`, `profiles`, `trust`, `brush`, `setupOpen`, `loadedExample`, `nextActionId`,
`scenarioNonce`, and `Seat.revealedHand`. Two states that differ only in erased fields project to
the same `HandState`. For belief-relevant actions, `π(R s α) = R_H(π s, α_H)`; for UI-only
actions, `π(R s α) = π s`.

### L-REVEAL · Revealed cards are display-only

`revealedHand` exists in analyzer state solely to display opponent cards in a simulated-hand
review. It is included in `usedCards` (so a picker cannot reuse a revealed card) but excluded
from `toHandState`, so it never pins a belief or changes conditioning. `SET_HERO_HAND` and
`SET_SEAT_HAND` clear it. A review may therefore reveal cards without collapsing the posterior.

### L-NONCE · scenarioNonce is monotone

```
nonce(R s (SET_VARIANT v)) = nonce(s) + 1   if v ≠ variant(s), else nonce(s)
nonce(R s RESET_HAND)      = nonce(s) + 1
nonce(R s (LOAD_SCENARIO …)) = nonce(s) + 1
nonce(R s α)               = nonce(s)        otherwise
```

The nonce changes only when the whole hand is replaced. Two worker hooks reset on a nonce change,
which cancels in-flight jobs before the next hand's inputs are used.

### L-SEAT · Seat algebra

Seats live in ids `0..n-1` with seat 0 fixed as the hero. `ADD_SEAT` refuses at 10; `REMOVE_SEAT`
refuses seat 0 and refuses to go below 2; both relabel seats in id order. Removing a seat clears
the action list because the line refers to seat ids; it also clamps the button and selection.
Adding or removing a seat preserves the seat-is-not-a-player identity used by the UI.

### L-BOARD · Board algebra

`ADD_BOARD_CARD` appends a flop card only while the flop has fewer than three cards, a turn only
after a full flop, and a river only after a turn; it rejects cards already in use. Removing a turn
clears the river; removing a flop card clears the turn and river. `SET_BOARD` accepts only a
structurally well-formed board. Clearing the board returns the empty shape.

### L-AID · Action identity algebra

Action ids start at 1 and are assigned by `nextActionId`. `ADD_ACTION` appends the record,
increments `nextActionId`, and selects the new record and its seat. `TRUNCATE_FROM` keeps ids
below the cut and drops a selection that no longer exists. `UNDO_ACTION` drops the last record and
clears the selection only when it pointed at that record. `RESET_ACTIONS` clears both.

### L-UI · UI selection and clamping

Selecting a seat clears the action selection. Selecting an action selects its seat. Trust is
clamped to `[0, 1]`; brush is rounded and clamped to `[0, 100]`; profile frequencies are clamped
and normalized. `SET_RANGE_DISPLAY_MODE` selects the grid's inclusion-weight or share projection,
and `SET_COVERAGE_METRIC` selects the Coverage tab's metric; neither changes belief-relevant
fields. UI actions never change belief-relevant fields.

### L-PROFILE · Profile normalization

`SET_PROFILE_FIELD` clamps the edited field, then normalizes the bucket's facing frequencies to
sum to one. `SET_PROFILE` requires an existing seat and an existing profile id. Editing a profile
does not rewrite existing action sources; it changes how the same line is conditioned.

### L-PRIOR · Computed starting ranges

Every seat carries an explicit prior source: `computed`, `chart`, `manual`, or `scenario`.
`computed` priors are a pure function of variant, position, preflop role, versus-position, and
stack-in-BB; they never read a clock or randomness. Adding or removing a seat, changing the
button, changing the stack or blinds, or switching variant re-resolves every `computed` seat.
`manual`, `chart`, and `scenario` priors keep their stored weights across those edits. Added
seats are position-aware. Painting or importing a starting range converts it to `manual`;
applying a chart converts it to `chart`.

### L-VARIANT · Variant replacement

Switching variant is a replacement event: it assigns position-based starting ranges for the new
variant, clears fixed hands and revealed cards, clears the board and actions, resets the action id
counter and UI selections, opens setup, clears `loadedExample`, and increments `scenarioNonce`.
Switching to the current variant is the identity.

### L-LOAD · Scenario load

`LOAD_SCENARIO` replaces the whole analyzer state with a validated compiled scenario, sets
`loadedExample` to its id, and increments `scenarioNonce`. It does not accept arbitrary URL state;
only bundled scenario ids reach this action. `RESET_HAND` returns to the default state while
preserving and incrementing the nonce.

## Simulator reducer and controller (λ)

### S-REDUCE · Phase gating, errors, settle idempotence

`APPLY_ACTION` delegates legality to `machine.appendAction`; a rejection becomes `state.error`,
never a throw. `REVEAL_STREET` is identity unless the phase is `all-in-runout`. `SETTLE` is
identity when a result already exists and otherwise settles once. `NEXT_HAND` returns an error
state unless the current hand is settled. `START_SESSION` always returns a session, possibly with
a validation error. Illegal appends do not mutate the input hand.

### S-PHASE · Phase is derived, never assigned

`machine.refreshHand` recomputes `phase` and `revealedBoardCount` from the action list,
contributions, and table config. The equations:

```
complete      ⇔ handOver ∨ actor = null
all-in-runout ⇔ every live seat is all-in ∧ board incomplete ∧ no pending draw
awaiting-hero ⇔ actor = hero ∧ ¬autoPlayHero
acting        otherwise
```

No code path assigns `phase` directly except `refreshHand` and the settlement transition.

### S-CARDS · Card conservation

Initial hands, the pre-dealt board, discards, and draw replacements are disjoint. The deck is a
permutation of 52 cards, the board is a prefix of the deal, and draw replacements consume the
cursor once. A draw exchange reconstructs the seat's current hand from the kept cards plus
replacements. Playouts across all three variants and 2–10 seats (5 for draw) assert uniqueness.

### S-CHIPS · Chip conservation and rebuy

For every settled hand, each player's shares plus returned uncalled chips equal their
contributions, and the sum of final stacks equals the sum of starting stacks. Side-pot layers,
hi/lo halves, quartering, and odd-chip ordering follow the engine settlement. After settlement,
a seat at zero is rebought to its configured starting stack for the next hand; the existing
session stacks carry forward otherwise.

### S-BUTTON · Button rotation and next-hand precondition

`NEXT_HAND` requires a settled hand. The button moves to `(button + 1) mod seats`, the hand number
increments, and `showHands` resets. A hand's `buttonSeatId` is frozen in `SimHand`; rotating the
session button does not rewrite a completed hand.

### S-HISTORY · History cap, dedupe, persistence

History is newest-first, capped at 30, deduped by id, and persisted under
`poker.sim.history.v1`. Ids include the session id, hand seed, and hand number. Corrupt or
quota-failing storage is ignored, never thrown. Incognito skips appending new hands. Typed-array
ranges survive the JSON round trip.

### S-DET · Seeded determinism and SimEnv

Deal seeds derive from the session seed and hand number. Policy, equity, and EV seeds derive from
the hand seed, action count, and actor. The same transcript and seed produce the same actions and
settlement. The reducer's only ambient reads are injected through `SimEnv { now, newSessionId }`;
tests pass fixed values, production passes `defaultSimEnv`.

### S-CTRL · Controller step planner

`planSimStep` is a pure function returning one of: `dispatch` (a reveal or settle action with a
delay), `decide` (the hand, replay, actor, and seed needed for an NPC or auto-played hero),
`error` (a replay failure to reify), or `wait`. `useSimController` only schedules the plan and
dispatches one action when the timer fires. Cleanup clears the timer, so StrictMode cannot leave
two pending steps.

## Processes, names, and the worker pool (π)

### P-SYNTAX · Process syntax and encoding

```
P,Q ::= 0 | x̄⟨y⟩.P | x(y).P | P|Q | (νx)P | !P | [x=y]P | τ.P
```

The UI, controller, pool client, workers, and WASM sessions are processes. Input and output are
`postMessage` channels; restriction `(νx)` is a fresh job id or generation; matching `[x=y]` is
the route/guard check; τ is a dropped message. Structural congruence and the usual reduction rules
apply.

### P-POOL · Replicated workers

The client owns 1–4 module workers, each with its own WASM instance. A job is split into
deterministic shards; idle workers receive shards until the job is complete; results are stored by
shard index and merged once. There is no FIFO job queue: a new run supersedes the active one. The
pool is a replicated process `! w(x). W(x)`.

### P-NAME · Fresh generations and shard names

Each `run` increments a client generation `γ` and allocates a fresh monotonic `jobId` `κ` per
shard. `(νγ)(νκ̄)` gives freshness: routes key on `κ`, progress reports the generation, and a
stale `cancelled` cannot terminate a newer job. `scenarioNonce` is the analyzer-side generation;
it is not sent to the worker.

### P-GUARD · Stale and duplicate messages as τ

A response is admitted only when its `jobId` is in the route map, the route's worker is the
sender, the active job exists, and the job is not finished. Late, duplicate, or old-generation
messages therefore have no transition: they are τ. The worker applies the same rule before
posting, with `postIfCurrent`.

### P-CANCEL · Cooperative cancellation

`cancelActive` marks the job finished, clears routes, posts `cancel` to busy workers, and notifies
the caller once. Workers check cancellation between engine slices and reply `cancelled`. The
client honors a `cancelled` reply only for the current generation. Cancellation is cooperative,
not preemptive, and has no timeout or retry.

### P-TERM · Exactly-once terminal dispatch

Each generation produces exactly one terminal outcome: `result`, `error`, or `cancelled`. The
client clears `active` before invoking the handler, so subsequent messages are τ. The hook's
`jobReducer` also accepts a terminal transition only from `running`, giving the same guarantee at
the state layer.

### P-MERGE · Shard merge algebra

Merging is weighted by shard trial counts. For non-empty shard lists it is commutative and
associative up to floating-point tolerance: permutations and regroupings agree, trial counts add
exactly, warnings compare as sets, and a single shard passes through unchanged. EV candidate
merges weight called outcomes by call counts, which are themselves `callProbability × trials`.
Seed and elapsed time are contextual metadata supplied by the caller, not folded from shards.

### P-SEED · Shard seed and trial planning

`shardTrials` partitions the total exactly: the per-shard counts sum to the requested total.
`deriveShardSeed(base, index)` is deterministic; index 0 preserves the base seed and distinct
indices produce distinct seeds. Exact-enumeration equity jobs use a single shard.

### P-BISIM · Weak bisimulation

Relate the implementation to an ideal specification that only receives live-name messages and
emits one terminal. Stale, duplicate, and late messages are τ on both sides; live progress updates
match; result, error, and cancel transitions match; accumulated shard results match. At
quiescence the two are observationally equivalent. The protocol model test witnesses this on
enumerated interleavings.

### P-PARITY · WASM/TS observational equivalence

For identical config and seed, the TypeScript oracle and the WASM session produce equal results
within `1e-12` for evaluators, RNG, features, equity, side pots, variant equity, EV, draw, and
outs. The `src/engine/wasm/*.parity.test.ts` files are the evidence; the registry maps each
adapter to its parity test.

### P-REIFY · Async outcomes become state actions

Worker callbacks are not state. The hook maps `onProgress` to `JOB_PROGRESS`, `onResult` to
`JOB_RESULT`, `onError` to `JOB_ERROR`, and `onCancelled` to `JOB_CANCELLED`. The panel renders
`jobReducer` state. This is the bridge that makes the reification theorem true.

## The reification theorem

Let `S` be analyzer or simulator state, `J` the job cell, and `view` the render projection. Let
`Events_t` be the accepted UI actions and worker responses in arrival order. Define
`admit(κ) ⇔ κ ∈ live(γ)` at arrival, and

```
Φ_t = fold_{S×J}((s₀, j₀),
        ui(a)  ↦ R_S(s, a),
        job(m) ↦ R_J(j, m)   if admit(κ(m)),
        _      ↦ τ)
Render_t = view(Φ_t)
```

**Theorem.** After quiescence, `Render_t` equals the sequential fold of the admitted events, and
any two interleavings with the same admitted event sequence render identically. Stale, duplicate,
and late events are invisible.

**Assumptions.**

1. `analyzerReducer`, `jobReducer`, and `simReducer` with a fixed `SimEnv` are pure.
2. `view` reads only `(S, J)` and deterministic selectors; render bodies do not read clocks or
   random sources.
3. Effects only schedule future events or post worker messages; they never mutate `(S, J)`
   synchronously.
4. Messages from one worker arrive in order; cross-worker order is irrelevant by `P-MERGE`.
5. StrictMode runs setup/cleanup pairs only; cleanup clears timers and disposes clients, so it
   admits no extra events.

**Proof sketch.** Induct on `Events_t`. A UI event is one `R_S` transition by `L-REDUCE`. An async
event is either admitted, in which case it is one `R_J` transition, or stale, in which case it is
τ by `P-GUARD`. React renders `view(Φ_t)`; an effect scheduled during render cannot change
`Φ_t` until it enqueues another event. `P-TERM` makes the terminal transition unique, and
`P-MERGE` makes shard completion order irrelevant. Quiescence closes the induction. ∎

**Corollary.** Every slider, button, selector, display, and output is a deterministic projection
of `Φ_t` or an event producer into `Φ_t`. The control manifest and its tests are the witness.

## Process-local and ephemeral state

`U-LOCAL` requires every cell that is not in a reducer to be declared in the manifest with an
owner, a reset rule, and a test. The accepted cells are:

- the `jobReducer` cell in each `useEquityWorker` instance (equity and EV), reset by the
  `scenarioNonce` effect and by `JOB_RESET`;
- draft inputs that commit through one action (action amount and source, range notation text,
  simulator setup draft, pending hero cards, draw selection, card-picker visibility);
- the range-grid selection (`RangeInspector.selectedClassId`), reset when the seat, action,
  grid mode, or editability changes;
- navigation/presentation state (`App.mode`, review context, simulator setup panel open), which
  is tested through the DOM integration test.

No other local state is permitted without a manifest entry.

## User-interface and meta clauses

### U-CONTROL · Every control is registered

Every rendered interactive family has exactly one manifest row, and every manifest row names a
component that contains the family id. The audit compares the two directions.

### U-OUTPUT · Every output is a projection

Every display/output region carries a stable `data-output-id`, renders only the projection named
in its manifest row, and has a test that derives its expected text from a fixture.

### U-DISPATCH · Every interaction has one declared transition

A control dispatches exactly one declared domain/job action or updates exactly one declared local
cell. Handlers may not write undeclared state.

### U-DISABLED · Disabled states follow legality

A control is disabled exactly when its declared precondition fails; a disabled control dispatches
nothing. Alternate fixtures exercise both sides of each precondition.

### U-LOCAL · Local cells are declared

Every non-reducer cell (draft input, open popover, navigation) is declared in the manifest with an
owner, reset rule, and a component test.

### U-COVERAGE · Coverage is a projection of range and board

The Coverage tab is a pure projection of the selected seat's current range, the board, and the
known dead cards. Every candidate card carries its exact shares in its accessible label and in a
table view; colour is a secondary encoding. Hold'em and Omaha cover the next board card; draw
covers each replacement card and never claims a public board. Sampled Omaha/draw results state
both the used and total active-combo counts.

### U-RESPONSE · Every slider changes what the user sees

Every slider declares one or more response targets: registered output or control ids that must
render a visible change when the slider moves. The audit checks that each target is registered,
that at least one target is an output/display, and that the slider's witness test queries every
declared target under a `U-RESPONSE` test. The slider's own transition remains exactly one
declared transition; a response is a projection of the moved state, not a second dispatch.

### T-DOC · Document and registry agree

The set of `### <ID> · <title>` headings in this document equals the set of clause ids in
`src/spec/clauses.ts`, in both directions.

### T-MANIFEST · Controls and source agree

Manifest ids, static `data-control-id`/`data-output-id` attributes, and `control: <id>` test tags
are bidirectionally complete; there are no orphan attributes or orphan test tags.

### T-DOCSTRING · Exports carry spec docstrings

Every scoped export has a JSDoc block with valid `@spec` ids, every live component carries
`@control` tags, and the pure reducers/selectors contain no ambient-effect calls.

### T-ACTIONS · Action constructors are covered

`ANALYZER_ACTION_TYPES`, `SIM_ACTION_TYPES`, and `JOB_ACTION_TYPES` equal the union of declared
manifest/internal-process dispatches plus constructors exercised by tests.

### T-ORPHAN · Only reachable components are audited

Every live component is reachable from `App.tsx`, and the declared legacy allowlist stays
unreachable. Unreachable files are neither documented nor tested as live controls.

## Specification registry and traceability

The registry lives in `src/spec/`:

| File                   | Contents                                                                 |
| ---------------------- | ------------------------------------------------------------------------ |
| `types.ts`             | Clause, control, test-locator, internal-process, and legacy-unused types |
| `clauses.ts`           | The 49 clauses, statements, invariants, and test locators                |
| `controls.ts`          | Control/output families, internal processes, and the legacy allowlist    |
| `traceability.test.ts` | Bidirectional audits (`T-DOC`, `T-MANIFEST`, `T-ACTIONS`, `T-ORPHAN`)    |
| `docstrings.test.ts`   | `@spec`/`@control` and purity scan (`T-DOCSTRING`)                       |

Each control family has a stable id, a `data-control-id` (or `data-output-id` for displays), a
state projection, the actions or local cells it dispatches, the clauses it satisfies, and a test
locator. Multiplicity is separate: the range grid is one family with 169 cells, the card picker is
one family with 52 cards, and a frequency editor is one family with 16 sliders.

The audit is deliberately source-based: it uses narrow regular expressions, not a TypeScript AST.
It fails with a list of missing or orphaned ids. Run it with `npx vitest run src/spec`.

## Testing the specification

The suite has two Vitest projects. The **node** project runs reducer, selector, machine, session,
controller, merge, protocol, reification, and audit tests without a DOM. The **dom** project runs
component tests with jsdom and Testing Library. Both use the existing WASM setup so engine
fixtures are real.

Law tests use deterministic seeded loops (40–100 iterations) in the style of the existing engine
tests. There are no snapshots. Component tests render a canonical fixture, assert the control's
projection, interact, and assert the exact action or local transition. Outputs are queried by
`data-output-id` and asserted against fixture-derived text.

## Applying the model

To add a state field: add it to the state type, add the action constructor, add a docstring with
`@spec`, add a law test, and register any control that reads it. To add a control: add a static
`data-control-id`, add a manifest row with projection/actions/clauses, add a `describe('control:
<id>')` test, and if it is an output add `data-output-id`. To add a clause: add a `###` heading
here, add the registry entry, cite it from a docstring, and attach a test. The audit enforces all
four directions.

## References

- A. Church, _The Calculi of Lambda-Conversion_, 1941.
- R. Milner, J. Parrow, D. Walker, "A Calculus of Mobile Processes", 1992.
- D. Sangiorgi, D. Walker, _The π-calculus: A Theory of Mobile Processes_, 2001.
- K. Honda, V. Vasconcelos, M. Kubo, "Language Primitives and Type Discipline for Structured
  Communication", 1998.
- B. Pierce, _Types and Programming Languages_, 2002.
