import type { Bucket } from '../engine/belief/buckets';
import { DEFAULT_PROFILES, normalizeProfile, type PolicyProfile } from '../engine/belief/policy';
import { COMBO_CLASS, COMBO_COUNT, type Card } from '../engine/cards';
import { assignPositions } from '../engine/hand/positions';
import type { Position } from '../engine/hand/types';
import { parseRange } from '../engine/notation';
import { presetRange } from '../engine/presets';
import { cloneRange, setClass } from '../engine/range';
import type { RangeWeights } from '../engine/range';
import type {
  ActionKind,
  ActionRecord,
  BoardState,
  HandState,
  RangeSource,
  Street,
} from '../engine/hand/types';
import { variantSpec } from '../engine/variant/registry';
import type {
  BettingStructure,
  FixedLimitConfig,
  VariantId,
  VariantRange,
} from '../engine/variant/types';
import { DEFAULT_NEW_SEAT_RANGE, holdemRangeFor, variantRangeFor } from './rangeDefaults';

export type AnalyzerTab = 'range' | 'composition' | 'policy' | 'equity' | 'ev' | 'pots';
export type GridMode = 'prior' | 'posterior';
export type Precision = 'fast' | 'standard' | 'precise';

export interface AnalyzerSeatState {
  id: number;
  label: string;
  stack: number;
  /** Hold'em 169-class starting range. */
  startingRange: RangeWeights;
  /** Omaha/draw class/combo starting range. */
  variantRange: VariantRange | null;
  profileId: string;
  fixedHand: Card[] | null;
  /** Display-only cards revealed in a simulated-hand review; never a belief pin. */
  revealedHand: Card[] | null;
}

export interface AnalyzerUiState {
  selectedSeatId: number;
  /** null = the seat's starting range; otherwise the selected action node. */
  selectedActionId: number | null;
  tab: AnalyzerTab;
  gridMode: GridMode;
  precision: Precision;
}

export interface AnalyzerState {
  variant: VariantId;
  betting: BettingStructure;
  fixedLimit: FixedLimitConfig;
  seats: AnalyzerSeatState[];
  buttonSeatId: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  board: BoardState;
  actions: ActionRecord[];
  profiles: Record<string, PolicyProfile>;
  trust: number;
  ui: AnalyzerUiState;
  nextActionId: number;
  brush: number;
  setupOpen: boolean;
  /** Book example id currently loaded, if any. */
  loadedExample: string | null;
  /** Increments whenever the whole hand is replaced; worker jobs reset on it. */
  scenarioNonce: number;
}

