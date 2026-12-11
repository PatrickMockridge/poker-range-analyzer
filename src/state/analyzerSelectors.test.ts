import { describe, expect, it } from 'vitest';
import { BoardFeatureCache } from '../engine/belief/features';
import { parseCards } from '../engine/cards';
import { analyzerReducer, createInitialAnalyzerState } from './analyzerReducer';
import {
  selectConditioning,
  selectReplay,
  selectSelectedNode,
  selectSelectedTimeline,
} from './analyzerSelectors';

function flopHand() {
  let state = createInitialAnalyzerState();
  for (const card of parseCards('As Kd 7c')) {
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card });
  }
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
  state = analyzerReducer(state, {
    type: 'ADD_ACTION',
    street: 'flop',
    seatId: 1,
    kind: 'bet',
    amount: 30,
    source: 'model',
  });
  return state;
}

describe('analyzer selectors', () => {
  it('replays a valid action line', () => {
    const state = flopHand();
    const { replay, errors } = selectReplay(state);
    expect(errors).toEqual([]);
    expect(replay.street).toBe('flop');
    expect(replay.toAct).toBe(0);
    expect(replay.grossPot).toBe(70);
  });

  it('conditions the acting seat and exposes its selected node', () => {
    const state = flopHand();
    const cache = new BoardFeatureCache();
    const { replay } = selectReplay(state);
    const conditioning = selectConditioning(state, replay, cache);
    const timeline = selectSelectedTimeline(state, conditioning);
    expect(timeline?.seatId).toBe(1);
    const node = selectSelectedNode(state, conditioning);
    expect(node?.actionId).toBe(state.ui.selectedActionId);
    expect(node?.source).toBe('model');
    expect(node!.compositionAfter.value).toBeGreaterThan(node!.compositionBefore.value);
    expect(node!.compositionAfter.air).toBeLessThan(node!.compositionBefore.air);
    expect(node!.compositionAfter.equivalentCombos).toBeLessThan(
      node!.compositionBefore.equivalentCombos,
    );
  });

  it('returns the starting node when no action is selected', () => {
    let state = flopHand();
    state = analyzerReducer(state, { type: 'SELECT_ACTION', actionId: null });
    const cache = new BoardFeatureCache();
    const { replay } = selectReplay(state);
    const conditioning = selectConditioning(state, replay, cache);
    const node = selectSelectedNode(state, conditioning);
    expect(node?.source).toBe('starting');
    expect(node?.actionId).toBeNull();
  });
});
