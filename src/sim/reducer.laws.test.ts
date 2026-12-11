// @spec S-REDUCE S-DET P-TERM
import { describe, expect, it } from 'vitest';
import type { LegalAction } from '../engine/hand/types';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import { appendAction, currentActor, deriveReplay, legalActionsAtNode } from './machine';
import { simReducer } from './reducer';
import { createInitialSimState, createSession } from './session';
import type { SimChoice, SimEnv, SimHand, SimSession, SimTableConfig } from './types';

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

function readyToSettle(session: SimSession): SimSession {
  let hand = session.hand!;
  for (let step = 0; step < 100 && hand.phase !== 'complete'; step++) {
    if (hand.phase === 'all-in-runout') break;
    const next = appendAction(hand, simpleChoice(hand));
    if (!next.ok) throw next.error;
    hand = next.hand;
  }
  return { ...session, hand: { ...hand, phase: 'complete' } };
}

const env: SimEnv = { now: () => 555, newSessionId: () => 'session-fixed' };

describe('simulator reducer laws', () => {
  it('starts on the setup screen with no hand', () => {
    const state = createInitialSimState();
    expect(state.hand).toBeNull();
    expect(state.error).toBeNull();
  });

  it('S-REDUCE gates actions on a dealt hand and preserves it on failure', () => {
    const initial = createInitialSimState();
    expect(simReducer(initial, { type: 'APPLY_ACTION', choice: { kind: 'fold' } }).error).toBe(
      'Deal a hand first.',
    );

    const state = createSession(table());
    const before = structuredClone(state.hand!);
    const rejected = simReducer(state, {
      type: 'APPLY_ACTION',
      choice: { kind: 'bet', amount: 99999 },
    });
    expect(rejected.error).toMatch(/not legal/i);
    expect(rejected.hand).toEqual(before);
  });

  it('S-REDUCE settles once and records history with the injected clock', () => {
    const ready = readyToSettle(createSession(table()));
    const settled = simReducer(ready, { type: 'SETTLE' }, env);
    expect(settled.hand?.result).not.toBeNull();
    expect(settled.history).toHaveLength(1);
    expect(settled.history[0].savedAt).toBe(555);
    expect(settled.error).toBeNull();

    const again = simReducer({ ...settled, error: 'keep' }, { type: 'SETTLE' }, env);
    expect(again.history).toHaveLength(1);
    expect(again.error).toBe('keep');
  });

  it('S-REDUCE refuses the next hand until the current one is settled', () => {
    const state = createSession(table());
    const next = simReducer(state, { type: 'NEXT_HAND' });
    expect(next.error).toBe('Settle the current hand before dealing the next one.');
    expect(next.handNumber).toBe(state.handNumber);
  });

  it('S-DET starts a session from the injected environment', () => {
    const state = simReducer(
      createInitialSimState(),
      { type: 'START_SESSION', config: table() },
      env,
    );
    expect(state.sessionId).toBe('session-fixed');
    expect(state.hand).not.toBeNull();
    expect(state.error).toBeNull();
  });

  it('reports an invalid table without dealing a hand', () => {
    const invalid = table({ seats: [defaultSeatConfig(0, null)] });
    const state = simReducer(
      createInitialSimState(),
      { type: 'START_SESSION', config: invalid },
      env,
    );
    expect(state.hand).toBeNull();
    expect(state.error).toContain('2 to 10');
  });

  it('keeps config toggles working before and after a hand is dealt', () => {
    let state = createInitialSimState();
    state = simReducer(state, { type: 'SET_AUTO_PLAY', value: true });
    state = simReducer(state, { type: 'SET_PRECISION', precision: 'fast' });
    expect(state.config.autoPlayHero).toBe(true);
    expect(state.config.precision).toBe('fast');

    const dealt = simReducer(state, { type: 'START_SESSION', config: state.config }, env);
    const toggled = simReducer(dealt, { type: 'SET_AUTO_PLAY', value: false });
    expect(toggled.config.autoPlayHero).toBe(false);
    expect(toggled.hand?.table.autoPlayHero).toBe(false);
    expect(simReducer(toggled, { type: 'SET_SPEED', speedMs: 250 }).config.speedMs).toBe(250);
    expect(simReducer(toggled, { type: 'SET_SHOW_HANDS', value: true }).showHands).toBe(true);
    expect(simReducer(toggled, { type: 'SET_HISTORY_OPEN', value: true }).historyOpen).toBe(true);
    expect(simReducer(toggled, { type: 'SET_INCOGNITO', value: true }).incognito).toBe(true);
    expect(simReducer(toggled, { type: 'SET_ERROR', message: 'x' }).error).toBe('x');
  });

  it('skips history in incognito mode', () => {
    const ready = readyToSettle(createSession(table()));
    const settled = simReducer({ ...ready, incognito: true }, { type: 'SETTLE' }, env);
    expect(settled.hand?.result).not.toBeNull();
    expect(settled.history).toHaveLength(0);
  });

  it('P-TERM treats a second settle as identity', () => {
    const ready = readyToSettle(createSession(table()));
    const settled = simReducer(ready, { type: 'SETTLE' }, env);
    expect(simReducer(settled, { type: 'SETTLE' }, env)).toBe(settled);
  });
});
