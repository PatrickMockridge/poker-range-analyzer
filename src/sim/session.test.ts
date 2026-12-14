import { describe, expect, it } from 'vitest';
import type { LegalAction } from '../engine/hand/types';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import {
  appendAction,
  currentActor,
  deriveReplay,
  legalActionsAtNode,
  settleHand,
  startHand,
} from './machine';
import { simReducer } from './reducer';
import {
  SIM_HISTORY_CAP,
  SIM_HISTORY_KEY,
  appendHistory,
  applyResultStacks,
  createSession,
  loadHistory,
  nextHand,
  saveHistory,
  summaryOf,
  validateTableConfig,
  type StorageLike,
} from './session';
import type { SimChoice, SimHand, SimTableConfig } from './types';

function table(overrides: Partial<SimTableConfig> = {}): SimTableConfig {
  const base = createDefaultTableConfig(2);
  return {
    ...base,
    heroSeatId: null,
    autoPlayHero: true,
    seats: [defaultSeatConfig(0, null, 1000), defaultSeatConfig(1, null, 1000)],
    ...overrides,
  };
}

function simpleChoice(hand: SimHand): SimChoice {
  const { replay, errors } = deriveReplay(hand);
  if (errors.length > 0) throw new Error(errors[0].message);
  const actor = currentActor(hand, replay);
  if (actor === null) throw new Error('No actor');
  const legal: LegalAction[] = legalActionsAtNode(hand, replay, actor);
  if (legal.some((action) => action.kind === 'check')) return { kind: 'check' };
  const call = legal.find((action) => action.kind === 'call');
  if (call && call.kind === 'call') return { kind: 'call', amount: call.amount };
  return { kind: 'fold' };
}

function finish(hand: SimHand): SimHand {
  let current = hand;
  for (let step = 0; step < 100; step++) {
    if (current.phase === 'complete') return { ...current, result: settleHand(current) };
    if (current.phase === 'all-in-runout') {
      return { ...current, phase: 'complete', result: settleHand(current) };
    }
    const next = appendAction(current, simpleChoice(current));
    if (!next.ok) throw next.error;
    current = next.hand;
  }
  throw new Error('hand did not finish');
}

class MemoryStorage implements StorageLike {
  values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
}

describe('simulator session', () => {
  it('validates seat counts, including the draw cap', () => {
    const draw = table({
      variant: 'five-card-draw',
      seats: Array.from({ length: 6 }, (_, index) => defaultSeatConfig(index, null)),
    });
    expect(validateTableConfig(draw).join(' ')).toContain('2 to 5');
    expect(validateTableConfig(table()).length).toBe(0);
  });

  it('carries stacks, auto-rebuys busted seats, and rotates the button', () => {
    const session = createSession(table());
    expect(session.hand).not.toBeNull();
    if (!session.hand) return;
    const settled = finish(session.hand);
    const withStacks = applyResultStacks(session, settled);
    expect(withStacks.seats.reduce((sum, seat) => sum + seat.stack, 0)).toBe(2000);
    const busted = {
      ...settled,
      result: { ...settled.result!, finalStacks: [0, 2000] },
    };
    const rebought = applyResultStacks(session, busted);
    expect(rebought.seats[0].stack).toBe(1000);
    expect(rebought.seats[1].stack).toBe(2000);
    const next = nextHand({ ...withStacks, hand: settled });
    expect(next.handNumber).toBe(2);
    expect(next.buttonSeatId).toBe(1);
    expect(next.hand?.handNumber).toBe(2);
  });

  it('round-trips history, caps it, and ignores corrupt data', () => {
    const storage = new MemoryStorage();
    const session = createSession(table());
    if (!session.hand) throw new Error('missing hand');
    const hand = { ...finish(session.hand) };
    const summary = summaryOf(hand);
    let history = appendHistory([], summary);
    for (let index = 0; index < SIM_HISTORY_CAP + 5; index++) {
      history = appendHistory(history, { ...summary, id: `sim-extra-${index}` });
    }
    expect(history).toHaveLength(SIM_HISTORY_CAP);
    saveHistory(history, storage);
    const loaded = loadHistory(storage);
    expect(loaded).toHaveLength(SIM_HISTORY_CAP);
    expect(loaded[0].seats[0].range.variant).toBe('holdem');
    if (loaded[0].seats[0].range.variant === 'holdem') {
      expect(loaded[0].seats[0].range.weights).toBeInstanceOf(Uint8Array);
    }
    storage.setItem(SIM_HISTORY_KEY, '{not json');
    expect(loadHistory(storage)).toEqual([]);
    storage.setItem(SIM_HISTORY_KEY, JSON.stringify([{ id: 'bad' }]));
    expect(loadHistory(storage)).toEqual([]);
  });

  it('toggles hero auto-play in the reducer and recalculates the phase', () => {
    const config = table({ heroSeatId: 0, autoPlayHero: false });
    let state = createSession(config);
    expect(state.hand?.phase).toBe('awaiting-hero');
    state = simReducer(state, { type: 'SET_AUTO_PLAY', value: true });
    expect(state.config.autoPlayHero).toBe(true);
    expect(state.hand?.table.autoPlayHero).toBe(true);
    expect(state.hand?.phase).toBe('acting');
  });

  it('settles, records history, and deals the next hand through the reducer', () => {
    let state = createSession(table());
    if (!state.hand) throw new Error('missing hand');
    let hand = state.hand;
    for (let step = 0; step < 100 && hand.phase !== 'complete'; step++) {
      if (hand.phase === 'all-in-runout') break;
      const next = appendAction(hand, simpleChoice(hand));
      if (!next.ok) throw next.error;
      hand = next.hand;
    }
    state = { ...state, hand: hand.phase === 'complete' ? hand : { ...hand, phase: 'complete' } };
    state = simReducer(state, { type: 'SETTLE' });
    expect(state.hand?.result).not.toBeNull();
    expect(state.history).toHaveLength(1);
    expect(state.history[0].id).toMatch(/^sim-/);
    const previous = state.handNumber;
    state = simReducer(state, { type: 'NEXT_HAND' });
    expect(state.handNumber).toBe(previous + 1);
    expect(state.hand?.result).toBeNull();
    state = simReducer(state, { type: 'CLEAR_HISTORY' });
    expect(state.history).toEqual([]);
  });

  it('keeps a dealt hand deterministic for a fixed seed', () => {
    const config = table({ seed: 4242 });
    const first = startHand(config, createSession(config).seats, 0, 1);
    const second = startHand(config, createSession(config).seats, 0, 1);
    expect(second.deal.holeCards).toEqual(first.deal.holeCards);
    expect(second.deal.board).toEqual(first.deal.board);
  });
});
