// @spec S-CTRL S-DET
import { describe, expect, it } from 'vitest';
import type { ActionRecord } from '../engine/hand/types';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import { fallbackChoice, mixSeed, planSimStep } from './controller';
import { deriveReplay, startHand } from './machine';
import { createSession } from './session';
import type { SimSession, SimTableConfig } from './types';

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

function dealt(overrides: Partial<SimTableConfig> = {}): SimSession {
  return createSession(table(overrides));
}

describe('simulator controller plan', () => {
  it('waits without a hand or after an error', () => {
    expect(planSimStep({ ...dealt(), hand: null })).toEqual({ kind: 'wait' });
    expect(planSimStep({ ...dealt(), error: 'stop' })).toEqual({ kind: 'wait' });
  });

  it('reifies a replay error', () => {
    const session = dealt();
    const bad: ActionRecord = {
      id: 1,
      street: 'preflop',
      seatId: 0,
      kind: 'check',
      amount: 0,
      range: { kind: 'carry' },
    };
    const hand = { ...session.hand!, actions: [bad] };
    expect(deriveReplay(hand).errors.length).toBeGreaterThan(0);
    expect(planSimStep({ ...session, hand })).toEqual({
      kind: 'error',
      message: deriveReplay(hand).errors[0].message,
    });
  });

  it('reveals all-in streets in order and settles after the river', () => {
    const session = dealt();
    const hand = { ...session.hand!, phase: 'all-in-runout' as const };
    expect(planSimStep({ ...session, hand: { ...hand, revealedBoardCount: 0 } })).toMatchObject({
      kind: 'dispatch',
      action: { type: 'REVEAL_STREET' },
    });
    expect(planSimStep({ ...session, hand: { ...hand, revealedBoardCount: 3 } })).toMatchObject({
      kind: 'dispatch',
      action: { type: 'REVEAL_STREET' },
    });
    expect(planSimStep({ ...session, hand: { ...hand, revealedBoardCount: 5 } })).toMatchObject({
      kind: 'dispatch',
      action: { type: 'SETTLE' },
    });
  });

  it('settles a completed hand once, then waits', () => {
    const session = dealt();
    const hand = { ...session.hand!, phase: 'complete' as const, result: null };
    expect(planSimStep({ ...session, hand })).toMatchObject({
      kind: 'dispatch',
      delayMs: 120,
      action: { type: 'SETTLE' },
    });
    const result = {
      reason: 'fold' as const,
      winners: [1],
      shares: [0, 20],
      returns: [0, 0],
      net: [-10, 10],
      finalStacks: [990, 1010],
      pot: 20,
      grossPot: 20,
      layers: [],
      layerResults: [],
    };
    expect(planSimStep({ ...session, hand: { ...hand, result } })).toEqual({ kind: 'wait' });
  });

  it('waits for a hero turn unless auto-play is enabled', () => {
    const waiting = dealt({ heroSeatId: 0, autoPlayHero: false });
    expect(waiting.hand?.phase).toBe('awaiting-hero');
    expect(planSimStep(waiting)).toEqual({ kind: 'wait' });

    const auto = dealt({ heroSeatId: 0, autoPlayHero: true });
    const plan = planSimStep(auto);
    expect(plan.kind).toBe('decide');
    if (plan.kind === 'decide') {
      expect(plan.actor).toBe(auto.hand?.table.heroSeatId);
      expect(plan.delayMs).toBe(Math.max(120, auto.config.speedMs));
    }
  });

  it('plans deterministic NPC decisions from hand state only', () => {
    const session = dealt({ seed: 123 });
    const first = planSimStep(session);
    const second = planSimStep(session);
    expect(second).toEqual(first);
    expect(first.kind).toBe('decide');
    if (first.kind === 'decide') {
      expect(first.seed).toBe(mixSeed(first.hand.handSeed, first.hand.actions.length, first.actor));
    }
  });

  it('falls back to a legal action when a decision cannot be made', () => {
    const session = dealt();
    const hand = session.hand!;
    const replay = deriveReplay(hand).replay;
    const choice = fallbackChoice(hand, replay, 0);
    expect(choice).not.toBeNull();
    expect(['check', 'call', 'draw', 'fold', 'bet', 'raise']).toContain(choice!.kind);
  });

  it('is deterministic for the same seed across independent deals', () => {
    const a = planSimStep(dealt({ seed: 777 }));
    const b = planSimStep(dealt({ seed: 777 }));
    expect(b).toEqual(a);
    const fresh = startHand(table({ seed: 777 }), dealt({ seed: 777 }).seats, 0, 1);
    expect(fresh.deal.holeCards).toEqual(dealt({ seed: 777 }).hand!.deal.holeCards);
  });
});
