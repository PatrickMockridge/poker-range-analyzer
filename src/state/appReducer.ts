import type { Card } from '../engine/cards';
import { parseRange } from '../engine/notation';
import { presetRange } from '../engine/presets';
import { cloneRange, setClass, type RangeWeights } from '../engine/range';

export interface SeatState {
  label: string;
  weights: RangeWeights;
  fixedHand: [Card, Card] | null;
}

export interface AppState {
  seats: SeatState[];
  selectedSeat: number;
  board: Card[];
  pot: number;
  bet: number;
  brush: number;
}

export type Action =
  | { type: 'ADD_SEAT' }
  | { type: 'REMOVE_SEAT'; index: number }
  | { type: 'SELECT_SEAT'; index: number }
  | { type: 'SET_WEIGHTS'; index: number; weights: RangeWeights }
  | { type: 'PAINT'; index: number; classIds: number[]; weight: number }
  | { type: 'APPLY_PRESET'; index: number; presetId: string }
  | { type: 'SET_BOARD'; board: Card[] }
  | { type: 'ADD_BOARD_CARD'; card: Card }
  | { type: 'REMOVE_BOARD_CARD'; card: Card }
  | { type: 'CLEAR_BOARD' }
  | { type: 'SET_HERO_HAND'; hand: [Card, Card] | null }
  | { type: 'SET_POT'; pot: number }
  | { type: 'SET_BET'; bet: number }
  | { type: 'SET_BRUSH'; brush: number };

const DEFAULT_VILLAIN_RANGE = '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+';

function defaultVillainRange(): RangeWeights {
  return parseRange(DEFAULT_VILLAIN_RANGE).weights;
}

function relabel(seats: SeatState[]): SeatState[] {
  return seats.map((seat, index) => ({
    ...seat,
    label: index === 0 ? 'Hero' : `Villain ${index}`,
  }));
}

export function createInitialState(): AppState {
  return {
    seats: relabel([
      { label: 'Hero', weights: presetRange('BTN_open'), fixedHand: null },
      { label: 'Villain 1', weights: presetRange('BB_defend_vs_BTN'), fixedHand: null },
    ]),
    selectedSeat: 0,
    board: [],
    pot: 100,
    bet: 50,
    brush: 100,
  };
}

export function clampCardCount(weight: number): number {
  return Math.max(0, Math.min(100, Math.round(weight)));
}

export function appReducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'ADD_SEAT': {
      if (state.seats.length >= 10) return state;
      const seats = relabel([
        ...state.seats,
        { label: '', weights: defaultVillainRange(), fixedHand: null },
      ]);
      return { ...state, seats, selectedSeat: seats.length - 1 };
    }
    case 'REMOVE_SEAT': {
      if (state.seats.length <= 2 || action.index === 0) return state;
      const seats = relabel(state.seats.filter((_, index) => index !== action.index));
      return {
        ...state,
        seats,
        selectedSeat: Math.min(state.selectedSeat, seats.length - 1),
      };
    }
    case 'SELECT_SEAT':
      return action.index >= 0 && action.index < state.seats.length
        ? { ...state, selectedSeat: action.index }
        : state;
    case 'SET_WEIGHTS': {
      if (!state.seats[action.index]) return state;
      const seats = state.seats.slice();
      seats[action.index] = { ...seats[action.index], weights: action.weights };
      return { ...state, seats };
    }
    case 'PAINT': {
      const seat = state.seats[action.index];
      if (!seat) return state;
      const weights = cloneRange(seat.weights);
      for (const id of action.classIds) setClass(weights, id, action.weight);
      const seats = state.seats.slice();
      seats[action.index] = { ...seat, weights };
      return { ...state, seats };
    }
    case 'APPLY_PRESET': {
      const seat = state.seats[action.index];
      if (!seat) return state;
      let weights: RangeWeights;
      try {
        weights = presetRange(action.presetId);
      } catch {
        return state;
      }
      const seats = state.seats.slice();
      seats[action.index] = { ...seat, weights };
      return { ...state, seats };
    }
    case 'SET_BOARD':
      return { ...state, board: action.board.slice(0, 5) };
    case 'ADD_BOARD_CARD': {
      if (state.board.length >= 5 || state.board.includes(action.card)) return state;
      return { ...state, board: [...state.board, action.card] };
    }
    case 'REMOVE_BOARD_CARD':
      return { ...state, board: state.board.filter((card) => card !== action.card) };
    case 'CLEAR_BOARD':
      return { ...state, board: [] };
    case 'SET_HERO_HAND': {
      const seats = state.seats.slice();
      seats[0] = { ...seats[0], fixedHand: action.hand };
      return { ...state, seats };
    }
    case 'SET_POT':
      return { ...state, pot: Number.isFinite(action.pot) ? Math.max(0, action.pot) : 0 };
    case 'SET_BET':
      return { ...state, bet: Number.isFinite(action.bet) ? Math.max(0, action.bet) : 0 };
    case 'SET_BRUSH':
      return { ...state, brush: clampCardCount(action.brush) };
    default:
      return state;
  }
}

/** Cards in use by the board or a fixed hand (for disabling pickers). */
export function usedCards(state: AppState): Set<Card> {
  const used = new Set<Card>(state.board);
  for (const seat of state.seats) {
    if (seat.fixedHand) {
      used.add(seat.fixedHand[0]);
      used.add(seat.fixedHand[1]);
    }
  }
  return used;
}

export function boardRunnable(board: readonly Card[]): boolean {
  return board.length === 0 || board.length === 3 || board.length === 4 || board.length === 5;
}
