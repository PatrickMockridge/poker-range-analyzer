import { appendAction, refreshHand, settleHand } from './machine';
import {
  appendHistory,
  applyResultStacks,
  createInitialSimState,
  createSession,
  defaultSimEnv,
  nextHand,
  summaryOf,
} from './session';
import type { SimAction, SimEnv, SimHand, SimSession } from './types';

export { createInitialSimState };

function withHand(session: SimSession, hand: SimHand | null): SimSession {
  return { ...session, hand, error: hand?.error ?? null };
}

/**
 * Apply a simulator action to the session state.
 *
 * Design: the reducer is total, returning the input state for unknown actions, and receives
 * clock and id effects through `env` so it stays deterministic and free of ambient reads.
 *
 * @spec S-REDUCE, S-DET, P-TERM
 */
export function simReducer(
  state: SimSession,
  action: SimAction,
  env: SimEnv = defaultSimEnv,
): SimSession {
  switch (action.type) {
    case 'START_SESSION': {
      const session = createSession(action.config, state.history, env);
      return { ...session, incognito: state.incognito };
    }
    case 'APPLY_ACTION': {
      if (!state.hand) return { ...state, error: 'Deal a hand first.' };
      const result = appendAction(state.hand, action.choice);
      if (!result.ok) return { ...state, error: result.error.message };
      return withHand({ ...state, error: null }, result.hand);
    }
    case 'REVEAL_STREET': {
      if (!state.hand || state.hand.phase !== 'all-in-runout') return state;
      const count = state.hand.revealedBoardCount;
      const next = count < 3 ? 3 : count < 4 ? 4 : count < 5 ? 5 : 5;
      return {
        ...state,
        hand: { ...state.hand, revealedBoardCount: next },
      };
    }
    case 'SETTLE': {
      if (!state.hand || state.hand.result) return state;
      let result;
      try {
        result = settleHand(state.hand);
      } catch (error) {
        return {
          ...state,
          error: error instanceof Error ? error.message : 'The hand could not be settled.',
        };
      }
      const settled: SimHand = { ...state.hand, result, phase: 'complete' };
      const seeded = applyResultStacks(state, settled);
      const history = state.incognito
        ? state.history
        : appendHistory(state.history, summaryOf(settled, state.sessionId, env.now()));
      return { ...seeded, hand: settled, history, error: null };
    }
    case 'NEXT_HAND':
      return nextHand(state);
    case 'SET_AUTO_PLAY': {
      if (!state.hand) {
        return { ...state, config: { ...state.config, autoPlayHero: action.value } };
      }
      const hand = refreshHand({
        ...state.hand,
        table: { ...state.hand.table, autoPlayHero: action.value },
      });
      return {
        ...state,
        config: { ...state.config, autoPlayHero: action.value },
        hand,
      };
    }
    case 'SET_SPEED':
      return { ...state, config: { ...state.config, speedMs: action.speedMs } };
    case 'SET_PRECISION': {
      if (!state.hand) {
        return { ...state, config: { ...state.config, precision: action.precision } };
      }
      return {
        ...state,
        config: { ...state.config, precision: action.precision },
        hand: {
          ...state.hand,
          table: { ...state.hand.table, precision: action.precision },
        },
      };
    }
    case 'SET_SHOW_HANDS':
      return { ...state, showHands: action.value };
    case 'SET_HISTORY_OPEN':
      return { ...state, historyOpen: action.value };
    case 'SET_INCOGNITO':
      return { ...state, incognito: action.value };
    case 'CLEAR_HISTORY':
      return { ...state, history: [] };
    case 'SET_ERROR':
      return { ...state, error: action.message };
    default:
      return state;
  }
}