export type AnalyzerAction =
  | { type: 'SET_VARIANT'; variant: VariantId }
  | { type: 'SET_BETTING_STRUCTURE'; betting: BettingStructure }
  | { type: 'SET_FIXED_LIMIT'; fixedLimit: Partial<FixedLimitConfig> }
  | { type: 'ADD_SEAT' }
  | { type: 'REMOVE_SEAT'; seatId: number }
  | { type: 'SET_STACK'; seatId: number; stack: number }
  | { type: 'SET_HERO_HAND'; hand: Card[] | null }
  | { type: 'SET_SEAT_HAND'; seatId: number; hand: Card[] | null }
  | { type: 'SET_VARIANT_RANGE'; seatId: number; range: VariantRange }
  | {
      type: 'SET_VARIANT_CLASS_WEIGHT';
      seatId: number;
      classKey: string;
      weight: number;
    }
  | {
      type: 'SET_ACTION_MANUAL_VARIANT_RANGE';
      actionId: number;
      range: VariantRange | undefined;
    }
  | { type: 'SET_BLIND'; field: 'smallBlind' | 'bigBlind' | 'ante'; value: number }
  | { type: 'SET_BUTTON'; seatId: number }
  | { type: 'SET_BOARD'; board: BoardState }
  | { type: 'ADD_BOARD_CARD'; street: 'flop' | 'turn' | 'river'; card: Card }
  | { type: 'REMOVE_BOARD_CARD'; card: Card }
  | { type: 'CLEAR_BOARD' }
  | {
      type: 'ADD_ACTION';
      street: Street;
      seatId: number;
      kind: ActionKind;
      amount?: number;
      raiseTo?: number;
      source?: RangeSource;
      presetId?: string;
      manualRange?: Float32Array;
      manualVariantRange?: VariantRange;
      draw?: ActionRecord['draw'];
    }
  | { type: 'TRUNCATE_FROM'; actionId: number }
  | { type: 'UNDO_ACTION' }
  | {
      type: 'SET_ACTION_SOURCE';
      actionId: number;
      source: RangeSource;
      presetId?: string;
      manualRange?: Float32Array;
      manualVariantRange?: VariantRange;
    }
  | { type: 'PAINT_MANUAL'; actionId: number; classIds: number[]; weight: number }
  | { type: 'PAINT_STARTING'; seatId: number; classIds: number[]; weight: number }
  | { type: 'SET_STARTING_RANGE'; seatId: number; weights: RangeWeights }
  | { type: 'APPLY_STARTING_PRESET'; seatId: number; presetId: string }
  | { type: 'SET_PROFILE'; seatId: number; profileId: string }
  | {
      type: 'SET_PROFILE_FIELD';
      profileId: string;
      bucket: Bucket;
      field: 'bet' | 'fold' | 'call' | 'raise';
      value: number;
    }
  | { type: 'SET_TRUST'; trust: number }
  | { type: 'SELECT_SEAT'; seatId: number }
  | { type: 'SELECT_ACTION'; actionId: number | null }
  | { type: 'SET_TAB'; tab: AnalyzerTab }
  | { type: 'SET_GRID_MODE'; mode: GridMode }
  | { type: 'SET_PRECISION'; precision: Precision }
  | { type: 'SET_BRUSH'; brush: number }
  | { type: 'SET_SETUP_OPEN'; open: boolean }
  | { type: 'RESET_ACTIONS' }
  | { type: 'RESET_HAND' }
  | { type: 'LOAD_SCENARIO'; scenarioId: string; state: AnalyzerState };

function defaultProfiles(): Record<string, PolicyProfile> {
  return Object.fromEntries(DEFAULT_PROFILES) as Record<string, PolicyProfile>;
}

function newSeat(id: number): AnalyzerSeatState {
  return {
    id,
    label: id === 0 ? 'You' : `Opponent ${id}`,
    stack: 1000,
    startingRange: parseRange(DEFAULT_NEW_SEAT_RANGE).weights,
    variantRange: null,
    profileId: 'balanced',
    fixedHand: null,
    revealedHand: null,
  };
}

function defaultFixedLimit(bigBlind: number): FixedLimitConfig {
  return { smallBet: bigBlind, bigBet: bigBlind * 2, raiseCap: 4 };
}

function relabel(seats: AnalyzerSeatState[]): AnalyzerSeatState[] {
  return seats.map((seat, index) => ({
    ...seat,
    id: index,
    label: index === 0 ? 'You' : `Opponent ${index}`,
  }));
}

/**
 * Build the default two-seat Hold'em analyzer state.
 *
 * Design: every call returns a fresh, independent state so scenarios never share ranges or
 * profiles; the default is fixed, and no clock or randomness is read.
 *
 * @spec L-REDUCE, L-DET
 */
