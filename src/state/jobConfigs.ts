import type { ConditioningResult } from '../engine/belief/conditioning';
import type { PolicyProfile } from '../engine/belief/policy';
import type { Card } from '../engine/cards';
import type { HeroCandidate } from '../engine/ev/candidateEv';
import type { VariantHeroCandidate } from '../engine/ev/variantCandidateEv';
import { bettingRulesOf, betUnitForStreet } from '../engine/hand/betting';
import { nextStreet } from '../engine/hand/positions';
import { firstToActOnNewStreet, getLegalActions } from '../engine/hand/replay';
import type { LegalAction, Replay, Street } from '../engine/hand/types';
import { variantSpec } from '../engine/variant/registry';
import type { SparseBelief, VariantId } from '../engine/variant/types';
import type {
  SerializedEvConfig,
  SerializedSidePotConfig,
  SerializedVariantEquityConfig,
  SerializedVariantEvConfig,
} from '../workers/protocol';
import type { AnalyzerState, Precision } from './analyzerReducer';
import { toHandState } from './analyzerReducer';

const FRACTIONS = [1 / 3, 1 / 2, 3 / 4, 1];

/**
 * Known cards held by folded seats are dead for every later board card, runout, and draw
 * replacement. The variant builders previously omitted them; this keeps the Hold'em and variant
 * paths on the same rule.
 *
 * @spec P-REIFY
 */
export function foldedFixedDeadCards(state: AnalyzerState, replay: Replay): number[] {
  const dead = new Set<number>();
  state.seats.forEach((seat, index) => {
    if (!seat.fixedHand || !replay.seats[index]?.folded) return;
    for (const card of seat.fixedHand) dead.add(card);
  });
  return [...dead];
}

export interface Decision {
  heroId: number;
  street: Street;
  currentBet: number;
  committedStreet: number[];
  legal: LegalAction[];
}

export interface JobBuildOptions {
  trials: number;
  seed: number;
}

/**
 * Flatten the board into the card list the worker protocol expects.
 *
 * Design: pure and deterministic — it reifies state into serialized input and reads no ambient
 * data.
 *
 * @spec P-REIFY, P-SEED
 */
export function boardCards(state: AnalyzerState): Card[] {
  return [
    ...state.board.flop,
    ...(state.board.turn !== null ? [state.board.turn] : []),
    ...(state.board.river !== null ? [state.board.river] : []),
  ];
}

/**
 * Choose the Monte Carlo trial count for a Hold'em equity job.
 *
 * Design: precision maps to a fixed count, so the serialized job input is reproducible for a
 * given request.
 *
 * @spec P-REIFY, P-SEED
 */
export function trialsForHoldemEquity(precision: Precision): number {
  if (precision === 'fast') return 5000;
  if (precision === 'precise') return 100_000;
  return 20_000;
}

/**
 * Choose the Monte Carlo trial count for a Hold'em EV job.
 *
 * Design: the table size only narrows the fixed count, so the serialized job input is
 * reproducible and its cost is bounded per precision.
 *
 * @spec P-REIFY, P-SEED
 */
export function trialsForHoldemEv(precision: Precision, livePlayers: number): number {
  if (precision === 'fast') return 3000;
  if (precision === 'precise') return 50_000;
  return livePlayers <= 4 ? 10_000 : 6000;
}

/**
 * Choose the Monte Carlo trial count for a variant equity job.
 *
 * Design: variant and precision select fixed counts, so the serialized job input is reproducible
 * while the costlier Omaha Hi-Lo sampler stays bounded.
 *
 * @spec P-REIFY, P-SEED
 */
export function trialsForVariantEquity(variant: VariantId, precision: Precision): number {
  if (variant === 'omaha-hilo') {
    if (precision === 'fast') return 2000;
    if (precision === 'precise') return 25_000;
    return 8000;
  }
  if (precision === 'fast') return 5000;
  if (precision === 'precise') return 50_000;
  return 20_000;
}

/**
 * Choose the Monte Carlo trial count for a variant EV job.
 *
 * Design: variant and precision select fixed counts, so the serialized job input is reproducible
 * while the costlier Omaha Hi-Lo sampler stays bounded.
 *
 * @spec P-REIFY, P-SEED
 */
export function trialsForVariantEv(variant: VariantId, precision: Precision): number {
  if (variant === 'omaha-hilo') {
    if (precision === 'fast') return 1000;
    if (precision === 'precise') return 12_000;
    return 4000;
  }
  if (precision === 'fast') return 2000;
  if (precision === 'precise') return 20_000;
  return 8000;
}

