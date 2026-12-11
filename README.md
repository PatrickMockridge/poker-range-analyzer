# Poker Range Analyzer

A client-side poker tool built around one idea: **a range is a belief, and every betting
action updates it.** Replay a hand action by action and see what each bet, check, call,
raise, or fold implies about every player's range — including value, medium hands,
semi-bluffs/draws, and air with blockers — then run side-pot-aware equity, fold equity,
and EV.

Supports 2–10 players, a full action line with stacks and blinds, and both a betting
profile model and manual range overrides.

## Run it

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
npm test
npm run typecheck
npm run build && npm run preview
```

The production build in `dist/` is static and uses a relative base, so it can be served
from any path.

## How the analyzer works

### 1. Hand replay

Set the players, stacks, blinds/ante, and button. Record folds, checks, bets, calls, and
raises with amounts; add flop/turn/river cards as they are dealt. The action list is
replayed from scratch on every edit to derive turn order, legal actions, round closure,
all-ins, pot layers, and returns.

Basic action legality is enforced (out of turn, check facing a bet, raise below the
minimum, call above the stack, acting after folding/all-in). Short all-in raises do not
reopen betting. Tournament raise-reopening exotica and side-pot rule edge cases are
simplified and documented below.

### 2. Ranges become action-conditioned beliefs

Each seat starts with a 10-handed positional range (or a custom painted/notational
range). Beliefs are stored per concrete combo (1326), so one class can split by suit,
draw, or blocker.

Every action has a **source**:

- **Carry** — no reweighting. This is the default for preflop actions, so an open range
  is not conditioned twice.
- **Model** — reweight the current belief by how likely each hand is to take that action
  under the selected betting profile.
- **Chart** — replace the range with a positional preset.
- **Pinned (manual)** — paint the range you believe that specific action implies.

The model update keeps absolute likelihood scale, so an action actually removes range
mass:

```
posteriorWeight(hand) = priorWeight(hand) × (1 − trust + trust × P(action | hand))
```

With `trust = 100%` the action applies fully; with `trust = 0%` the prior is untouched.
Every weight stays in 0–100. The effective combo count shrinks when an action is
unlikely for a hand, and the Composition tab shows the value / medium / draw / air mix
before and after.

### 3. Hand features and buckets

For the visible board, a cached feature table evaluates every possible two-card combo:

- made-hand category and board-specific strength percentile;
- flush and straight draws (OESD, gutshot, double gutshot), backdoor draws, overcards;
- blocker score: how much each combo blocks opponents' hands, including their value
  hands.

The four buckets are **value**, **medium**, **draw / semi-bluff**, and **air / bluff**.
They drive the model likelihoods and the composition display. Preflop buckets come from
a deterministic heuristic strength ordering; preflop model conditioning is off by
default because positional charts and manual ranges are the more useful preflop source.

### 4. Betting profiles

A profile sets, per bucket, how often the player bets when checked to and how often they
fold/call/raise facing a bet. Size mixes (tiny through all-in) shape the likelihood of a
specific bet size. Air with blockers and strong draws are more likely to be bet; that is
how semi-bluff and bluff portions appear in the posterior without example-specific rules.

Built-ins: Balanced, Tight, Loose-aggressive, Passive, Calling station, Bluffy. The
Profile tab edits the frequencies and the trust slider. **These are assumptions, not GTO
outputs**; every result is conditional on them.

### 5. Side-pot equity

When a player is all-in, contributions settle into layers: main pot, side pots, dead
money from folded players, and uncalled returns. Equity samples every live player from
their current posterior and splits each layer among the best eligible hands. Without an
all-in, the app shows ordinary range equity for the current pot (all live players
eligible).

Equities sum to 1; per-player win/tie frequencies, chips, 95% CI, and trials are shown.
The engine is Monte Carlo; the original heads-up exact enumeration remains in the legacy
equity engine but is not used by the analyzer's side-pot job.

### 6. Fold equity and EV

At your decision, the EV tab samples hands from every live range, samples each
opponent's fold/call response from their profile, rebuilds side pots for the response
subset, runs out the board, and averages your net chips. Candidates include fold, check,
call, and several bet/raise sizes plus all-in.

Reports include EV, 95% CI, fold equity, fold EV, called EV, required equity for calls,
and an all-fold/called breakdown. The model is one-street: **no future betting and no
re-raises**; these assumptions are shown with every result.

Required equity for a call is `call / (pot before call + call)`, where the pot before the
call includes the opponent's bet.

## UI walkthrough

1. **Hand setup** (Show) — players, stacks, blinds, button, starting ranges, profiles.
   Seat changes are locked once the action line has started.
2. **Your hole cards** — lock your cards so opponents' ranges exclude them; your hand is
   then used for the EV and you-specific analysis.
3. **Board** — add flop/turn/river cards as dealt. The action line validates the board.
4. **Action line** — click any action to inspect what it implied. Each row shows the
   source and a range-composition mini-bar.
5. **Next action** — only legal controls for the player to act; quick sizes; model,
   carry, or chart as the range source.
6. **Inspector tabs**
   - **Range** — prior/posterior grid, source switching, manual pinning, notation.
   - **Composition** — value/medium/draw/air bars with prior ghost bars, kept/dropped
     classes, warnings.
   - **Profile** — per-seat profile and editable frequencies, trust.
   - **Equity** — side-pot-aware range equity.
   - **EV** — candidate EV and fold equity.
   - **Pots** — contributions, settled layers, uncalled returns, dead chips.

Plain terms: a **range** is the set of hands a player can hold with a weight for each.
A **posterior** is the range after the recorded action under the selected profile.
A **profile** says how often that player takes each action with each hand type — it is an
assumption, not a solver.

## Project layout

```
src/engine/hand/       hand state, positions, replay validation, pot layers
src/engine/belief/     combo beliefs, board features, buckets, profiles,
                       conditioning and explainability
