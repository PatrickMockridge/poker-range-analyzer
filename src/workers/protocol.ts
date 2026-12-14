import type { PolicyProfile } from '../engine/belief/policy';
import type { Card } from '../engine/cards';
import type { OutsVsFieldReport } from '../engine/draws';
import type { EquityConfig, EquityResult, PlayerSpec } from '../engine/equity';
import type {
  SidePotEquityConfig,
  SidePotEquityResult,
  SidePotLayerSpec,
  SidePotPlayerSpec,
} from '../engine/equity/sidePotEquity';
import type {
  CandidateEvConfig,
  CandidateEvReport,
  EvPlayerState,
  HeroCandidate,
} from '../engine/ev/candidateEv';
import type { VariantEquityConfig, VariantEquityResult } from '../engine/equity/variantEquity';
import type {
  VariantEvConfig,
  VariantEvReport,
  VariantHeroCandidate,
} from '../engine/ev/variantCandidateEv';
import type { CoverageJobConfig, CoverageResult } from '../engine/coverage/types';
import type { SparseBelief, VariantId } from '../engine/variant/types';

export interface SerializedPlayer {
  label: string;
  weights: Uint8Array;
  fixedHand?: [number, number];
}

export interface SerializedEquityConfig {
  players: SerializedPlayer[];
  board: number[];
  trials: number;
  seed: number;
  exactBudget?: number;
}

export interface SerializedOutsConfig {
  hero: [number, number];
  board: number[];
  villains: SerializedPlayer[];
  seed: number;
  threshold?: number;
  maxEvaluations?: number;
}

export interface SerializedSidePotPlayer {
  id: number;
  label: string;
  belief?: Float32Array;
  fixedHand?: [number, number];
}

export interface SerializedSidePotLayer {
  amount: number;
  eligiblePlayerIds: number[];
}

export interface SerializedSidePotConfig {
  players: SerializedSidePotPlayer[];
  board: number[];
  deadCards: number[];
  potLayers: SerializedSidePotLayer[];
  trials: number;
  seed: number;
}

export interface SerializedEvPlayer {
  id: number;
  label: string;
  profileId: string;
  belief?: Float32Array;
  fixedHand?: [number, number];
  stack: number;
  totalCommitted: number;
  committedStreet: number;
  allIn: boolean;
  folded: boolean;
}

export interface SerializedEvConfig {
  heroId: number;
  players: SerializedEvPlayer[];
  board: number[];
  deadCards: number[];
  currentPotLayers: SerializedSidePotLayer[];
  currentBet: number;
  profiles: PolicyProfile[];
  candidates: HeroCandidate[];
  trials: number;
  seed: number;
}

export interface SerializedVariantPlayer {
  id: number;
  label: string;
  profileId: string;
  belief?: SparseBelief;
  fixedHand?: number[];
  stack: number;
  totalCommitted: number;
  committedStreet: number;
  allIn: boolean;
  folded: boolean;
}

export interface SerializedVariantEquityConfig {
  variant: VariantId;
  players: SerializedVariantPlayer[];
  board: number[];
  deadCards: number[];
  potLayers: SerializedSidePotLayer[];
  trials: number;
  seed: number;
}

export interface SerializedVariantEvConfig {
  variant: VariantId;
  heroId: number;
  players: SerializedVariantPlayer[];
  board: number[];
  deadCards: number[];
  currentBet: number;
  profiles: PolicyProfile[];
  candidates: VariantHeroCandidate[];
  trials: number;
  seed: number;
}

export interface SerializedCoverageConfig {
  variant: VariantId;
  board: number[];
  dead: number[];
  selfCards: number[];
  /** Dense Hold'em belief. */
  belief?: number[];
  /** Sparse Omaha/draw belief. */
  sparse?: { comboIds: number[]; weights: number[]; holeSize: number };
  sampleLimit: number;
  trials: number;
  seed: number;
}

export type JobRequest =
  | { type: 'equity'; config: SerializedEquityConfig }
  | { type: 'outs'; config: SerializedOutsConfig }
  | { type: 'sidepot-equity'; config: SerializedSidePotConfig }
  | { type: 'ev'; config: SerializedEvConfig }
  | { type: 'variant-equity'; config: SerializedVariantEquityConfig }
  | { type: 'variant-ev'; config: SerializedVariantEvConfig }
  | { type: 'coverage'; config: SerializedCoverageConfig };

export type WorkerRequest = (JobRequest & { jobId: number }) | { type: 'cancel'; jobId: number };

export type JobPhase = 'sampling' | 'exact' | 'showdown' | 'ev' | 'draw' | 'low' | 'finalizing';

export interface WorkerProgress {
  type: 'progress';
  jobId: number;
  phase: JobPhase;
  trialsDone: number;
  trialsTotal?: number;
  elapsedMs: number;
  equities?: number[];
}

export interface WorkerResult {
  type: 'result';
  jobId: number;
  result:
    | EquityResult
    | OutsVsFieldReport
    | SidePotEquityResult
    | CandidateEvReport
    | VariantEquityResult
    | VariantEvReport
    | CoverageResult;
}

export interface WorkerCancelled {
  type: 'cancelled';
  jobId: number;
}

export interface WorkerError {
  type: 'error';
  jobId: number;
  code: string;
  message: string;
  playerIndex?: number;
}

export type WorkerResponse = WorkerProgress | WorkerResult | WorkerCancelled | WorkerError;

