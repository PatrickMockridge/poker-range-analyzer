import type { LegalAction } from '../../engine/hand/types';
import { createDefaultTableConfig, defaultSeatConfig } from '../../sim/defaults';
import {
  appendAction,
  currentActor,
  deriveReplay,
  legalActionsAtNode,
  settleHand,
  startHand,
} from '../../sim/machine';
import { createSession, summaryOf } from '../../sim/session';
import type {
  SimChoice,
  SimHand,
  SimHandSummary,
  SimSession,
  SimTableConfig,
} from '../../sim/types';

/** A two-seat table with AI-only defaults, optionally overridden. */
export function simTable(overrides: Partial<SimTableConfig> = {}): SimTableConfig {
  const base = createDefaultTableConfig(2);
  return {
    ...base,
    heroSeatId: null,
    autoPlayHero: true,
    seats: [defaultSeatConfig(0, null, 1000), defaultSeatConfig(1, null, 1000)],
    ...overrides,
  };
}

/** A dealt two-seat session. */
export function simSession(overrides: Partial<SimTableConfig> = {}): SimSession {
  return createSession(simTable(overrides));
}

/** A dealt session where seat 0 is the waiting hero. */
export function heroSession(): SimSession {
  return createSession(simTable({ heroSeatId: 0, autoPlayHero: false }));
}

/** A dealt five-card-draw session. */
export function drawSession(): SimSession {
  return createSession(
    simTable({
      variant: 'five-card-draw',
      betting: 'fixed-limit',
      heroSeatId: 0,
      autoPlayHero: false,
    }),
  );
}

/** Deterministic simple policy used to finish hands in tests. */
export function simpleChoice(hand: SimHand): SimChoice {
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

/** Play the current hand to a settled result. */
export function settleSession(session: SimSession): SimSession {
  let hand = session.hand!;
  for (let step = 0; step < 200 && hand.phase !== 'complete'; step++) {
    if (hand.phase === 'all-in-runout') break;
    const next = appendAction(hand, simpleChoice(hand));
    if (!next.ok) throw next.error;
    hand = next.hand;
  }
  const result = settleHand({ ...hand, phase: 'complete' });
  return {
    ...session,
    hand: { ...hand, phase: 'complete', result },
    seats: session.seats.map((seat, id) => ({
      ...seat,
      stack: result.finalStacks[id] ?? seat.stack,
    })),
  };
}

/** A settled session with a completed hand. */
export function settledSession(): SimSession {
  return settleSession(simSession());
}

/** A stored summary for history tests. */
export function simSummary(overrides: Partial<SimHandSummary> = {}): SimHandSummary {
  const settled = settledSession();
  return { ...summaryOf(settled.hand!, 'session-test', 1_700_000_000_000), ...overrides };
}

/** A hand and its replay. */
export function handAndReplay(session: SimSession = simSession()): {
  hand: SimHand;
  replay: ReturnType<typeof deriveReplay>['replay'];
} {
  const hand = session.hand!;
  return { hand, replay: deriveReplay(hand).replay };
}

export { startHand };
