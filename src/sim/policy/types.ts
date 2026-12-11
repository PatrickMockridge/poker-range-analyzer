import type { BoardFeatureCache } from '../../engine/belief/features';
import type { DrawFeatureCache } from '../../engine/belief/drawFeatures';
import type { OmahaFeatureCache } from '../../engine/belief/omahaFeatures';
import type { PolicyProfile } from '../../engine/belief/policy';
import type { Card } from '../../engine/cards';
import type {
  ActionRecord,
  HandState,
  LegalAction,
  PotLayer,
  Position,
  Replay,
  Street,
} from '../../engine/hand/types';
import type { RangeWeights } from '../../engine/range';
import type { Rng } from '../../engine/rng';
import type { SparseBelief, VariantRange } from '../../engine/variant/types';
import type { SimChoice, SimPrecision, SimStyle, Difficulty } from '../types';

export interface SimEngineContext {
  features: BoardFeatureCache;
  omaha: OmahaFeatureCache;
  draw: DrawFeatureCache;
}

export interface SimPublicSeat {
  id: number;
  label: string;
  position: Position;
  stack: number;
  committedStreet: number;
  committedTotal: number;
  folded: boolean;
  allIn: boolean;
  profileId: string;
  startingRange: RangeWeights;
  variantRange: VariantRange | null;
}

export interface SimPublicView {
  variant: 'holdem' | 'omaha-hilo' | 'five-card-draw';
  street: Street;
  board: Card[];
  pot: number;
  potLayers: PotLayer[];
  currentBet: number;
  minRaise: number;
  buttonSeatId: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  seats: SimPublicSeat[];
  actions: ActionRecord[];
}

export type NpcAction = SimChoice;

export interface NpcInput {
  seatId: number;
  ownHole: readonly Card[];
  ownInitialHole: readonly Card[];
  difficulty: Difficulty;
  style: SimStyle;
  profile: PolicyProfile;
  legal: LegalAction[];
  view: SimPublicView;
  publicHand: HandState;
  publicReplay: Replay;
  rng: Rng;
  equitySeed: number;
  caches: SimEngineContext;
  trust: number;
  drawSamples: number;
  precision: SimPrecision;
}

export interface BeliefHoldem {
  kind: 'holdem';
  seatId: number;
  belief: Float32Array;
  shares: number[];
}

export interface BeliefSparse {
  kind: 'sparse';
  seatId: number;
  belief: SparseBelief;
  shares: number[];
}

export type OpponentBelief = BeliefHoldem | BeliefSparse;

export type BeliefSet =
  | { variant: 'holdem'; opponents: BeliefHoldem[] }
  | { variant: 'omaha-hilo' | 'five-card-draw'; opponents: BeliefSparse[] };
