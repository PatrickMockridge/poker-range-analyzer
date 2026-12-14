import { describe, expect, it } from 'vitest';
import { COMBO_CLASS, COMBO_COUNT, classIdFromRanks, parseCard, parseCards } from '../engine/cards';
import {
  analyzerReducer,
  createInitialAnalyzerState,
  toHandState,
  type AnalyzerState,
} from './analyzerReducer';

const initial = (): AnalyzerState => createInitialAnalyzerState();
const rangeOf = (state: AnalyzerState, seatId: number) =>
  toHandState(state).seats[seatId]!.startingRange;
const variantOf = (state: AnalyzerState, seatId: number) =>
  toHandState(state).seats[seatId]!.variantRange ?? null;

describe('analyzer reducer', () => {
  it('starts with two players, a collapsed setup, and ten-handed starting ranges', () => {
    const state = initial();
    expect(state.seats).toHaveLength(2);
    expect(state.seats[0].label).toBe('You');
    expect(state.seats[1].label).toBe('Opponent 1');
    expect(state.setupOpen).toBe(false);
    expect(state.ui.selectedSeatId).toBe(0);
    expect(state.ui.selectedActionId).toBeNull();
    expect(state.actions).toHaveLength(0);
    expect(toHandState(state).seats[0].id).toBe(0);
  });

  it('adds up to ten players and relabels them', () => {
    let state = initial();
    for (let i = 0; i < 9; i++) state = analyzerReducer(state, { type: 'ADD_SEAT' });
    expect(state.seats).toHaveLength(10);
    expect(state.seats[9].label).toBe('Opponent 9');
    const unchanged = analyzerReducer(state, { type: 'ADD_SEAT' });
    expect(unchanged.seats).toHaveLength(10);
  });

  it('protects the hero, enforces two seats, and clears actions on removal', () => {
    let state = initial();
    state = analyzerReducer(state, { type: 'ADD_SEAT' });
    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'check',
    });
    state = analyzerReducer(state, { type: 'REMOVE_SEAT', seatId: 0 });
    expect(state.seats).toHaveLength(3);

    state = analyzerReducer(state, { type: 'REMOVE_SEAT', seatId: 2 });
    expect(state.seats).toHaveLength(2);
    expect(state.actions).toHaveLength(0);
    expect(analyzerReducer(state, { type: 'REMOVE_SEAT', seatId: 1 }).seats).toHaveLength(2);
  });

  it('adds actions with the right defaults and selects them', () => {
    let state = initial();
    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    expect(state.actions[0]).toMatchObject({
      id: 1,
      range: { kind: 'carry' },
      amount: 10,
    });
    expect(state.ui.selectedActionId).toBe(1);
    expect(state.ui.selectedSeatId).toBe(0);

    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'flop',
      seatId: 1,
      kind: 'bet',
      amount: 30,
    });
    expect(state.actions[1].range).toEqual({ kind: 'model' });
    expect(state.ui.selectedActionId).toBe(2);
    expect(state.ui.selectedSeatId).toBe(1);
  });

  it('truncates and undoes actions', () => {
    let state = initial();
    for (const seatId of [0, 1, 0]) {
      state = analyzerReducer(state, {
        type: 'ADD_ACTION',
        street: 'preflop',
        seatId,
        kind: 'check',
      });
    }
    const truncated = analyzerReducer(state, { type: 'TRUNCATE_FROM', actionId: 2 });
    expect(truncated.actions.map((entry) => entry.id)).toEqual([1]);
    expect(truncated.ui.selectedActionId).toBeNull();

    state = analyzerReducer(state, { type: 'UNDO_ACTION' });
    expect(state.actions).toHaveLength(2);
    expect(state.ui.selectedActionId).toBeNull();
  });

  it('keeps display-only revealed cards out of the board and belief state', () => {
    const state = initial();
    const revealed = parseCard('As');
    const withRevealed: AnalyzerState = {
      ...state,
      seats: state.seats.map((seat, index) =>
        index === 1 ? { ...seat, revealedHand: [revealed] } : seat,
      ),
    };
    const blocked = analyzerReducer(withRevealed, {
      type: 'ADD_BOARD_CARD',
      street: 'flop',
      card: revealed,
    });
    expect(blocked.board.flop).toHaveLength(0);
    expect(toHandState(withRevealed).seats[1].fixedHand).toBeUndefined();
    const pinned = analyzerReducer(withRevealed, {
      type: 'SET_SEAT_HAND',
      seatId: 1,
      hand: parseCards('Ks Kd'),
    });
    expect(pinned.seats[1].revealedHand).toBeNull();
  });

  it('adds and removes board cards with street cascades', () => {
    let state = initial();
    const [as, kd, seven, two, three] = parseCards('As Kd 7c 2h 3d');
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card: as });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card: kd });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'flop', card: seven });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'turn', card: two });
    state = analyzerReducer(state, { type: 'ADD_BOARD_CARD', street: 'river', card: three });
    expect(state.board.flop).toHaveLength(3);
    expect(state.board.turn).toBe(two);
    expect(state.board.river).toBe(three);

    const removedFlop = analyzerReducer(state, { type: 'REMOVE_BOARD_CARD', card: kd });
    expect(removedFlop.board.flop).toHaveLength(2);
    expect(removedFlop.board.turn).toBeNull();
    expect(removedFlop.board.river).toBeNull();
  });

  it('edits starting ranges by paint, import, and preset', () => {
    const state = initial();
    const aa = classIdFromRanks(12, 12, false);
    const painted = analyzerReducer(state, {
      type: 'PAINT_STARTING',
      seatId: 1,
      classIds: [aa],
      weight: 25,
    });
    expect(rangeOf(painted, 1)[aa]).toBe(25);

    const weights = new Uint8Array(169);
    weights[aa] = 100;
    const imported = analyzerReducer(state, {
      type: 'SET_STARTING_RANGE',
      seatId: 0,
      weights,
    });
    expect(rangeOf(imported, 0)[aa]).toBe(100);
    expect(rangeOf(imported, 0)[classIdFromRanks(11, 11, false)]).toBe(0);

    const preset = analyzerReducer(state, {
      type: 'SET_PRIOR_CHART',
      seatId: 0,
      chartId: 'UTG_open',
    });
    expect(rangeOf(preset, 0)[aa]).toBe(100);
    expect(
      analyzerReducer(state, {
        type: 'SET_PRIOR_CHART',
        seatId: 0,
        chartId: 'nope',
      }),
    ).toBe(state);
  });

  it('pins and paints a manual action range over the whole class', () => {
    let state = initial();
    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'flop',
      seatId: 1,
      kind: 'bet',
      amount: 30,
    });
    const actionId = state.actions[0].id;
    state = analyzerReducer(state, {
      type: 'SET_ACTION_RANGE',
      actionId,
      range: { kind: 'manual', value: { kind: 'holdem', combos: new Float32Array(COMBO_COUNT) } },
    });
    const aa = classIdFromRanks(12, 12, false);
    state = analyzerReducer(state, {
      type: 'PAINT_MANUAL',
      actionId,
      classIds: [aa],
      weight: 50,
    });
    const action = state.actions[0];
    expect(action.range).toMatchObject({ kind: 'manual', value: { kind: 'holdem' } });
    const combos =
      action.range.kind === 'manual' && action.range.value.kind === 'holdem'
        ? action.range.value.combos
        : new Float32Array();
    let aaCombos = 0;
    for (let combo = 0; combo < COMBO_COUNT; combo++) {
      if (COMBO_CLASS[combo] === aa) {
        expect(combos[combo]).toBe(50);
        aaCombos++;
      }
    }
    expect(aaCombos).toBe(6);

    const model = analyzerReducer(state, {
      type: 'SET_ACTION_RANGE',
      actionId,
      range: { kind: 'model' },
    });
    expect(model.actions[0].range).toEqual({ kind: 'model' });
  });

  it('edits profiles with normalization and clamps UI values', () => {
    let state = initial();
    state = analyzerReducer(state, {
      type: 'SET_PROFILE_FIELD',
      profileId: 'balanced',
      bucket: 0,
      field: 'fold',
      value: 0.5,
    });
    const facing = state.profiles.balanced.facingFreq[0];
    expect(facing.fold + facing.call + facing.raise).toBeCloseTo(1, 9);

    state = analyzerReducer(state, { type: 'SET_TRUST', trust: 2 });
    expect(state.trust).toBe(1);
    state = analyzerReducer(state, { type: 'SET_TRUST', trust: -1 });
    expect(state.trust).toBe(0);
    state = analyzerReducer(state, { type: 'SET_BRUSH', brush: 250 });
    expect(state.brush).toBe(100);
    state = analyzerReducer(state, { type: 'SET_RANGE_DISPLAY_MODE', mode: 'share' });
    expect(state.ui.rangeDisplayMode).toBe('share');
    state = analyzerReducer(state, { type: 'SET_COVERAGE_METRIC', metric: 'strong' });
    expect(state.ui.coverageMetric).toBe('strong');
    expect(analyzerReducer(state, { type: 'SET_COVERAGE_METRIC', metric: 'twoWay' })).toBe(state);
    state = analyzerReducer(state, { type: 'SET_COVERAGE_METRIC', metric: 'draw' });
    const omaha = analyzerReducer(state, { type: 'SET_VARIANT', variant: 'omaha-hilo' });
    expect(omaha.ui.coverageMetric).toBe('strong');
    expect(
      analyzerReducer(omaha, { type: 'SET_COVERAGE_METRIC', metric: 'twoWay' }).ui.coverageMetric,
    ).toBe('twoWay');
  });

  it('changes seats, profiles, stacks, blinds, button, and fixed hands', () => {
    let state = initial();
    state = analyzerReducer(state, { type: 'SELECT_SEAT', seatId: 1 });
    expect(state.ui.selectedSeatId).toBe(1);
    expect(state.ui.selectedActionId).toBeNull();
    state = analyzerReducer(state, { type: 'SET_PROFILE', seatId: 1, profileId: 'tight' });
    expect(state.seats[1].profileId).toBe('tight');
    state = analyzerReducer(state, { type: 'SET_STACK', seatId: 1, stack: 250 });
    expect(state.seats[1].stack).toBe(250);
    state = analyzerReducer(state, { type: 'SET_BLIND', field: 'bigBlind', value: 50 });
    expect(state.bigBlind).toBe(50);
    expect(
      analyzerReducer(state, { type: 'SET_BLIND', field: 'smallBlind', value: 0 }).smallBlind,
    ).toBe(10);
    state = analyzerReducer(state, { type: 'SET_BUTTON', seatId: 1 });
    expect(state.buttonSeatId).toBe(1);
    const hand = parseCards('Ac Ad') as [number, number];
    state = analyzerReducer(state, { type: 'SET_HERO_HAND', hand });
    expect(state.seats[0].fixedHand).toEqual(hand);
    state = analyzerReducer(state, { type: 'SET_HERO_HAND', hand: null });
    expect(state.seats[0].fixedHand).toBeNull();
  });

  it('resets actions and the whole hand', () => {
    let state = initial();
    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'check',
    });
    state = analyzerReducer(state, { type: 'RESET_ACTIONS' });
    expect(state.actions).toHaveLength(0);
    expect(state.ui.selectedActionId).toBeNull();
    const beforeNonce = state.scenarioNonce;
    state = analyzerReducer(state, { type: 'RESET_HAND' });
    expect(state).toEqual({ ...initial(), scenarioNonce: beforeNonce + 1 });
    expect(state.loadedExample).toBeNull();
  });
});

