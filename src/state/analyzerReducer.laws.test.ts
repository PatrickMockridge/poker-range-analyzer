// @spec L-STATE L-ACTION L-REDUCE L-FOLD L-ID L-DET L-INV L-PROJ L-REVEAL L-NONCE
// @spec L-SEAT L-BOARD L-AID L-UI L-PROFILE L-VARIANT L-LOAD
import { describe, expect, it } from 'vitest';
import { parseCard, parseCards } from '../engine/cards';
import { DEFAULT_PROFILES } from '../engine/belief/policy';
import {
  ANALYZER_ACTION_TYPES,
  analyzerReducer,
  createInitialAnalyzerState,
  toHandState,
  type AnalyzerAction,
  type AnalyzerState,
} from './analyzerReducer';

function fold(state: AnalyzerState, actions: readonly AnalyzerAction[]): AnalyzerState {
  return actions.reduce(analyzerReducer, state);
}

function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function wf(state: AnalyzerState): boolean {
  const seats = state.seats;
  if (seats.length < 2 || seats.length > 10) return false;
  if (seats.some((seat, index) => seat.id !== index)) return false;
  if (seats[0].label !== 'You') return false;

  const board = state.board;
  if (board.flop.length > 3) return false;
  if (board.turn !== null && board.flop.length !== 3) return false;
  if (board.river !== null && board.turn === null) return false;
  const boardCards = [
    ...board.flop,
    ...(board.turn !== null ? [board.turn] : []),
    ...(board.river !== null ? [board.river] : []),
  ];
  if (new Set(boardCards).size !== boardCards.length) return false;
  if (boardCards.some((card) => !Number.isInteger(card) || card < 0 || card >= 52)) return false;

  let previous = 0;
  for (const action of state.actions) {
    if (action.id <= previous) return false;
    previous = action.id;
    if (action.seatId < 0 || action.seatId >= seats.length) return false;
  }
  if (state.nextActionId <= previous && state.actions.length > 0) return false;
  if (
    state.ui.selectedActionId !== null &&
    !state.actions.some((action) => action.id === state.ui.selectedActionId)
  ) {
    return false;
  }
  if (state.ui.selectedSeatId < 0 || state.ui.selectedSeatId >= seats.length) return false;
  if (state.trust < 0 || state.trust > 1) return false;
  if (state.brush < 0 || state.brush > 100 || !Number.isInteger(state.brush)) return false;

  for (const seat of seats) {
    if (seat.prior.weights && seat.prior.weights.variant !== state.variant) return false;
  }
  for (const profile of Object.values(state.profiles)) {
    for (const facing of Object.values(profile.facingFreq)) {
      const sum = facing.fold + facing.call + facing.raise;
      if (Math.abs(sum - 1) > 1e-6) return false;
    }
  }
  return true;
}

