# Hand simulator

The simulator plays complete hands against engine-driven opponents, then loads any completed
hand into the range checker. It is a client-side practice tool: there is no LLM, server, or
network call. Opponents use the same starting ranges, profile frequencies, conditioning, and
equity/EV kernels as the analyzer.

Open it with the **Simulator** header switch or `?mode=sim`. The Analyzer mode keeps its state
when you switch back and forth.

For the poker concepts, see the book's
[Profiles and trust](https://patrickmockridge.github.io/poker-range-analyzer/book/part-3-engine/profiles-and-trust.html)
and [Difficult hands](https://patrickmockridge.github.io/poker-range-analyzer/book/part-4-strategy/difficult-hands.html)
chapters.

## Setup

- Formats: Texas Hold'em, Omaha Hi-Lo, and 5-card draw.
- Betting: no-limit, pot-limit, or fixed-limit; fixed-limit exposes small bet, big bet, and raise
  cap.
- 2–10 seats for Hold'em/Omaha; **2–5 seats for 5-card draw** in v1. The draw engine treats
  discards as permanently dead and does not reshuffle, so five seats guarantees replacements
  cannot exhaust the deck.
- Per-seat starting stack, style, and difficulty. Hero seat or **spectate** (all AI).
- Blinds, ante, button, and a deterministic session seed. `Randomize` chooses a new seed.
- Cash-game sessions carry stacks between hands. A busted seat automatically rebuys to its
  configured starting stack; the button rotates after each hand.

## Flow

`src/sim/deal.ts` deals from a seeded Fisher–Yates deck: hole cards clockwise from the button,
then the full board for board games (`3/1/1`). Draw replacements come from the remaining deck
cursor. All cards in play are unique by construction.

`src/sim/machine.ts` is the deterministic state machine. It derives a `HandState`, calls the
existing `replayHand`/`getLegalActions` rules, appends actions with sequential ids, advances
streets, runs the draw round, and settles the pot with `settleLayerInteger` (side pots, hi/lo,
quartering, odd chips).

- Internal replay reveals every hand so card and draw collisions are validated.
- Policy inputs are built with a **public view** that reveals only the acting seat. Opponent
  hole cards never enter the decision path.
- All-in seats still take their draw turn. A targeted replay change allows draw-only actions
  for all-in seats; betting streets keep rejecting them.
- If every live seat is all-in, the board is run out and settled directly. The review action
  line ends at the all-in while the board shows the full runout.

`src/hooks/useSimController.ts` schedules NPC actions. Hero auto-play uses the hero seat's
difficulty/style; otherwise the controller pauses on `awaiting-hero`. Timers are cleaned up on
state changes, so React StrictMode does not double-act.

## Difficulty and style

Styles are the six built-in profiles: balanced, tight, loose-aggressive, passive, calling
station, and bluffy. Difficulty changes how much information an NPC uses:

| Level        | Opponent information                       | Equity trials | Candidate EV | Noise | Size choices |
| ------------ | ------------------------------------------ | ------------: | -----------: | ----: | -----------: |
| Beginner     | own bucket only                            |             0 |           no |  0.35 |            2 |
| Intermediate | own bucket + pot odds                      |             0 |           no |  0.15 |            3 |
| Advanced     | conditioned range beliefs + sampled equity |       300–600 |           no |  0.05 |            4 |
| Pro          | full beliefs + equity + candidate EV       |      800–1200 |          yes |  0.02 |            5 |

The precision selector scales the sampling budget (fast 0.5×, standard 1×, precise 2×).

Each decision:

1. Reads the acting seat's own hand strength from the shared feature caches
   (`BoardFeatureCache`, `OmahaFeatureCache`, `DrawFeatureCache`).
2. For advanced/pro, conditions opponents' ranges from the public action line with the same
   `conditionHand` / `conditionVariantHand` / `conditionDrawHand` functions as the analyzer.
3. Builds legal candidates in big-blind or pot fractions (never synthesizing fixed-limit or
   illegal short all-in sizes).
4. Beginner/intermediate sample the profile frequencies, with intermediate applying required
   equity. Advanced/pro score candidates with equity, fold equity, pot math, and a profile
   prior; pro may use the candidate-EV engine. A small noise term keeps styles distinguishable.
5. In the draw round, uses the public draw-count model. Advanced/pro sample replacements for
   each count and choose the best expected five-card hand.

Determinism: the session seed determines the deal; each decision seed is mixed from the hand
seed, action count, and seat. Auto-play with the same seed and hero policy is reproducible.

## Review in the range checker

`src/sim/review.ts` converts a completed `SimHandSummary` into a validated
`ScenarioDefinition`:

- action line and sources (`model` for betting, `carry` for draws);
- starting ranges stored as one canonical `RangeValue` per seat, derived from the default
  computed `PriorState` for the hand's variant and position;
- hero's exact hole cards;
- board truncated to the final street for a fold, or all five cards for a showdown/all-in runout;
- focus on the last action, posterior range view.

Use **Review hidden** for practice. Opponent cards are omitted, so the range checker does the
inference from the action line. **Review revealed** adds `revealedHoleCards`, a display-only
field:

- the seat strip shows the cards;
- `toHandState` deliberately ignores them, so the posterior still comes from the action line;
- the exact NPC draw exchanges remain hidden; the display shows their final five cards.

The review banner can toggle hidden/revealed or return to the simulator. Review loads reuse
`LOAD_SCENARIO`, so the `scenarioNonce` bump resets analyzer workers.

## History

Completed hands are stored in `localStorage` under `poker.sim.history.v1` (cap 30, newest
first). The full hand summary includes hole cards and draw exchanges so review works offline.
**Incognito** skips saving new hands; **Clear** removes the list. In-progress hands and session
stacks are not persisted across reloads.

## Files

| File                            | Purpose                                              |
| ------------------------------- | ---------------------------------------------------- |
| `src/sim/types.ts`              | simulator state, actions, results, history types     |
| `src/sim/deal.ts`               | seeded deal, draw replacements, seat cap             |
| `src/sim/machine.ts`            | replay state machine, phase/actor, settlement        |
| `src/sim/settlement.ts`         | showdown scores and layer settlement helpers         |
| `src/sim/engine.ts`             | synchronous WASM/TS equity and EV wrappers           |
| `src/sim/policy/*`              | own strength, beliefs, sizing, draw choice, decision |
| `src/sim/session.ts`            | sessions, stacks, rebuys, history persistence        |
| `src/sim/reducer.ts`            | simulator reducer                                    |
| `src/sim/review.ts`             | simulated hand -> analyzer scenario                  |
| `src/hooks/useSimController.ts` | timer loop that drives NPC and auto-play actions     |
| `src/components/sim/*`          | setup, table, controls, result, history, review UI   |

## Limits

- Opponents are behavioral archetypes backed by the range model, not a GTO solver. Difficulty
  changes information and sampling, not a game-theoretic equilibrium.
- Decisions use the engine's one-street equity/EV model. Advanced/pro estimate fold equity;
  they do not solve future streets or re-raises.
- Five-card draw is capped at five seats in v1 (no reshuffle).
- All-in runouts settle from the pre-dealt board; the review action line has no post-all-in
  actions.
- NPC decisions run synchronously on the main thread with small trial budgets. A very slow
  device may see a short hitch on precise/pro settings.
- Cash-game rebuys are automatic; there is no tournament elimination or table breaking.
- The range checker's revealed cards are deliberately display-only. Pinning revealed cards as
  known hands would collapse the posterior; the toggle is for auditing, not for range study.