describe('variant state', () => {
  it('switches to Omaha and seeds ten-handed variant ranges', () => {
    let state = initial();
    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    state = analyzerReducer(state, { type: 'SET_VARIANT', variant: 'omaha-hilo' });
    expect(state.variant).toBe('omaha-hilo');
    expect(state.betting).toBe('pot-limit');
    expect(state.actions).toHaveLength(0);
    expect(state.board.flop).toHaveLength(0);
    expect(state.seats[0].fixedHand).toBeNull();
    expect(variantOf(state, 0)?.entries.length).toBeGreaterThan(0);
    expect(variantOf(state, 0)?.variant).toBe('omaha-hilo');
    expect(state.loadedExample).toBeNull();
    expect(state.scenarioNonce).toBe(1);
    expect(toHandState(state).variant).toBe('omaha-hilo');
  });

  it("trims an over-cap Hold'em table and clamps the button when switching to draw", () => {
    let state = initial();
    for (let i = 0; i < 8; i++) state = analyzerReducer(state, { type: 'ADD_SEAT' });
    state = analyzerReducer(state, { type: 'SET_BUTTON', seatId: 9 });
    expect(state.seats).toHaveLength(10);
    state = analyzerReducer(state, { type: 'SET_VARIANT', variant: 'five-card-draw' });
    expect(state.seats).toHaveLength(5);
    expect(state.buttonSeatId).toBeLessThan(5);
    expect(state.seats.map((seat) => seat.id)).toEqual([0, 1, 2, 3, 4]);
  });

  it('stores variant patterns, ranges, and exact five-card hands', () => {
    let state = initial();
    state = analyzerReducer(state, { type: 'SET_VARIANT', variant: 'five-card-draw' });
    const base = variantOf(state, 0)!;
    state = analyzerReducer(state, {
      type: 'SET_VARIANT_RANGE',
      seatId: 0,
      range: {
        variant: 'five-card-draw',
        entries: [
          ...base.entries,
          { kind: 'pattern', pattern: 'AAK**', shape: '2,1,1,1', weight: 50 },
          { kind: 'pattern', pattern: 'QQ***', weight: 0 },
        ],
      },
    });
    expect(variantOf(state, 0)?.entries).toEqual(
      expect.arrayContaining([
        { kind: 'pattern', pattern: 'AAK**', shape: '2,1,1,1', weight: 50 },
        { kind: 'pattern', pattern: 'QQ***', weight: 0 },
      ]),
    );
    expect(variantOf(state, 0)?.entries.slice(-2)).toEqual([
      { kind: 'pattern', pattern: 'AAK**', shape: '2,1,1,1', weight: 50 },
      { kind: 'pattern', pattern: 'QQ***', weight: 0 },
    ]);
    state = analyzerReducer(state, {
      type: 'SET_HERO_HAND',
      hand: parseCards('As Ad Ks Qh 9c'),
    });
    expect(state.seats[0].fixedHand).toHaveLength(5);
    state = analyzerReducer(state, {
      type: 'ADD_ACTION',
      street: 'draw',
      seatId: 0,
      kind: 'draw',
      draw: { discardCount: 2, discards: parseCards('Qh 9c') },
    });
    expect(state.actions[0].draw?.discardCount).toBe(2);
    expect(state.actions[0].draw?.discards).toHaveLength(2);
  });

  it('tracks fixed-limit and betting-structure settings', () => {
    let state = initial();
    state = analyzerReducer(state, {
      type: 'SET_BETTING_STRUCTURE',
      betting: 'fixed-limit',
    });
    expect(state.betting).toBe('fixed-limit');
    expect(state.fixedLimit).toEqual({ smallBet: 20, bigBet: 40, raiseCap: 4 });
    state = analyzerReducer(state, {
      type: 'SET_FIXED_LIMIT',
      fixedLimit: { smallBet: 10, bigBet: 20, raiseCap: 5 },
    });
    expect(state.fixedLimit).toEqual({ smallBet: 10, bigBet: 20, raiseCap: 5 });
    expect(toHandState(state).fixedLimit).toEqual({ smallBet: 10, bigBet: 20, raiseCap: 5 });
  });
});