/**
 * Convert serialized wire players into engine player specifications.
 *
 * Design: the wire format is the only place card numbers become typed `Card` tuples, keeping
 * worker messages structurally cloneable and typed at the boundary.
 *
 * @spec P-SYNTAX
 */
export function deserializePlayers(players: SerializedPlayer[]): PlayerSpec[] {
  return players.map((player) => ({
    label: player.label,
    weights: player.weights,
    fixedHand: player.fixedHand as readonly [Card, Card] | undefined,
  }));
}

/**
 * Convert the serialized coverage request into the engine config.
 *
 * @spec U-COVERAGE, P-SYNTAX
 */
export function toCoverageConfig(config: SerializedCoverageConfig): CoverageJobConfig {
  return {
    variant: config.variant,
    board: config.board as Card[],
    dead: config.dead as Card[],
    selfCards: config.selfCards as Card[],
    dense: config.belief ? Float32Array.from(config.belief) : undefined,
    sparse: config.sparse
      ? {
          holeSize: config.sparse.holeSize,
          comboIds: Uint32Array.from(config.sparse.comboIds),
          weights: Float32Array.from(config.sparse.weights),
        }
      : undefined,
    sampleLimit: config.sampleLimit,
  };
}

/**
 * Convert a serialized equity request into the engine's equity config.
 *
 * Design: a field-for-field mapping at the worker boundary, so serialization stays a syntax
 * concern and every worker message remains cloneable.
 *
 * @spec P-SYNTAX
 */
export function toEquityConfig(config: SerializedEquityConfig): EquityConfig {
  return {
    players: deserializePlayers(config.players),
    board: config.board,
    trials: config.trials,
    seed: config.seed,
    exactBudget: config.exactBudget,
  };
}

/**
 * Convert a serialized EV request into the engine's candidate-EV config.
 *
 * Design: a field-for-field mapping at the worker boundary, so serialization stays a syntax
 * concern and profiles are rebuilt into the map the engine expects.
 *
 * @spec P-SYNTAX
 */
export function toEvConfig(config: SerializedEvConfig): CandidateEvConfig {
  return {
    heroId: config.heroId,
    players: config.players.map((player): EvPlayerState => ({
      id: player.id,
      label: player.label,
      profileId: player.profileId,
      belief: player.belief,
      fixedHand: player.fixedHand as readonly [Card, Card] | undefined,
      stack: player.stack,
      totalCommitted: player.totalCommitted,
      committedStreet: player.committedStreet,
      allIn: player.allIn,
      folded: player.folded,
    })),
    board: config.board,
    deadCards: config.deadCards,
    currentPotLayers: config.currentPotLayers.map((layer) => ({
      amount: layer.amount,
      eligiblePlayerIds: layer.eligiblePlayerIds,
    })),
    currentBet: config.currentBet,
    profiles: new Map(config.profiles.map((profile) => [profile.id, profile])),
    candidates: config.candidates,
    trials: config.trials,
    seed: config.seed,
  };
}

/**
 * Convert a serialized side-pot request into the engine's side-pot equity config.
 *
 * Design: a field-for-field mapping at the worker boundary, so serialization stays a syntax
 * concern and pot layers keep their original shape.
 *
 * @spec P-SYNTAX
 */
export function toSidePotEquityConfig(config: SerializedSidePotConfig): SidePotEquityConfig {
  return {
    players: config.players.map((player): SidePotPlayerSpec => ({
      id: player.id,
      label: player.label,
      belief: player.belief,
      fixedHand: player.fixedHand as readonly [Card, Card] | undefined,
    })),
    board: config.board,
    deadCards: config.deadCards,
    potLayers: config.potLayers.map((layer): SidePotLayerSpec => ({
      amount: layer.amount,
      eligiblePlayerIds: layer.eligiblePlayerIds,
    })),
    trials: config.trials,
    seed: config.seed,
  };
}

/**
 * Convert a serialized variant-equity request into the engine's variant equity config.
 *
 * Design: a field-for-field mapping at the worker boundary, so serialization stays a syntax
 * concern while sparse beliefs pass through untouched.
 *
 * @spec P-SYNTAX
 */
export function toVariantEquityConfig(config: SerializedVariantEquityConfig): VariantEquityConfig {
  return {
    variant: config.variant,
    players: config.players.map((player) => ({
      id: player.id,
      label: player.label,
      belief: player.belief,
      fixedHand: player.fixedHand,
      folded: player.folded,
    })),
    board: config.board,
    deadCards: config.deadCards,
    potLayers: config.potLayers,
    trials: config.trials,
    seed: config.seed,
  };
}

/**
 * Convert a serialized variant-EV request into the engine's variant EV config.
 *
 * Design: a field-for-field mapping at the worker boundary, so serialization stays a syntax
 * concern and profiles are rebuilt into the map the engine expects.
 *
 * @spec P-SYNTAX
 */
export function toVariantEvConfig(config: SerializedVariantEvConfig): VariantEvConfig {
  return {
    variant: config.variant,
    heroId: config.heroId,
    players: config.players.map((player) => ({
      id: player.id,
      label: player.label,
      profileId: player.profileId,
      belief: player.belief,
      fixedHand: player.fixedHand,
      stack: player.stack,
      totalCommitted: player.totalCommitted,
      committedStreet: player.committedStreet,
      allIn: player.allIn,
      folded: player.folded,
    })),
    board: config.board,
    deadCards: config.deadCards,
    currentBet: config.currentBet,
    profiles: new Map(config.profiles.map((profile) => [profile.id, profile])),
    candidates: config.candidates,
    trials: config.trials,
    seed: config.seed,
  };
}