function generatedActions(state: AnalyzerState, rand: () => number): AnalyzerAction[] {
  const seatId = (): number => Math.floor(rand() * state.seats.length);
  const card = (): number =>
    parseCard(['As', 'Kd', '7c', '2h', '3d', 'Qs', 'Jh', '9c', 'Td'][Math.floor(rand() * 9)]!);
  const actions: AnalyzerAction[] = [];
  for (let index = 0; index < 40; index++) {
    const pick = Math.floor(rand() * 20);
    switch (pick) {
      case 0:
        actions.push({ type: 'SET_STACK', seatId: seatId(), stack: Math.floor(rand() * 5000) });
        break;
      case 1:
        actions.push({ type: 'ADD_SEAT' });
        break;
      case 2:
        actions.push({
          type: 'REMOVE_SEAT',
          seatId: 1 + Math.floor(rand() * Math.max(1, state.seats.length - 1)),
        });
        break;
      case 3:
        actions.push({ type: 'ADD_BOARD_CARD', street: 'flop', card: card() });
        break;
      case 4:
        actions.push({ type: 'ADD_BOARD_CARD', street: 'turn', card: card() });
        break;
      case 5:
        actions.push({ type: 'ADD_BOARD_CARD', street: 'river', card: card() });
        break;
      case 6:
        actions.push({ type: 'REMOVE_BOARD_CARD', card: card() });
        break;
      case 7:
        actions.push({
          type: 'ADD_ACTION',
          street: 'preflop',
          seatId: seatId(),
          kind: 'check',
          range: { kind: 'carry' },
        });
        break;
      case 8:
        actions.push({ type: 'TRUNCATE_FROM', actionId: 1 + Math.floor(rand() * 4) });
        break;
      case 9:
        actions.push({ type: 'UNDO_ACTION' });
        break;
      case 10:
        actions.push({
          type: 'SET_BLIND',
          field: 'smallBlind',
          value: 1 + Math.floor(rand() * 100),
        });
        break;
      case 11:
        actions.push({ type: 'SET_BUTTON', seatId: seatId() });
        break;
      case 12:
        actions.push({ type: 'SET_TRUST', trust: rand() * 2 - 0.5 });
        break;
      case 13:
        actions.push({ type: 'SET_BRUSH', brush: rand() * 140 - 20 });
        break;
      case 14:
        actions.push({ type: 'SET_PROFILE', seatId: seatId(), profileId: 'tight' });
        break;
      case 15:
        actions.push({
          type: 'SET_PROFILE_FIELD',
          profileId: 'balanced',
          bucket: Math.floor(rand() * 3) as 0 | 1 | 2,
          field: 'fold',
          value: rand(),
        });
        break;
      case 16:
        actions.push({
          type: 'PAINT_STARTING',
          seatId: seatId(),
          classIds: [Math.floor(rand() * 169)],
          weight: Math.floor(rand() * 101),
        });
        break;
      case 17:
        actions.push({ type: 'SELECT_SEAT', seatId: seatId() });
        break;
      case 18:
        actions.push({
          type: 'SET_TAB',
          tab: (['range', 'composition', 'policy', 'equity', 'ev', 'pots'] as const)[
            Math.floor(rand() * 6)
          ]!,
        });
        break;
      default:
        actions.push({ type: 'RESET_ACTIONS' });
        break;
    }
  }
  return actions;
}

