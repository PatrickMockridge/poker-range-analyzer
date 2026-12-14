import type { Card } from '../cards';
import type { RangeWeights } from '../range';
import type { BettingStructure, FixedLimitConfig, VariantId, VariantRange } from '../variant/types';

export type HoldemStreet = 'preflop' | 'flop' | 'turn' | 'river';
export type DrawStreet = 'predraw' | 'draw' | 'postdraw';
export type Street = HoldemStreet | DrawStreet;
export type ActionKind = 'check' | 'bet' | 'call' | 'raise' | 'fold' | 'draw';
export type RangeSource = 'carry' | 'preset' | 'model' | 'manual';

/**
 * One canonical range value: Hold'em class weights or a variant range.
 *
 * @spec L-ONE, L-PRIOR
 */
export type RangeValue =
  | { variant: 'holdem'; weights: RangeWeights }
  | { variant: 'omaha-hilo' | 'five-card-draw'; range: VariantRange };

/** The manual action override: Hold'em per-combo belief or a variant range. */
export type ActionManualValue =
  | { kind: 'holdem'; combos: Float32Array }
  | { kind: 'omaha-hilo' | 'five-card-draw'; range: VariantRange };

/**
 * One canonical range source for an action.
 *
 * Design: kind replaces the old parallel source/presetId/manualRange/manualVariantRange fields.
 *
 * @spec L-ONE
 */
export type ActionRangeState =
  | { kind: 'carry' }
  | { kind: 'model' }
  | { kind: 'chart'; presetId: string }
  | { kind: 'manual'; value: ActionManualValue };

export type Position = 'BTN' | 'SB' | 'BB' | 'UTG' | 'UTG1' | 'UTG2' | 'MP' | 'MP1' | 'HJ' | 'CO';

export interface Seat {
  id: number;
  label: string;
  stack: number;
  /** Hold'em preflop range before any modelled action. */
  startingRange: RangeWeights;
  /** Variant starting range for Omaha/draw. */
  variantRange?: VariantRange;
  /** Policy profile id used when a source is 'model'. */
  profileId: string;
  /** Your known hole cards (or an exposed opponent hand); 2/4/5 by variant. */
  fixedHand?: readonly Card[];
}

export interface ActionRecord {
  id: number;
  street: Street;
  seatId: number;
  kind: ActionKind;
  /** Chips added for bet/call; for raise this is ignored in favour of raiseTo. */
  amount: number;
  /** Total street commitment after a raise. */
  raiseTo?: number;
  /** One canonical range source for this action. */
  range: ActionRangeState;
  /** Draw-exchange record (5-card draw). `discardCount` is public. */
  draw?: {
    discardCount: number;
    discards?: Card[];
    replacements?: Card[];
    /**
     * How known discards were replaced: exact cards entered by the user, or
     * replacements sampled by the draw model.
     */
    replacementSource?: 'exact' | 'sampled';
  };
}

export interface BoardState {
  flop: Card[];
  turn: Card | null;
  river: Card | null;
}

export interface HandState {
  /** Defaults to hold'em when omitted. */
  variant?: VariantId;
  /** Defaults to the variant's traditional structure when omitted. */
  betting?: BettingStructure;
  fixedLimit?: FixedLimitConfig;
  seats: Seat[];
  buttonSeatId: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  board: BoardState;
  actions: ActionRecord[];
}

export interface PotLayer {
  amount: number;
  eligibleSeatIds: number[];
}

export interface PotBreakdown {
  layers: PotLayer[];
  /** Uncalled excess returned to each seat, indexed by seat id. */
  returns: number[];
  /** Chips no live seat can win (only possible on an invalid hand). */
  dead: number;
  totalPot: number;
}

export type ReplayErrorCode =
  | 'INVALID_SETUP'
  | 'BAD_SEAT'
  | 'HAND_OVER'
  | 'OUT_OF_TURN'
  | 'WRONG_STREET'
  | 'ROUND_NOT_CLOSED'
  | 'BOARD_INCOMPLETE'
  | 'ILLEGAL_CHECK'
  | 'ILLEGAL_BET'
  | 'ILLEGAL_CALL'
  | 'ILLEGAL_RAISE'
  | 'ILLEGAL_DRAW'
  | 'DRAW_INCOMPLETE'
  | 'SEAT_INACTIVE';

export interface ReplayError {
  code: ReplayErrorCode;
  message: string;
  actionId?: number;
  seatId?: number;
}

export interface ReplaySeat {
  id: number;
  label: string;
  position: Position;
  stack: number;
  committedStreet: number;
  committedTotal: number;
  folded: boolean;
  allIn: boolean;
  actedSinceRaise: boolean;
}

/** Decision context captured immediately before an action is applied. */
export interface ActionContext {
  actionId: number;
  seatId: number;
  street: Street;
  potBefore: number;
  currentBetBefore: number;
  toCall: number;
  stackBefore: number;
  committedStreetBefore: number;
  facing: 'none' | 'bet' | 'allin';
}

export interface Replay {
  seats: ReplaySeat[];
  street: Street;
  /** All dealt board cards, regardless of the current betting street. */
  board: Card[];
  currentBet: number;
  minRaise: number;
  /** Seat id that must act, or null when the round is closed / hand is over. */
  toAct: number | null;
  roundClosed: boolean;
  handOver: boolean;
  winnerSeatId: number | null;
  /** Chips currently in the middle (including an as-yet-uncalled blind/bet). */
  grossPot: number;
  /** Settlement layers: uncalled excess appears in `returns`, not the pot. */
  pot: PotBreakdown;
  /** Total contributions per seat indexed by seat id. */
  contributions: number[];
  /** Context for each successfully applied action, in order. */
  actionContexts: ActionContext[];
  /** Fixed-limit only: bets/raises made on the current betting round. */
  betsThisStreet?: number;
  /** Validation errors encountered while replaying (also returned alongside). */
  errors: ReplayError[];
}

export interface ReplayResult {
  replay: Replay;
  errors: ReplayError[];
}

export type LegalAction =
  | { kind: 'check' }
  | { kind: 'call'; amount: number }
  | { kind: 'bet'; min: number; max: number }
  | { kind: 'raise'; minRaiseTo: number; maxRaiseTo: number }
  | { kind: 'fold' }
  | { kind: 'draw'; min: number; max: number };