export function createInitialAnalyzerState(): AnalyzerState {
  return {
    variant: 'holdem',
    betting: 'no-limit',
    fixedLimit: defaultFixedLimit(20),
    seats: relabel([
      {
        id: 0,
        label: 'You',
        stack: 1000,
        startingRange: presetRange('BTN_open'),
        variantRange: null,
        profileId: 'balanced',
        fixedHand: null,
        revealedHand: null,
      },
      {
        id: 1,
        label: 'Opponent 1',
        stack: 1000,
        startingRange: presetRange('BB_defend_vs_BTN'),
        variantRange: null,
        profileId: 'balanced',
        fixedHand: null,
        revealedHand: null,
      },
    ]),
    buttonSeatId: 0,
    smallBlind: 10,
    bigBlind: 20,
    ante: 0,
    board: { flop: [], turn: null, river: null },
    actions: [],
    profiles: defaultProfiles(),
    trust: 0.8,
    ui: {
      selectedSeatId: 0,
      selectedActionId: null,
      tab: 'range',
      gridMode: 'posterior',
      precision: 'standard',
    },
    nextActionId: 1,
    brush: 100,
    setupOpen: false,
    loadedExample: null,
    scenarioNonce: 0,
  };
}

/**
 * Project the analyzer state onto the engine's immutable hand state.
 *
 * Design: this is the single adapter between editable analyzer state and replay, so only the
 * fields replay may see cross the boundary; revealed hands are intentionally dropped.
 *
 * @spec L-PROJ
 */
export function toHandState(state: AnalyzerState): HandState {
  return {
    variant: state.variant,
    betting: state.betting,
    fixedLimit: state.fixedLimit,
    seats: state.seats.map((seat) => ({
      id: seat.id,
      label: seat.label,
      stack: seat.stack,
      startingRange: seat.startingRange,
      variantRange: seat.variantRange ?? undefined,
      profileId: seat.profileId,
      fixedHand: seat.fixedHand ?? undefined,
    })),
    buttonSeatId: state.buttonSeatId,
    smallBlind: state.smallBlind,
    bigBlind: state.bigBlind,
    ante: state.ante,
    board: state.board,
    actions: state.actions,
  };
}

function usedCards(state: AnalyzerState): Set<Card> {
  const used = new Set<Card>(state.board.flop);
  if (state.board.turn !== null) used.add(state.board.turn);
  if (state.board.river !== null) used.add(state.board.river);
  for (const seat of state.seats) {
    if (seat.fixedHand) for (const card of seat.fixedHand) used.add(card);
    if (seat.revealedHand) for (const card of seat.revealedHand) used.add(card);
  }
  for (const action of state.actions) {
    if (!action.draw) continue;
    for (const card of action.draw.discards ?? []) used.add(card);
    for (const card of action.draw.replacements ?? []) used.add(card);
  }
  return used;
}

/**
 * Structural well-formedness for a board: at most three flop cards, a turn only after a full
 * flop, a river only after a turn, and no duplicate cards. Used to keep `SET_BOARD` inside the
 * `L-BOARD` invariant; belief-collision checks stay in the incremental add/remove actions.
 */
function boardIsWellFormed(board: BoardState): boolean {
  if (board.flop.length > 3) return false;
  if (board.turn !== null && board.flop.length !== 3) return false;
  if (board.river !== null && board.turn === null) return false;
  const cards = [
    ...board.flop,
    ...(board.turn !== null ? [board.turn] : []),
    ...(board.river !== null ? [board.river] : []),
  ];
  if (cards.some((card) => !Number.isInteger(card) || card < 0 || card >= 52)) return false;
  return new Set(cards).size === cards.length;
}

function addBoardCard(
  state: AnalyzerState,
  street: 'flop' | 'turn' | 'river',
  card: Card,
): AnalyzerState {
  if (usedCards(state).has(card)) return state;
  const board = { ...state.board };
  if (street === 'flop') {
    if (board.flop.length >= 3) return state;
    board.flop = [...board.flop, card];
  } else if (street === 'turn') {
    if (board.flop.length !== 3 || board.turn !== null) return state;
    board.turn = card;
  } else {
    if (board.flop.length !== 3 || board.turn === null || board.river !== null) return state;
    board.river = card;
  }
  return { ...state, board };
}

/**
 * Apply one analyzer action, returning the next state.
 *
 * Design: total and pure — rejected actions return the same state reference, and no clock or
 * randomness is read. `scenarioNonce` advances only when the whole hand is replaced, which is
 * what worker jobs key their resets on.
 *
 * @spec L-REDUCE, L-ID, L-NONCE, L-DET
 */