src/engine/equity/     side-pot equity
src/engine/ev/         pot projection, candidate EV and fold equity
src/engine/            cards, evaluator, ranges, notation, presets, sampling,
                       legacy equity, draws, pot odds, job runners
src/workers/           worker protocol, thin worker, client wrapper
src/state/             analyzer reducer/selectors
src/components/analyzer/ setup, timeline, board, action entry, inspector,
                       composition, profile, equity, EV, pots
src/components/        shared grid, cards, notation
```

The engine is pure TypeScript with no DOM dependencies. Equity and EV jobs run in Web
Workers with progress, cancellation, and a reproducible seed.

## Verification

- `npm test` — **219 tests** covering:
  - replay order/legality for 2–10 players, street closure, short all-in raises,
    chip conservation;
  - pot layers, folded dead money, uncalled returns;
  - class↔combo beliefs, dead-card filtering, board features, buckets, blockers;
  - policy normalization and directional profiles;
  - conditioning: a bet narrows toward value and away from air, a check retains more
    air, manual/preset overrides, carry, preflop no-double-conditioning, street filtering;
  - side-pot equity, AA vs KK, tied-board side pots, validation, determinism, CIs;
  - EV fixtures: call closed form, check side-pot share, all-fold pot win, 50% fold
    equity mix, multiway fold product, validation;
  - worker protocol conversion, job progress/cancel;
  - analyzer reducer and selector integration.
- Browser checks: the full flow (flop bet → posterior composition → equity → EV →
  side pots), manual pinning, turn/river progression, and a ten-player range equity run
  all complete with no console errors.
- `npm run build` emits the app and worker chunks for static deployment.

## Deployment

Published at **https://patrickmockridge.github.io/poker-range-analyzer/** from the
`gh-pages` branch.

```bash
npm run deploy
```

The script builds `dist/` and pushes it to `gh-pages` with `gh-pages`. `public/.nojekyll`
is copied into the build so GitHub serves the Vite assets untouched.

## Limitations

- Profiles are assumptions, not GTO. The trust slider and manual pinning are the escape
  hatches.
- Each seat is conditioned on its own actions and public cards; beliefs are updated
  independently, not as a strategic equilibrium. Joint sampling handles card removal.
- EV is one-street with no future betting and fold/call responses only. Re-raises,
  implied odds, and multi-street planning are excluded.
- Opponent fold probability comes from the profile bucket; bet size changes the pot math
  but not the response frequency in this version.
- Raise-reopening and some all-in edge cases are simplified; no ICM, straddles, or BB
  ante.
- Preflop model conditioning is heuristic and off by default.
- Folded players' unseen cards are ignored for removal.
- Manual overrides are node-local; if earlier state changes, downstream overrides can
  become unreachable and are flagged rather than silently rewritten.
- Side-pot equity is Monte Carlo; trial counts and CIs are always shown.