function boardHasStreet(state: AnalyzerState, street: Street): boolean {
  if (street === 'flop') return state.board.flop.length === 3;
  if (street === 'turn') return state.board.turn !== null;
  if (street === 'river') return state.board.river !== null;
  return true;
}

/**
 * Decide which player's EV can be evaluated and what is legal.
 *
 * Design: pure over state and replay; it returns a user-facing hint instead of throwing, so the
 * EV panel can explain why there is no job to build. Hold'em now follows the same next-actor
 * rule as the variants instead of being hard-wired to seat 0.
 *
 * @spec P-REIFY, P-SEED
 */
export function buildDecision(
  state: AnalyzerState,
  replay: Replay,
): { decision: Decision | null; hint: string } {
  if (replay.errors.length > 0) {
    return { decision: null, hint: 'Fix the action line before running EV.' };
  }
  if (replay.handOver) return { decision: null, hint: 'The hand is over.' };
  const hand = toHandState(state);
  const rules = bettingRulesOf(hand);
  const spec = variantSpec(state.variant);

  if (!replay.roundClosed) {
    const heroId = replay.toAct;
    if (heroId === null) {
      return { decision: null, hint: 'The round has no live player to act.' };
    }
    return {
      decision: {
        heroId,
        street: replay.street,
        currentBet: replay.currentBet,
        committedStreet: replay.seats.map((seat) => seat.committedStreet),
        legal: getLegalActions(hand, replay, heroId),
      },
      hint: '',
    };
  }

  if (replay.street === 'river') {
    return { decision: null, hint: 'Betting is complete on the river.' };
  }
  const next = nextStreet(replay.street);
  if (!boardHasStreet(state, next)) {
    return { decision: null, hint: `Deal the ${next} before running EV.` };
  }
  const heroId = firstToActOnNewStreet(replay, state.buttonSeatId);
  if (heroId === null) {
    return { decision: null, hint: `The ${next} action has no live player.` };
  }
  const seat = replay.seats[heroId]!;
  let legal: LegalAction[] = [];
  if (seat.stack > 0) {
    if (rules.structure === 'fixed-limit') {
      const amount = Math.min(betUnitForStreet(spec, next, rules), seat.stack);
      legal =
        amount > 0
          ? [{ kind: 'check' }, { kind: 'bet', min: amount, max: amount }]
          : [{ kind: 'check' }];
    } else {
      const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
      const max = rules.structure === 'pot-limit' ? Math.min(seat.stack, pot) : seat.stack;
      legal =
        max > 0
          ? [{ kind: 'check' }, { kind: 'bet', min: Math.min(state.bigBlind, max), max }]
          : [{ kind: 'check' }];
    }
  }
  return {
    decision: {
      heroId,
      street: next,
      currentBet: 0,
      committedStreet: replay.seats.map(() => 0),
      legal,
    },
    hint: '',
  };
}

/**
 * Enumerate the Hold'em bet-size candidates for the current decision.
 *
 * Design: deterministic pot fractions produce a stable, de-duplicated candidate list that is
 * embedded in the serialized EV input.
 *
 * @spec P-REIFY, P-SEED
 */