describe('analyzer reducer laws', () => {
  it('L-STATE keeps dependent fields well formed', () => {
    expect(wf(createInitialAnalyzerState())).toBe(true);
    expect(toHandState(createInitialAnalyzerState()).seats).toHaveLength(2);
  });

  it('L-ACTION exposes every constructor once', () => {
    expect(new Set(ANALYZER_ACTION_TYPES).size).toBe(ANALYZER_ACTION_TYPES.length);
    expect(ANALYZER_ACTION_TYPES).toHaveLength(42);
  });

  it('L-REDUCE is deterministic and does not mutate its input', () => {
    const state = createInitialAnalyzerState();
    const before = structuredClone(state);
    const action: AnalyzerAction = { type: 'SET_STACK', seatId: 0, stack: 4321 };
    const a = analyzerReducer(state, action);
    const b = analyzerReducer(state, action);
    expect(a).toEqual(b);
    expect(state).toEqual(before);
    expect(a).not.toBe(state);
  });

  it('L-FOLD composes sequences', () => {
    const state = createInitialAnalyzerState();
    const xs: AnalyzerAction[] = [
      { type: 'SET_STACK', seatId: 0, stack: 900 },
      { type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'check' },
    ];
    const ys: AnalyzerAction[] = [
      { type: 'SET_TRUST', trust: 0.25 },
      { type: 'SELECT_SEAT', seatId: 1 },
    ];
    expect(fold(state, [...xs, ...ys])).toEqual(fold(fold(state, xs), ys));
  });

  it('L-ID returns the same reference for rejected actions', () => {
    const two = createInitialAnalyzerState();
    let ten = two;
    for (let index = 0; index < 8; index++) ten = analyzerReducer(ten, { type: 'ADD_SEAT' });

    const rejected: AnalyzerAction[] = [
      { type: 'ADD_SEAT' },
      { type: 'REMOVE_SEAT', seatId: 0 },
      { type: 'SET_VARIANT', variant: 'holdem' },
      { type: 'SET_BLIND', field: 'smallBlind', value: 0 },
      { type: 'SET_BUTTON', seatId: 99 },
      { type: 'SET_STACK', seatId: 99, stack: 100 },
      { type: 'SELECT_SEAT', seatId: 99 },
      { type: 'ADD_ACTION', street: 'preflop', seatId: 99, kind: 'check' },
      { type: 'SET_PROFILE', seatId: 0, profileId: 'not-a-profile' },
      { type: 'SELECT_ACTION', actionId: 99 },
      {
        type: 'SET_BOARD',
        board: {
          flop: [parseCard('As'), parseCard('As'), parseCard('Kd')],
          turn: null,
          river: null,
        },
      },
      {
        type: 'SET_BOARD',
        board: { flop: [], turn: parseCard('As'), river: null },
      },
      {
        type: 'SET_VARIANT_RANGE',
        seatId: 0,
        range: { variant: 'omaha-hilo', entries: [] },
      },
    ];
    expect(analyzerReducer(ten, rejected[0])).toBe(ten);
    for (const action of rejected.slice(1)) {
      expect(analyzerReducer(two, action)).toBe(two);
    }
  });

  it('L-DET and L-INV hold over seeded action sequences', () => {
    for (let trial = 0; trial < 100; trial++) {
      const state = createInitialAnalyzerState();
      const actions = generatedActions(state, seeded(1000 + trial));
      let run = state;
      for (const action of actions) {
        const before = structuredClone(run);
        const next = analyzerReducer(run, action);
        expect(analyzerReducer(run, action)).toEqual(next);
        expect(run).toEqual(before);
        expect(wf(next)).toBe(true);
        run = next;
      }
    }
  });

  it('L-PROJ erases UI and process fields', () => {
    const base = createInitialAnalyzerState();
    const changed: AnalyzerState = {
      ...base,
      ui: { ...base.ui, selectedSeatId: 1, selectedActionId: null, tab: 'ev', precision: 'fast' },
      trust: 0.1,
      brush: 12,
      setupOpen: true,
      loadedExample: 'x',
      scenarioNonce: 9,
      profiles: { ...base.profiles, balanced: { ...base.profiles.balanced } },
    };
    expect(toHandState(changed)).toEqual(toHandState(base));
  });

  it('L-REVEAL keeps revealed cards out of the belief pin', () => {
    const base = createInitialAnalyzerState();
    const revealed = parseCard('As');
    const state: AnalyzerState = {
      ...base,
      seats: base.seats.map((seat, index) =>
        index === 1 ? { ...seat, revealedHand: [revealed] } : seat,
      ),
    };
    expect(toHandState(state)).toEqual(toHandState(base));
    expect(toHandState(state).seats[1].fixedHand).toBeUndefined();
    expect(analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card: revealed })).toBe(
      state,
    );
  });

  it('L-NONCE increments exactly on replacement events', () => {
    const base = createInitialAnalyzerState();
    expect(analyzerReducer(base, { type: 'SET_TRUST', trust: 0.5 }).scenarioNonce).toBe(0);
    expect(analyzerReducer(base, { type: 'SET_VARIANT', variant: 'holdem' }).scenarioNonce).toBe(0);
    expect(
      analyzerReducer(base, { type: 'SET_VARIANT', variant: 'omaha-hilo' }).scenarioNonce,
    ).toBe(1);
    expect(analyzerReducer(base, { type: 'RESET_HAND' }).scenarioNonce).toBe(1);
    const loaded = analyzerReducer(base, {
      type: 'LOAD_SCENARIO',
      scenarioId: 'demo',
      state: base,
    });
    expect(loaded.scenarioNonce).toBe(1);
    expect(loaded.loadedExample).toBe('demo');
  });

  it('L-SEAT protects the hero and relabels seats', () => {
    let state = createInitialAnalyzerState();
    state = analyzerReducer(state, { type: 'ADD_SEAT' });
    expect(state.seats.map((seat) => seat.id)).toEqual([0, 1, 2]);
    expect(state.seats[2].label).toBe('Opponent 2');
    const withAction = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'check',
    });
    const removed = analyzerReducer(withAction, { type: 'REMOVE_SEAT', seatId: 2 });
    expect(removed.seats).toHaveLength(2);
    expect(removed.actions).toHaveLength(0);
    expect(analyzerReducer(removed, { type: 'REMOVE_SEAT', seatId: 1 })).toBe(removed);
  });

  it('pins and clears opponent hands and clears the board', () => {
    let state = createInitialAnalyzerState();
    const hand = parseCards('Ks Kd');
    state = analyzerReducer(state, { type: 'SET_SEAT_HAND', seatId: 1, hand });
    expect(state.seats[1].fixedHand).toEqual(hand);
    state = analyzerReducer(state, { type: 'SET_SEAT_HAND', seatId: 1, hand: null });
    expect(state.seats[1].fixedHand).toBeNull();

    for (const card of parseCards('As Kd 7c')) {
      state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card });
    }
    expect(state.board.flop).toHaveLength(3);
    expect(analyzerReducer(state, { type: 'CLEAR_BOARD' }).board.flop).toHaveLength(0);
  });

  it('L-BOARD enforces street shape and cascades removals', () => {
    let state = createInitialAnalyzerState();
    const [as, kd, seven, two, three] = parseCards('As Kd 7c 2h 3d');
    expect(analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'turn', card: two })).toBe(
      state,
    );
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card: as });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card: kd });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card: seven });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'turn', card: two });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'river', card: three });
    expect(state.board.flop).toHaveLength(3);
    expect(state.board.turn).toBe(two);
    expect(state.board.river).toBe(three);
    const removed = analyzerReducer(state, { type: 'REMOVE_BOARD_CARD', card: kd });
    expect(removed.board.flop).toHaveLength(2);
    expect(removed.board.turn).toBeNull();
    expect(removed.board.river).toBeNull();
  });

  it('L-AID maintains ids and selection through truncate and undo', () => {
    let state = createInitialAnalyzerState();
    for (const seatId of [0, 1, 0]) {
      state = analyzerReducer(state, {
        type: 'ADD_ACTION',
        street: 'preflop',
        seatId,
        kind: 'check',
      });
    }
    expect(state.actions.map((action) => action.id)).toEqual([1, 2, 3]);
    expect(state.ui.selectedActionId).toBe(3);
    const truncated = analyzerReducer(state, { type: 'TRUNCATE_FROM', actionId: 2 });
    expect(truncated.actions.map((action) => action.id)).toEqual([1]);
    expect(truncated.ui.selectedActionId).toBeNull();
    const undone = analyzerReducer(state, { type: 'UNDO_ACTION' });
    expect(undone.actions.map((action) => action.id)).toEqual([1, 2]);
    expect(undone.ui.selectedActionId).toBeNull();
  });

  it('L-UI clamps values and clears action selection on seat change', () => {
    let state = createInitialAnalyzerState();
    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'check',
    });
    state = analyzerReducer(state, { type: 'SELECT_SEAT', seatId: 1 });
    expect(state.ui.selectedSeatId).toBe(1);
    expect(state.ui.selectedActionId).toBeNull();
    expect(analyzerReducer(state, { type: 'SET_TRUST', trust: 2 }).trust).toBe(1);
    expect(analyzerReducer(state, { type: 'SET_BRUSH', brush: -5 }).brush).toBe(0);
    expect(analyzerReducer(state, { type: 'SET_BRUSH', brush: 250 }).brush).toBe(100);
  });

  it('L-PROFILE normalizes facing frequencies', () => {
    const state = analyzerReducer(createInitialAnalyzerState(), {
      type: 'SET_PROFILE_FIELD',
      profileId: 'balanced',
      bucket: 0,
      field: 'fold',
      value: 0.5,
    });
    const facing = state.profiles.balanced.facingFreq[0];
    expect(facing.fold + facing.call + facing.raise).toBeCloseTo(1, 9);
    expect(DEFAULT_PROFILES.size).toBeGreaterThan(0);
  });

  it('L-VARIANT replaces the hand and seeds variant ranges', () => {
    const base = createInitialAnalyzerState();
    const omaha = analyzerReducer(base, { type: 'SET_VARIANT', variant: 'omaha-hilo' });
    expect(omaha.variant).toBe('omaha-hilo');
    expect(omaha.betting).toBe('pot-limit');
    expect(omaha.actions).toHaveLength(0);
    expect(omaha.board.flop).toHaveLength(0);
    expect(omaha.seats.every((seat) => seat.fixedHand === null)).toBe(true);
    expect(toHandState(omaha).seats[0].variantRange?.variant).toBe('omaha-hilo');
    expect(omaha.scenarioNonce).toBe(1);
    expect(omaha.loadedExample).toBeNull();
    expect(toHandState(omaha).variant).toBe('omaha-hilo');
  });

  it('L-LOAD replaces state and RESET_HAND returns to defaults', () => {
    const base = createInitialAnalyzerState();
    const custom: AnalyzerState = { ...base, trust: 0.2, bigBlind: 40 };
    const loaded = analyzerReducer(base, {
      type: 'LOAD_SCENARIO',
      scenarioId: 'custom',
      state: custom,
    });
    expect(loaded.trust).toBe(0.2);
    expect(loaded.loadedExample).toBe('custom');
    const reset = analyzerReducer(loaded, { type: 'RESET_HAND' });
    expect(reset).toEqual({ ...createInitialAnalyzerState(), scenarioNonce: 2 });
    expect(reset.loadedExample).toBeNull();
  });
});
