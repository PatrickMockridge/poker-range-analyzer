import type { CandidateEvConfig, HeroCandidate } from '../../engine/ev/candidateEv';
import type { VariantEvConfig, VariantHeroCandidate } from '../../engine/ev/variantCandidateEv';
import type { SidePotEquityConfig, SidePotPlayerSpec } from '../../engine/equity/sidePotEquity';
import type {
  VariantEquityConfig,
  VariantEquityPlayerSpec,
} from '../../engine/equity/variantEquity';
import { profileById } from '../../engine/belief/policy';
import type { Card } from '../../engine/cards';
import type { PotLayer } from '../../engine/hand/types';
import { runEvSync, runSidePotSync, runVariantEquitySync, runVariantEvSync } from '../engine';
import type { SimChoice } from '../types';
import type { BeliefSet, NpcInput } from './types';

export interface EvEstimate {
  ev: number;
  foldEquity: number;
}

function liveSeats(input: NpcInput) {
  return input.view.seats.filter((seat) => !seat.folded);
}

function layersFor(input: NpcInput): PotLayer[] {
  if (input.view.potLayers.length > 0) return input.view.potLayers;
  return [
    {
      amount: input.view.pot,
      eligibleSeatIds: liveSeats(input).map((seat) => seat.id),
    },
  ];
}

function profilesFor(input: NpcInput) {
  return new Map(input.view.seats.map((seat) => [seat.profileId, profileById(seat.profileId)]));
}

/**
 * Produce a stable identity key for a candidate action.
 *
 * Design: sizes are part of the key while non-aggressive kinds are singletons, so estimates and
 * priors line up regardless of enumeration order; both engines share this key shape.
 *
 * @spec P-PARITY, S-DET
 */
export function candidateKey(choice: SimChoice): string {
  switch (choice.kind) {
    case 'bet':
      return `bet:${choice.amount}`;
    case 'raise':
      return `raise:${choice.raiseTo}`;
    case 'call':
      return 'call';
    case 'draw':
      return `draw:${choice.discards.length}`;
    default:
      return choice.kind;
  }
}

/**
 * Estimate hero equity against conditioned opponent beliefs, or null when unavailable.
 *
 * Design: converts one config for both Hold'em and variant engines, preferring WASM with the
 * TypeScript engine as fallback so results stay parity-equivalent; seed and trials pass through
 * unchanged for reproducibility.
 *
 * @spec P-PARITY, S-DET
 */
export function estimateEquity(
  input: NpcInput,
  beliefs: BeliefSet | null,
  trials: number,
): number | null {
  if (trials <= 0 || !beliefs) return null;
  if (input.view.variant === 'five-card-draw' && input.view.street === 'predraw') return null;
  const live = liveSeats(input);
  if (live.length < 2) return null;
  try {
    if (input.view.variant === 'holdem') {
      if (beliefs.variant !== 'holdem') return null;
      const byId = new Map(beliefs.opponents.map((opponent) => [opponent.seatId, opponent]));
      const players: SidePotPlayerSpec[] = [];
      for (const seat of live) {
        if (seat.id === input.seatId) {
          players.push({
            id: seat.id,
            label: seat.label,
            fixedHand: [input.ownHole[0], input.ownHole[1]] as [Card, Card],
          });
        } else {
          const opponent = byId.get(seat.id);
          if (!opponent) return null;
          players.push({ id: seat.id, label: seat.label, belief: opponent.belief });
        }
      }
      const config: SidePotEquityConfig = {
        players,
        board: input.view.board,
        deadCards: input.ownHole,
        potLayers: layersFor(input).map((layer) => ({
          amount: layer.amount,
          eligiblePlayerIds: layer.eligibleSeatIds,
        })),
        trials,
        seed: input.equitySeed,
      };
      const result = runSidePotSync(config);
      return result.players.find((player) => player.id === input.seatId)?.equity ?? null;
    }

    if (beliefs.variant === 'holdem') return null;
    const byId = new Map(beliefs.opponents.map((opponent) => [opponent.seatId, opponent]));
    const players: VariantEquityPlayerSpec[] = [];
    for (const seat of live) {
      if (seat.id === input.seatId) {
        players.push({ id: seat.id, label: seat.label, fixedHand: input.ownHole });
      } else {
        const opponent = byId.get(seat.id);
        if (!opponent) return null;
        players.push({ id: seat.id, label: seat.label, belief: opponent.belief });
      }
    }
    const config: VariantEquityConfig = {
      variant: input.view.variant,
      players,
      board: input.view.board,
      deadCards: input.ownHole,
      potLayers: layersFor(input).map((layer) => ({
        amount: layer.amount,
        eligiblePlayerIds: layer.eligibleSeatIds,
      })),
      trials,
      seed: input.equitySeed,
    };
    const result = runVariantEquitySync(config);
    return result.players.find((player) => player.id === input.seatId)?.equity ?? null;
  } catch {
    return null;
  }
}

function holdemCandidate(input: NpcInput, choice: SimChoice): HeroCandidate | null {
  const actor = input.view.seats[input.seatId];
  switch (choice.kind) {
    case 'fold':
      return { kind: 'fold' };
    case 'check':
      return { kind: 'check' };
    case 'call':
      return { kind: 'call' };
    case 'bet':
      return { kind: 'bet', amount: actor.committedStreet + choice.amount };
    case 'raise':
      return { kind: 'raise', amount: choice.raiseTo };
    case 'draw':
      return null;
  }
}

