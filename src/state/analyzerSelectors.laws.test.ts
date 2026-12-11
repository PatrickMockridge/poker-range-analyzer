// @spec L-PROJ L-DET L-REVEAL
import { describe, expect, it } from 'vitest';
import { BoardFeatureCache } from '../engine/belief/features';
import { replayHand } from '../engine/hand/replay';
import {
  analyzerReducer,
  createInitialAnalyzerState,
  toHandState,
  type AnalyzerState,
} from './analyzerReducer';
import {
  selectConditioning,
  selectReplay,
  selectSelectedNode,
  selectSelectedTimeline,
  selectTimeline,
} from './analyzerSelectors';

function withActions(): AnalyzerState {
  let state = createInitialAnalyzerState();
  state = analyzerReducer(state, {
    type: 'ADD_ACTION',
    street: 'preflop',
    seatId: 0,
    kind: 'call',
    amount: 10,
  });
  state = analyzerReducer(state, {
    type: 'ADD_ACTION',
    street: 'preflop',
    seatId: 1,
    kind: 'check',
  });
  return state;
}

describe('analyzer selector laws', () => {
  it('L-PROJ derive the same replay as the projection', () => {
    const state = withActions();
    const before = structuredClone(state);
    const a = selectReplay(state);
    const b = selectReplay(state);
    expect(a).toEqual(b);
    expect(a).toEqual(replayHand(toHandState(state)));
    expect(state).toEqual(before);
  });

  it('L-DET conditions deterministically without mutating ranges', () => {
    const state = withActions();
    const before = structuredClone(state);
    const replay = selectReplay(state).replay;
    const first = selectConditioning(state, replay, new BoardFeatureCache());
    const second = selectConditioning(state, replay, new BoardFeatureCache());
    expect(first.seats).toHaveLength(second.seats.length);
    for (let index = 0; index < first.seats.length; index++) {
      expect(first.seats[index]!.nodes.length).toBe(second.seats[index]!.nodes.length);
      expect(first.seats[index]!.current).toEqual(second.seats[index]!.current);
    }
    expect(state).toEqual(before);
  });

  it('L-PROJ ignores display-only and process fields', () => {
    const state = withActions();
    const replay = selectReplay(state).replay;
    const base = selectConditioning(state, replay, new BoardFeatureCache());
    const changed: AnalyzerState = {
      ...state,
      trust: 0.2,
      brush: 1,
      setupOpen: true,
      loadedExample: 'x',
      scenarioNonce: 7,
      ui: { ...state.ui, tab: 'ev', precision: 'fast' },
    };
    const next = selectConditioning(changed, replay, new BoardFeatureCache());
    expect(next).toEqual(base);
  });

  it('selects timelines by seat and follows the selected seat', () => {
    const state = withActions();
    const conditioning = selectConditioning(
      state,
      selectReplay(state).replay,
      new BoardFeatureCache(),
    );
    expect(selectTimeline(conditioning, 0)?.seatId).toBe(0);
    expect(selectTimeline(conditioning, 1)?.seatId).toBe(1);
    expect(selectTimeline(conditioning, 99)).toBeNull();
    expect(selectSelectedTimeline(state, conditioning)?.seatId).toBe(1);
    const selected = analyzerReducer(state, { type: 'SELECT_SEAT', seatId: 0 });
    expect(selectSelectedTimeline(selected, conditioning)?.seatId).toBe(0);
  });

  it('selects the matching node, or the first/last fallback', () => {
    let state = withActions();
    const conditioning = selectConditioning(
      state,
      selectReplay(state).replay,
      new BoardFeatureCache(),
    );
    const timeline = selectSelectedTimeline(state, conditioning)!;

    expect(state.ui.selectedActionId).toBe(2);
    expect(selectSelectedNode(state, conditioning)?.actionId).toBe(2);

    state = analyzerReducer(state, { type: 'SELECT_ACTION', actionId: null });
    expect(selectSelectedNode(state, conditioning)).toBe(timeline.nodes[0] ?? null);

    // A selected action from another seat's line falls back to the selected seat's last node.
    const crossed: AnalyzerState = {
      ...state,
      ui: { ...state.ui, selectedSeatId: 0, selectedActionId: 2 },
    };
    const seatZero = selectTimeline(conditioning, 0)!;
    expect(selectSelectedNode(crossed, conditioning)?.actionId).toBe(
      seatZero.nodes[seatZero.nodes.length - 1]?.actionId,
    );
  });
});
