import type { Card } from '../engine/cards';
import type { BoardState, ActionRecord, Position } from '../engine/hand/types';
import type { PotLayer } from '../engine/hand/types';
import type { LayerSettlement } from '../engine/hand/settlement';
import type { RangeWeights } from '../engine/range';
import type {
  BettingStructure,
  FixedLimitConfig,
  VariantId,
  VariantRange,
} from '../engine/variant/types';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'pro';
export type SimStyle = 'balanced' | 'tight' | 'lag' | 'passive' | 'station' | 'bluffy';
export type SimPrecision = 'fast' | 'standard' | 'precise';

export const DIFFICULTIES: readonly Difficulty[] = ['beginner', 'intermediate', 'advanced', 'pro'];

export const SIM_STYLES: readonly SimStyle[] = [
  'balanced',
  'tight',
  'lag',
  'passive',
  'station',
  'bluffy',
];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
  pro: 'Pro',
};

export interface SimSeatConfig {
  label: string;
  startingStack: number;
  difficulty: Difficulty;
  style: SimStyle;
}

export interface SimTableConfig {
  variant: VariantId;
  betting: BettingStructure;
  fixedLimit: FixedLimitConfig;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  seed: number;
  trust: number;
  precision: SimPrecision;
  speedMs: number;
  autoPlayHero: boolean;
  heroSeatId: number | null;
  initialButtonSeatId: number;
  seats: SimSeatConfig[];
}

export interface SimSeatRuntime extends SimSeatConfig {
  id: number;
  stack: number;
}

export interface SimHandSeat extends SimSeatConfig {
  id: number;
  stack: number;
  position: Position;
  startingRange: RangeWeights;
  variantRange: VariantRange | null;
  rangeNotation: string;
}

export interface SimDeal {
  holeCards: Card[][];
  board: BoardState;
  deck: Card[];
  cursor: number;
}

export interface SimDrawExchange {
  actionId: number;
  seatId: number;
  discardCount: number;
  discards: Card[];
  replacements: Card[];
}

export type SimChoice =
  | { kind: 'fold' }
  | { kind: 'check' }
  | { kind: 'call'; amount: number }
  | { kind: 'bet'; amount: number }
  | { kind: 'raise'; raiseTo: number }
  | { kind: 'draw'; discards: Card[] };

export interface SimShowdownEntry {
  seatId: number;
  holeCards: Card[];
  high: number;
  low: number;
  highLabel: string;
  lowLabel: string | null;
}

export interface SimHandResult {
  reason: 'fold' | 'showdown';
  winners: number[];
  shares: number[];
  returns: number[];
  net: number[];
  finalStacks: number[];
  pot: number;
  grossPot: number;
  layers: PotLayer[];
  layerResults: LayerSettlement[];
  showdown?: SimShowdownEntry[];
}

export type SimPhase = 'acting' | 'awaiting-hero' | 'all-in-runout' | 'complete';

export interface SimHand {
  handNumber: number;
  handSeed: number;
  table: SimTableConfig;
  buttonSeatId: number;
  seats: SimHandSeat[];
  deal: SimDeal;
  currentHoleCards: Card[][];
  actions: ActionRecord[];
  draws: SimDrawExchange[];
  phase: SimPhase;
  revealedBoardCount: number;
  result: SimHandResult | null;
  error: string | null;
}

export type SimHandSummary = Omit<SimHand, 'result'> & {
  id: string;
  savedAt: number;
  result: SimHandResult;
};

export interface SimSession {
  sessionId: string;
  config: SimTableConfig;
  seats: SimSeatRuntime[];
  buttonSeatId: number;
  handNumber: number;
  hand: SimHand | null;
  history: SimHandSummary[];
  incognito: boolean;
  showHands: boolean;
  historyOpen: boolean;
  error: string | null;
}

export type SimAction =
  | { type: 'START_SESSION'; config: SimTableConfig }
  | { type: 'APPLY_ACTION'; choice: SimChoice }
  | { type: 'REVEAL_STREET' }
  | { type: 'SETTLE' }
  | { type: 'NEXT_HAND' }
  | { type: 'SET_AUTO_PLAY'; value: boolean }
  | { type: 'SET_SPEED'; speedMs: number }
  | { type: 'SET_PRECISION'; precision: SimPrecision }
  | { type: 'SET_SHOW_HANDS'; value: boolean }
  | { type: 'SET_HISTORY_OPEN'; value: boolean }
  | { type: 'SET_INCOGNITO'; value: boolean }
  | { type: 'CLEAR_HISTORY' }
  | { type: 'SET_ERROR'; message: string | null };