function variantCandidate(choice: SimChoice, index: number): VariantHeroCandidate | null {
  const id = String(index);
  switch (choice.kind) {
    case 'fold':
      return { id, label: 'Fold', kind: 'fold', amount: 0 };
    case 'check':
      return { id, label: 'Check', kind: 'check', amount: 0 };
    case 'call':
      return { id, label: 'Call', kind: 'call', amount: 0 };
    case 'bet':
      return { id, label: `Bet ${choice.amount}`, kind: 'bet', amount: choice.amount };
    case 'raise':
      return {
        id,
        label: `Raise to ${choice.raiseTo}`,
        kind: 'raise',
        amount: 0,
        raiseTo: choice.raiseTo,
      };
    case 'draw':
      return null;
  }
}

/**
 * Estimate per-candidate EV against conditioned opponent beliefs, or null when unavailable.
 *
 * Design: maps choices onto each engine's candidate spec and prefers WASM with a TypeScript
 * fallback, keeping both engines on the same seed and trial budget for parity.
 *
 * @spec P-PARITY, S-DET
 */
export function estimateCandidateEv(
  input: NpcInput,
  beliefs: BeliefSet | null,
  choices: readonly SimChoice[],
  trials: number,
): Map<string, EvEstimate> | null {
  if (trials <= 0 || !beliefs) return null;
  if (input.view.variant === 'five-card-draw' && input.view.street === 'predraw') return null;
  const live = liveSeats(input);
  if (live.length < 2) return null;
  try {
    if (input.view.variant === 'holdem') {
      if (beliefs.variant !== 'holdem') return null;
      const byId = new Map(beliefs.opponents.map((opponent) => [opponent.seatId, opponent]));
      const players = input.publicReplay.seats
        .filter((seat) => !seat.folded)
        .map((seat) => {
          const viewSeat = input.view.seats[seat.id];
          if (seat.id === input.seatId) {
            return {
              id: seat.id,
              label: viewSeat.label,
              profileId: viewSeat.profileId,
              fixedHand: [input.ownHole[0], input.ownHole[1]] as [Card, Card],
              stack: seat.stack,
              totalCommitted: seat.committedTotal,
              committedStreet: viewSeat.committedStreet,
              allIn: seat.allIn,
              folded: false,
            };
          }
          const opponent = byId.get(seat.id);
          if (!opponent) throw new Error('missing opponent belief');
          return {
            id: seat.id,
            label: viewSeat.label,
            profileId: viewSeat.profileId,
            belief: opponent.belief,
            stack: seat.stack,
            totalCommitted: seat.committedTotal,
            committedStreet: viewSeat.committedStreet,
            allIn: seat.allIn,
            folded: false,
          };
        });
      const candidates = choices
        .map((choice) => holdemCandidate(input, choice))
        .filter((candidate): candidate is HeroCandidate => candidate !== null);
      if (candidates.length !== choices.length) return null;
      const config: CandidateEvConfig = {
        heroId: input.seatId,
        players,
        board: input.view.board,
        deadCards: input.ownHole,
        currentPotLayers: layersFor(input).map((layer) => ({
          amount: layer.amount,
          eligiblePlayerIds: layer.eligibleSeatIds,
        })),
        currentBet: input.view.currentBet,
        profiles: profilesFor(input),
        candidates,
        trials,
        seed: input.equitySeed,
      };
      const report = runEvSync(config);
      const estimates = new Map<string, EvEstimate>();
      report.candidates.forEach((result, index) => {
        estimates.set(candidateKey(choices[index]), {
          ev: result.ev,
          foldEquity: result.foldEquity,
        });
      });
      return estimates;
    }

    if (beliefs.variant === 'holdem') return null;
    const byId = new Map(beliefs.opponents.map((opponent) => [opponent.seatId, opponent]));
    const players = input.publicReplay.seats
      .filter((seat) => !seat.folded)
      .map((seat) => {
        const viewSeat = input.view.seats[seat.id];
        if (seat.id === input.seatId) {
          return {
            id: seat.id,
            label: viewSeat.label,
            profileId: viewSeat.profileId,
            fixedHand: input.ownHole,
            stack: seat.stack,
            totalCommitted: seat.committedTotal,
            committedStreet: viewSeat.committedStreet,
            allIn: seat.allIn,
            folded: false,
          };
        }
        const opponent = byId.get(seat.id);
        if (!opponent) throw new Error('missing opponent belief');
        return {
          id: seat.id,
          label: viewSeat.label,
          profileId: viewSeat.profileId,
          belief: opponent.belief,
          stack: seat.stack,
          totalCommitted: seat.committedTotal,
          committedStreet: viewSeat.committedStreet,
          allIn: seat.allIn,
          folded: false,
        };
      });
    const candidates = choices
      .map((choice, index) => variantCandidate(choice, index))
      .filter((candidate): candidate is VariantHeroCandidate => candidate !== null);
    if (candidates.length !== choices.length) return null;
    const config: VariantEvConfig = {
      variant: input.view.variant,
      heroId: input.seatId,
      players,
      board: input.view.board,
      deadCards: input.ownHole,
      currentBet: input.view.currentBet,
      candidates,
      trials,
      seed: input.equitySeed,
      profiles: profilesFor(input),
    };
    const report = runVariantEvSync(config);
    const estimates = new Map<string, EvEstimate>();
    report.candidates.forEach((result, index) => {
      estimates.set(candidateKey(choices[index]), {
        ev: result.ev,
        foldEquity: result.foldEquity,
      });
    });
    return estimates;
  } catch {
    return null;
  }
}
