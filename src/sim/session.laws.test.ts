// @spec S-BUTTON S-HISTORY S-CHIPS S-DET
import { describe, expect, it } from 'vitest';
import type { LegalAction } from '../engine/hand/types';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import {
  appendAction,
  currentActor,
  deriveReplay,
  legalActionsAtNode,
  settleHand,
} from './machine';
import {
  SIM_HISTORY_CAP,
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
  if (legal.some((action) => action.kind === 'draw')) return { kind: 'draw', discards: [] };
  if (legal.some((action) => action.kind === 'check')) return { kind: 'check' };
  const call = legal.find((action) => action.kind === 'call');
  if (call && call.kind === 'call') return { kind: 'call', amount: call.amount };
  return { kind: 'fold' };
}

function settled(session: SimSession): SimSession {
  let hand = session.hand!;
  for (let step = 0; step < 100 && hand.phase !== 'complete'; step++) {
    if (hand.phase === 'all-in-runout') break;
    const next = appendAction(hand, simpleChoice(hand));
    if (!next.ok) throw next.error;
    hand = next.hand;
  }
  const result = settleHand({ ...hand, phase: 'complete' });
  return { ...session, hand: { ...hand, phase: 'complete', result } };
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

describe('simulator session laws', () => {
  it('S-BUTTON validates config and rotates the button only after settlement', () => {
    expect(validateTableConfig(table()).length).toBe(0);
    expect(
      validateTableConfig(
        table({
          variant: 'five-card-draw',
          seats: Array.from({ length: 6 }, (_, index) => defaultSeatConfig(index, null)),
        }),
      ).join(' '),
    ).toContain('2 to 5');
    expect(
      validateTableConfig(
        table({ seats: Array.from({ length: 11 }, (_, index) => defaultSeatConfig(index, null)) }),
      ).length,
    ).toBeGreaterThan(0);
    expect(validateTableConfig(table({ smallBlind: 0 })).length).toBeGreaterThan(0);
    expect(validateTableConfig(table({ bigBlind: 5 })).length).toBeGreaterThan(0);
    expect(validateTableConfig(table({ seed: 1.5 })).length).toBeGreaterThan(0);

    const session = createSession(table());
    const refused = nextHand(session);
    expect(refused.error).toBe('Settle the current hand before dealing the next one.');

    let rotated = settled(session);
    for (let hand = 2; hand <= 5; hand++) {
      rotated = nextHand(rotated);
      expect(rotated.handNumber).toBe(hand);
      expect(rotated.buttonSeatId).toBe((hand - 1) % 2);
      rotated = settled(rotated);
    }
  });

  it('S-CHIPS carries stacks and rebuys a busted seat to its starting stack', () => {
    const session = createSession(table());
    const withStacks = applyResultStacks(session, settled(session).hand!);
    expect(withStacks.seats.reduce((sum, seat) => sum + seat.stack, 0)).toBe(2000);
    const busted = {
      ...session.hand!,
      phase: 'complete' as const,
      result: { ...settled(session).hand!.result!, finalStacks: [0, 2000] },
    };
    const rebought = applyResultStacks(session, busted);
    expect(rebought.seats[0].stack).toBe(1000);
    expect(rebought.seats[1].stack).toBe(2000);
  });

  it('S-HISTORY caps, dedupes, orders newest first, and round-trips ranges', () => {
    const storage = new MemoryStorage();
    const session = createSession(table());
    const hand = settled(session).hand!;
    const summary = summaryOf(hand, 'session-a', 123);
    expect(summary.savedAt).toBe(123);

    let history = appendHistory([], summary);
    history = appendHistory(history, { ...summary, id: 'second' });
    expect(history.map((entry) => entry.id)).toEqual(['second', summary.id]);
    history = appendHistory(history, summary);
    expect(history).toHaveLength(2);

    for (let index = 0; index < SIM_HISTORY_CAP + 5; index++) {
      history = appendHistory(history, { ...summary, id: `extra-${index}` });
    }
    expect(history).toHaveLength(SIM_HISTORY_CAP);
    expect(history[0].id).toBe(`extra-${SIM_HISTORY_CAP + 4}`);

    saveHistory(history, storage);
    const loaded = loadHistory(storage);
    expect(loaded).toHaveLength(SIM_HISTORY_CAP);
    expect(loaded[0].seats[0].range.variant).toBe('holdem');
    if (loaded[0].seats[0].range.variant === 'holdem') {
      expect(loaded[0].seats[0].range.weights).toBeInstanceOf(Uint8Array);
    }
  });

  it('S-DET uses the injected environment for ids and saved times', () => {
    const env: SimEnv = { now: () => 999, newSessionId: () => 'session-fixed' };
    const session = createSession(table(), [], env);
    expect(session.sessionId).toBe('session-fixed');
    const hand = settled({ ...session, hand: session.hand! }).hand!;
    expect(summaryOf(hand, 'session-fixed', env.now()).savedAt).toBe(999);
  });
});