export function buildHoldemCandidates(replay: Replay, decision: Decision): HeroCandidate[] {
  const hero = replay.seats[decision.heroId]!;
  const committed = decision.committedStreet[decision.heroId] ?? 0;
  const maxRaiseTo = committed + hero.stack;
  const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
  const legal = decision.legal;
  const candidates: HeroCandidate[] = [];
  const has = (kind: LegalAction['kind']): boolean => legal.some((entry) => entry.kind === kind);

  if (has('fold')) candidates.push({ kind: 'fold', label: 'Fold' });
  if (has('check')) candidates.push({ kind: 'check', label: 'Check' });
  const call = legal.find((entry) => entry.kind === 'call');
  if (call && call.kind === 'call') {
    candidates.push({ kind: 'call', label: `Call ${call.amount}` });
  }

  const seen = new Set<string>();
  const addAggressive = (kind: 'bet' | 'raise', amount: number): void => {
    if (amount <= 0 || amount > maxRaiseTo) return;
    if (kind === 'raise' && amount <= decision.currentBet) return;
    const key = `${kind}:${amount}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({
      kind,
      amount,
      label: `${kind === 'bet' ? 'Bet' : 'Raise to'} ${amount}`,
    });
  };

  const bet = legal.find((entry) => entry.kind === 'bet');
  if (bet && bet.kind === 'bet') {
    for (const fraction of FRACTIONS) {
      addAggressive('bet', Math.min(bet.max, Math.max(bet.min, Math.round(pot * fraction))));
    }
    addAggressive('bet', bet.max);
  }
  const raise = legal.find((entry) => entry.kind === 'raise');
  if (raise && raise.kind === 'raise') {
    for (const fraction of FRACTIONS) {
      addAggressive(
        'raise',
        Math.min(
          raise.maxRaiseTo,
          Math.max(raise.minRaiseTo, decision.currentBet + Math.round(pot * fraction)),
        ),
      );
    }
    addAggressive('raise', raise.maxRaiseTo);
  }
  return candidates;
}

function grossPot(replay: Replay): number {
  return replay.contributions.reduce((sum, chips) => sum + chips, 0);
}

function currentLayers(replay: Replay) {
  const live = replay.seats.filter((seat) => !seat.folded);
  const anyAllIn = live.some((seat) => seat.allIn);
  return anyAllIn
    ? replay.pot.layers.map((layer) => ({
        amount: layer.amount,
        eligiblePlayerIds: layer.eligibleSeatIds,
      }))
    : [
        {
          amount: grossPot(replay),
          eligiblePlayerIds: live.map((seat) => seat.id),
        },
      ];
}

/**
 * Build the serialized side-pot equity input.
 *
 * Design: fixed hands and conditioning beliefs are reified into the worker protocol, with caller
 * trials and the fixed seed passed through unchanged so the job is reproducible.
 *
 * @spec P-REIFY, P-SEED
 */
export function buildHoldemEquityConfig(
  state: AnalyzerState,
  replay: Replay,
  conditioning: ConditioningResult,
  options: JobBuildOptions,
): SerializedSidePotConfig {
  const board = boardCards(state);
  const liveSeats = replay.seats.filter((seat) => !seat.folded);
  const dead = foldedFixedDeadCards(state, replay);
  const players = liveSeats.map((seat) => {
    const source = state.seats[seat.id];
    const timeline = conditioning.seats[seat.id];
    if (source.fixedHand) {
      return {
        id: seat.id,
        label: seat.label,
        fixedHand: [source.fixedHand[0], source.fixedHand[1]] as [number, number],
      };
    }
    return {
      id: seat.id,
      label: seat.label,
      belief: timeline?.current ?? new Float32Array(1326),
    };
  });
  return {
    players,
    board,
    deadCards: dead,
    potLayers: currentLayers(replay),
    trials: options.trials,
    seed: options.seed,
  };
}

/**
 * Build the serialized Hold'em EV input.
 *
 * Design: seats, beliefs, and candidates are reified into the worker protocol with the caller's
 * trials and fixed seed, so identical requests produce identical jobs.
 *
 * @spec P-REIFY, P-SEED
 */
export function buildHoldemEvConfig(
  state: AnalyzerState,
  replay: Replay,
  conditioning: ConditioningResult,
  decision: Decision,
  options: JobBuildOptions,
): SerializedEvConfig {
  const players = state.seats.map((seat, index) => {
    const replaySeat = replay.seats[index];
    const timeline = conditioning.seats[index];
    const fixedHand = seat.fixedHand
      ? ([seat.fixedHand[0], seat.fixedHand[1]] as [number, number])
      : undefined;
    return {
      id: index,
      label: seat.label,
      profileId: seat.profileId,
      belief:
        replaySeat.folded || fixedHand ? undefined : (timeline?.current ?? new Float32Array(1326)),
      fixedHand,
      stack: replaySeat.stack,
      totalCommitted: replay.contributions[index],
      committedStreet: decision.committedStreet[index] ?? replaySeat.committedStreet,
      allIn: replaySeat.allIn,
      folded: replaySeat.folded,
    };
  });
  return {
    heroId: decision.heroId,
    players,
    board: boardCards(state),
    deadCards: [],
    currentPotLayers: currentLayers(replay),
    currentBet: decision.currentBet,
    profiles: Object.values(state.profiles),
    candidates: buildHoldemCandidates(replay, decision),
    trials: options.trials,
    seed: options.seed,
  };
}

function quickSizes(min: number, max: number, pot: number): number[] {
  const values = new Set<number>([min, max]);
  for (const fraction of FRACTIONS) {
    values.add(Math.max(min, Math.min(max, Math.round(pot * fraction))));
  }
  return [...values].sort((a, b) => a - b);
}

/**
 * Enumerate legal variant candidates with fixed pot-fraction sizes.
 *
 * Design: pure and deterministic; duplicate kind/amount pairs are collapsed so the serialized EV
 * input is stable.
 *
 * @spec P-REIFY, P-SEED
 */
export function buildVariantCandidates(
  state: AnalyzerState,
  replay: Replay,
  heroId: number,
  legal: readonly LegalAction[] = getLegalActions(toHandState(state), replay, heroId),
): VariantHeroCandidate[] {
  const pot = grossPot(replay);
  const hero = replay.seats[heroId];
  const candidates: VariantHeroCandidate[] = [];
  const seen = new Set<string>();
  const push = (candidate: VariantHeroCandidate): void => {
    const key = `${candidate.kind}:${candidate.amount}:${candidate.raiseTo ?? ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push(candidate);
  };
  for (const entry of legal) {
    if (entry.kind === 'fold') push({ id: 'fold', label: 'Fold', kind: 'fold', amount: 0 });
    else if (entry.kind === 'check')
      push({ id: 'check', label: 'Check', kind: 'check', amount: 0 });
    else if (entry.kind === 'call') {
      push({ id: 'call', label: `Call ${entry.amount}`, kind: 'call', amount: entry.amount });
    } else if (entry.kind === 'bet') {
      for (const size of quickSizes(entry.min, entry.max, pot)) {
        push({
          id: `bet-${size}`,
          label:
            hero && size === entry.max && entry.max === hero.stack
              ? `All-in ${size}`
              : `Bet ${size}`,
          kind: 'bet',
          amount: size,
        });
      }
    } else if (entry.kind === 'raise') {
      for (const size of quickSizes(entry.minRaiseTo, entry.maxRaiseTo, pot)) {
        push({
          id: `raise-${size}`,
          label:
            hero &&
            size === entry.maxRaiseTo &&
            entry.maxRaiseTo === hero.committedStreet + hero.stack
              ? `All-in ${size}`
              : `Raise to ${size}`,
          kind: 'raise',
          amount: 0,
          raiseTo: size,
        });
      }
    }
  }
  return candidates;
}

/**
 * Build the serialized variant equity input.
 *
 * Design: live seats and sparse beliefs are reified into the worker protocol with the caller's
 * trials and fixed seed, so identical requests produce identical jobs.
 *
 * @spec P-REIFY, P-SEED
 */
export function buildVariantEquityConfig(
  state: AnalyzerState,
  replay: Replay,
  beliefs: SparseBelief[],
  options: JobBuildOptions,
): SerializedVariantEquityConfig {
  const live = replay.seats.filter((seat) => !seat.folded);
  return {
    variant: state.variant as SerializedVariantEquityConfig['variant'],
    players: live.map((seat) => ({
      id: seat.id,
      label: seat.label,
      profileId: state.seats[seat.id]?.profileId ?? 'balanced',
      belief: beliefs[seat.id],
      stack: seat.stack,
      totalCommitted: replay.contributions[seat.id] ?? 0,
      committedStreet: seat.committedStreet,
      allIn: seat.allIn,
      folded: false,
    })),
    board: state.variant === 'five-card-draw' ? [] : boardCards(state),
    deadCards: foldedFixedDeadCards(state, replay),
    potLayers: currentLayers(replay),
    trials: options.trials,
    seed: options.seed,
  };
}

/**
 * Build the serialized variant EV input.
 *
 * Design: seats, beliefs, and candidates are reified into the worker protocol with the caller's
 * trials and fixed seed, so identical requests produce identical jobs.
 *
 * @spec P-REIFY, P-SEED
 */
export function buildVariantEvConfig(
  state: AnalyzerState,
  replay: Replay,
  beliefs: SparseBelief[],
  heroId: number,
  candidates: VariantHeroCandidate[],
  options: JobBuildOptions,
): SerializedVariantEvConfig {
  return {
    variant: state.variant as SerializedVariantEvConfig['variant'],
    heroId,
    players: state.seats.map((seat, index) => ({
      id: seat.id,
      label: seat.label,
      profileId: seat.profileId,
      belief: replay.seats[index]?.folded ? undefined : beliefs[index],
      stack: replay.seats[index]?.stack ?? 0,
      totalCommitted: replay.contributions[index] ?? 0,
      committedStreet: replay.seats[index]?.committedStreet ?? 0,
      allIn: replay.seats[index]?.allIn ?? false,
      folded: replay.seats[index]?.folded ?? false,
    })),
    board: state.variant === 'five-card-draw' ? [] : boardCards(state),
    deadCards: foldedFixedDeadCards(state, replay),
    currentBet: replay.currentBet,
    profiles: Object.values(state.profiles),
    candidates,
    trials: options.trials,
    seed: options.seed,
  };
}

/**
 * Convert serialized profiles for direct TypeScript-engine use in book checks.
 *
 * Design: a pure, deterministic index by profile id; the returned map is read-only to callers.
 *
 * @spec P-REIFY, P-SEED
 */
export function profileMap(profiles: readonly PolicyProfile[]): ReadonlyMap<string, PolicyProfile> {
  return new Map(profiles.map((profile) => [profile.id, profile]));
}