export function analyzerReducer(state: AnalyzerState, action: AnalyzerAction): AnalyzerState {
  switch (action.type) {
    case 'SET_VARIANT': {
      if (action.variant === state.variant) return state;
      const spec = variantSpec(action.variant);
      let positions: Position[] = state.seats.map(() => 'BTN');
      try {
        positions = assignPositions(state.seats.length, state.buttonSeatId);
      } catch {
        positions = state.seats.map(() => 'BTN');
      }
      const seats = state.seats.map((seat, index) => ({
        ...seat,
        startingRange:
          action.variant === 'holdem' ? holdemRangeFor(positions[index]) : seat.startingRange,
        variantRange: variantRangeFor(action.variant, positions[index]),
        fixedHand: null,
        revealedHand: null,
      }));
      return {
        ...state,
        variant: action.variant,
        betting: spec.defaultStructure,
        fixedLimit: defaultFixedLimit(state.bigBlind),
        seats,
        board: { flop: [], turn: null, river: null },
        actions: [],
        nextActionId: 1,
        ui: {
          ...state.ui,
          selectedSeatId: 0,
          selectedActionId: null,
          tab: 'range',
          gridMode: 'posterior',
        },
        setupOpen: true,
        loadedExample: null,
        scenarioNonce: state.scenarioNonce + 1,
      };
    }
    case 'SET_BETTING_STRUCTURE':
      return {
        ...state,
        betting: action.betting,
        fixedLimit: defaultFixedLimit(state.bigBlind),
      };
    case 'SET_FIXED_LIMIT': {
      const fixedLimit = { ...state.fixedLimit, ...action.fixedLimit };
      return {
        ...state,
        fixedLimit: {
          smallBet: Math.max(1, Math.floor(fixedLimit.smallBet) || 1),
          bigBet: Math.max(1, Math.floor(fixedLimit.bigBet) || 1),
          raiseCap: Math.max(1, Math.floor(fixedLimit.raiseCap) || 4),
        },
      };
    }
    case 'ADD_SEAT': {
      if (state.seats.length >= 10) return state;
      const seats = relabel([...state.seats, newSeat(state.seats.length)]);
      if (state.variant !== 'holdem') {
        try {
          const positions = assignPositions(seats.length, state.buttonSeatId);
          const last = seats.length - 1;
          seats[last] = {
            ...seats[last],
            variantRange: variantRangeFor(state.variant, positions[last]),
          };
        } catch {
          // keep the plain seat when positions cannot be assigned
        }
      }
      return {
        ...state,
        seats,
        ui: { ...state.ui, selectedSeatId: seats.length - 1, selectedActionId: null },
      };
    }
    case 'REMOVE_SEAT': {
      if (state.seats.length <= 2 || action.seatId === 0) return state;
      const seats = relabel(state.seats.filter((seat) => seat.id !== action.seatId));
      return {
        ...state,
        seats,
        actions: [],
        nextActionId: state.nextActionId,
        buttonSeatId: Math.min(state.buttonSeatId, seats.length - 1),
        ui: {
          ...state.ui,
          selectedSeatId: Math.min(state.ui.selectedSeatId, seats.length - 1),
          selectedActionId: null,
        },
      };
    }
    case 'SET_STACK': {
      if (!state.seats[action.seatId]) return state;
      const seats = state.seats.slice();
      seats[action.seatId] = {
        ...seats[action.seatId],
        stack: Math.max(0, Math.floor(action.stack) || 0),
      };
      return { ...state, seats };
    }
    case 'SET_HERO_HAND': {
      const seats = state.seats.slice();
      seats[0] = {
        ...seats[0],
        fixedHand: action.hand ? action.hand.slice() : null,
        revealedHand: null,
      };
      return { ...state, seats };
    }
    case 'SET_SEAT_HAND': {
      const seats = state.seats.slice();
      const seat = seats[action.seatId];
      if (!seat) return state;
      seats[action.seatId] = {
        ...seat,
        fixedHand: action.hand ? action.hand.slice() : null,
        revealedHand: null,
      };
      return { ...state, seats };
    }
    case 'SET_VARIANT_RANGE': {
      const seats = state.seats.slice();
      const seat = seats[action.seatId];
      if (!seat || action.range.variant !== state.variant) return state;
      seats[action.seatId] = {
        ...seat,
        variantRange: {
          variant: action.range.variant,
          entries: action.range.entries.map((entry) => ({ ...entry })),
        },
      };
      return { ...state, seats };
    }
    case 'SET_VARIANT_CLASS_WEIGHT': {
      if (state.variant === 'holdem') return state;
      const seats = state.seats.slice();
      const seat = seats[action.seatId];
      if (!seat) return state;
      const weight = Math.max(0, Math.min(100, Math.round(action.weight)));
      const current = seat.variantRange ?? { variant: state.variant, entries: [] };
      const entries = current.entries.filter(
        (entry) => !(entry.kind === 'class' && entry.classKey === action.classKey),
      );
      if (weight > 0) entries.push({ kind: 'class', classKey: action.classKey, weight });
      seats[action.seatId] = {
        ...seat,
        variantRange: { variant: current.variant, entries },
      };
      return { ...state, seats };
    }
    case 'SET_ACTION_MANUAL_VARIANT_RANGE': {
      const actions = state.actions.slice();
      const index = actions.findIndex((entry) => entry.id === action.actionId);
      if (index < 0) return state;
      actions[index] = {
        ...actions[index],
        source: action.range ? 'manual' : 'carry',
        manualVariantRange: action.range,
      };
      return { ...state, actions };
    }
    case 'SET_BLIND': {
      const value = Math.max(0, Math.floor(action.value) || 0);
      if (action.field !== 'ante' && value <= 0) return state;
      const next = { ...state, [action.field]: value };
      if (action.field === 'bigBlind') next.fixedLimit = defaultFixedLimit(value);
      return next;
    }
    case 'SET_BUTTON':
      return action.seatId >= 0 && action.seatId < state.seats.length
        ? { ...state, buttonSeatId: action.seatId }
        : state;
    case 'SET_BOARD':
      return boardIsWellFormed(action.board) ? { ...state, board: action.board } : state;
    case 'ADD_BOARD_CARD':
      return addBoardCard(state, action.street, action.card);
    case 'REMOVE_BOARD_CARD': {
      const board = { ...state.board };
      if (board.river === action.card) board.river = null;
      else if (board.turn === action.card) {
        board.turn = null;
        board.river = null;
      } else if (board.flop.includes(action.card)) {
        board.flop = board.flop.filter((card) => card !== action.card);
        board.turn = null;
        board.river = null;
      }
      return { ...state, board };
    }
    case 'CLEAR_BOARD':
      return { ...state, board: { flop: [], turn: null, river: null } };
    case 'ADD_ACTION': {
      if (!state.seats[action.seatId]) return state;
      const actionRecord: ActionRecord = {
        id: state.nextActionId,
        street: action.street,
        seatId: action.seatId,
        kind: action.kind,
        amount: action.amount ?? 0,
        raiseTo: action.raiseTo,
        source:
          action.source ??
          (action.street === 'preflop' || action.street === 'predraw' || action.kind === 'draw'
            ? 'carry'
            : 'model'),
        presetId: action.presetId,
        manualRange: action.manualRange,
        manualVariantRange: action.manualVariantRange,
        draw: action.draw,
      };
      return {
        ...state,
        actions: [...state.actions, actionRecord],
        nextActionId: state.nextActionId + 1,
        ui: {
          ...state.ui,
          selectedSeatId: action.seatId,
          selectedActionId: actionRecord.id,
        },
      };
    }
    case 'TRUNCATE_FROM': {
      const actions = state.actions.filter((entry) => entry.id < action.actionId);
      const selectedStillExists =
        state.ui.selectedActionId !== null &&
        actions.some((entry) => entry.id === state.ui.selectedActionId);
      return {
        ...state,
        actions,
        ui: {
          ...state.ui,
          selectedActionId: selectedStillExists ? state.ui.selectedActionId : null,
        },
      };
    }
    case 'UNDO_ACTION': {
      if (state.actions.length === 0) return state;
      const last = state.actions[state.actions.length - 1];
      return {
        ...state,
        actions: state.actions.slice(0, -1),
        ui: {
          ...state.ui,
          selectedActionId:
            state.ui.selectedActionId === last.id ? null : state.ui.selectedActionId,
        },
      };
    }
    case 'SET_ACTION_SOURCE': {
      const actions = state.actions.slice();
      const index = actions.findIndex((entry) => entry.id === action.actionId);
      if (index < 0) return state;
      actions[index] = {
        ...actions[index],
        source: action.source,
        presetId: action.presetId,
        manualRange:
          action.source === 'manual'
            ? (action.manualRange ?? actions[index].manualRange)
            : undefined,
        manualVariantRange:
          action.source === 'manual'
            ? (action.manualVariantRange ?? actions[index].manualVariantRange)
            : undefined,
      };
      return { ...state, actions };
    }
    case 'PAINT_MANUAL': {
      const actions = state.actions.slice();
      const index = actions.findIndex((entry) => entry.id === action.actionId);
      if (index < 0) return state;
      const weights =
        actions[index].manualRange && actions[index].manualRange.length === COMBO_COUNT
          ? actions[index].manualRange.slice()
          : new Float32Array(COMBO_COUNT);
      for (const classId of action.classIds) {
        for (let combo = 0; combo < COMBO_COUNT; combo++) {
          if (COMBO_CLASS[combo] === classId) weights[combo] = action.weight;
        }
      }
      actions[index] = { ...actions[index], source: 'manual', manualRange: weights };
      return { ...state, actions };
    }
    case 'PAINT_STARTING': {
      const seats = state.seats.slice();
      const seat = seats[action.seatId];
      if (!seat) return state;
      const weights = cloneRange(seat.startingRange);
      for (const classId of action.classIds) setClass(weights, classId, action.weight);
      seats[action.seatId] = { ...seat, startingRange: weights };
      return { ...state, seats };
    }
    case 'SET_STARTING_RANGE': {
      const seats = state.seats.slice();
      const seat = seats[action.seatId];
      if (!seat) return state;
      seats[action.seatId] = { ...seat, startingRange: new Uint8Array(action.weights) };
      return { ...state, seats };
    }
    case 'APPLY_STARTING_PRESET': {
      const seats = state.seats.slice();
      const seat = seats[action.seatId];
      if (!seat) return state;
      try {
        seats[action.seatId] = { ...seat, startingRange: presetRange(action.presetId) };
      } catch {
        return state;
      }
      return { ...state, seats };
    }
    case 'SET_PROFILE': {
      const seats = state.seats.slice();
      if (!seats[action.seatId] || !state.profiles[action.profileId]) return state;
      seats[action.seatId] = { ...seats[action.seatId], profileId: action.profileId };
      return { ...state, seats };
    }
    case 'SET_PROFILE_FIELD': {
      const profile = state.profiles[action.profileId];
      if (!profile) return state;
      const next: PolicyProfile = {
        ...profile,
        betFreq: { ...profile.betFreq },
        facingFreq: { ...profile.facingFreq },
      };
      if (action.field === 'bet') {
        next.betFreq[action.bucket] = Math.max(0, Math.min(1, action.value));
      } else {
        const current = { ...next.facingFreq[action.bucket] };
        current[action.field] = Math.max(0, action.value);
        next.facingFreq[action.bucket] = current;
      }
      return {
        ...state,
        profiles: { ...state.profiles, [action.profileId]: normalizeProfile(next) },
      };
    }
    case 'SET_TRUST':
      return { ...state, trust: Math.max(0, Math.min(1, action.trust)) };
    case 'SELECT_SEAT':
      return action.seatId >= 0 && action.seatId < state.seats.length
        ? {
            ...state,
            ui: { ...state.ui, selectedSeatId: action.seatId, selectedActionId: null },
          }
        : state;
    case 'SELECT_ACTION': {
      if (action.actionId === null) {
        return { ...state, ui: { ...state.ui, selectedActionId: null } };
      }
      const record = state.actions.find((entry) => entry.id === action.actionId);
      if (!record) return state;
      return {
        ...state,
        ui: {
          ...state.ui,
          selectedActionId: record.id,
          selectedSeatId: record.seatId,
        },
      };
    }
    case 'SET_TAB':
      return { ...state, ui: { ...state.ui, tab: action.tab } };
    case 'SET_GRID_MODE':
      return { ...state, ui: { ...state.ui, gridMode: action.mode } };
    case 'SET_PRECISION':
      return { ...state, ui: { ...state.ui, precision: action.precision } };
    case 'SET_BRUSH':
      return { ...state, brush: Math.max(0, Math.min(100, Math.round(action.brush))) };
    case 'SET_SETUP_OPEN':
      return { ...state, setupOpen: action.open };
    case 'RESET_ACTIONS':
      return {
        ...state,
        actions: [],
        ui: { ...state.ui, selectedActionId: null },
      };
    case 'RESET_HAND':
      return {
        ...createInitialAnalyzerState(),
        scenarioNonce: state.scenarioNonce + 1,
      };
    case 'LOAD_SCENARIO':
      return {
        ...action.state,
        loadedExample: action.scenarioId,
        scenarioNonce: state.scenarioNonce + 1,
      };
    default:
      return state;
  }
}

