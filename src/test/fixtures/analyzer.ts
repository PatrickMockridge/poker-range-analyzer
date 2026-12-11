import type { ConditioningResult } from '../../engine/belief/conditioning';
import { conditionHand } from '../../engine/belief/conditioning';
import { BoardFeatureCache } from '../../engine/belief/features';
import { parseCards } from '../../engine/cards';
import { replayHand } from '../../engine/hand/replay';
import type { HandState, ReplayResult } from '../../engine/hand/types';
import {
  analyzerReducer,
  createInitialAnalyzerState,
  toHandState,
  type AnalyzerAction,
  type AnalyzerState,
} from '../../state/analyzerReducer';
import { INITIAL_JOB_STATE, type WorkerJobState } from '../../state/jobReducer';

/** Fresh default analyzer state, optionally overridden. */
export function analyzerState(overrides: Partial<AnalyzerState> = {}): AnalyzerState {
  return { ...createInitialAnalyzerState(), ...overrides };
}

/** Apply a sequence of actions to an analyzer state. */
export function apply(state: AnalyzerState, ...actions: readonly AnalyzerAction[]): AnalyzerState {
  return actions.reduce(analyzerReducer, state);
}

/** Default state with a legal preflop call and big-blind check. */
export function preflopState(): AnalyzerState {
  return apply(
    createInitialAnalyzerState(),
    { type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'call', amount: 10 },
    { type: 'ADD_ACTION', street: 'preflop', seatId: 1, kind: 'check' },
  );
}

/** Preflop line plus a full flop. */
export function flopState(): AnalyzerState {
  let state = preflopState();
  for (const card of parseCards('As Kd 7c')) {
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card });
  }
  return state;
}

/** Projection, replay, and conditioning for a state. */
export function derived(state: AnalyzerState): {
  hand: HandState;
  replay: ReplayResult['replay'];
  errors: ReplayResult['errors'];
  conditioning: ConditioningResult;
} {
  const hand = toHandState(state);
  const { replay, errors } = replayHand(hand);
  const conditioning = conditionHand({
    hand,
    replay,
    profiles: new Map(Object.entries(state.profiles)),
    featureCache: new BoardFeatureCache(),
    trust: state.trust,
  });
  return { hand, replay, errors, conditioning };
}

/** A process-local job cell for component tests. */
export function jobState(overrides: Partial<WorkerJobState> = {}): WorkerJobState {
  return { ...INITIAL_JOB_STATE, ...overrides };
}