/**
 * Every analyzer action constructor, used by the spec traceability audit (`T-ACTIONS`).
 *
 * Design: the list is checked against `AnalyzerAction['type']` at compile time, so a new action
 * cannot land without being declared here.
 *
 * @spec T-ACTIONS
 */
export const ANALYZER_ACTION_TYPES = [
  'SET_VARIANT',
  'SET_BETTING_STRUCTURE',
  'SET_FIXED_LIMIT',
  'ADD_SEAT',
  'REMOVE_SEAT',
  'SET_STACK',
  'SET_HERO_HAND',
  'SET_SEAT_HAND',
  'SET_VARIANT_RANGE',
  'SET_VARIANT_CLASS_WEIGHT',
  'SET_ACTION_MANUAL_VARIANT_RANGE',
  'SET_BLIND',
  'SET_BUTTON',
  'SET_BOARD',
  'ADD_BOARD_CARD',
  'REMOVE_BOARD_CARD',
  'CLEAR_BOARD',
  'ADD_ACTION',
  'TRUNCATE_FROM',
  'UNDO_ACTION',
  'SET_ACTION_SOURCE',
  'PAINT_MANUAL',
  'PAINT_STARTING',
  'SET_STARTING_RANGE',
  'APPLY_STARTING_PRESET',
  'SET_PROFILE',
  'SET_PROFILE_FIELD',
  'SET_TRUST',
  'SELECT_SEAT',
  'SELECT_ACTION',
  'SET_TAB',
  'SET_GRID_MODE',
  'SET_PRECISION',
  'SET_BRUSH',
  'SET_SETUP_OPEN',
  'RESET_ACTIONS',
  'RESET_HAND',
  'LOAD_SCENARIO',
] as const satisfies readonly AnalyzerAction['type'][];

type MissingAnalyzerAction = Exclude<
  AnalyzerAction['type'],
  (typeof ANALYZER_ACTION_TYPES)[number]
>;
const assertAnalyzerActionsExhaustive: [MissingAnalyzerAction] extends [never] ? true : never =
  true;
void assertAnalyzerActionsExhaustive;
