import { describe, expect, it } from 'vitest';
import type { LegalAction } from '../engine/hand/types';
import { compileScenario } from '../examples/scenario';
import { toHandState } from '../state/analyzerReducer';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import {
  appendAction,
  currentActor,
  deriveReplay,
  legalActionsAtNode,
  settleHand,
  startHand,
} from './machine';
import { buildReviewScenario } from './review';
import { summaryOf } from './session';
import type { SimChoice, SimHand, SimSeatRuntime, SimTableConfig } from './types';

function makeTable(
  variant: SimTableConfig['variant'],
  seatCount: number,
  overrides: Partial<SimTableConfig> = {},
): SimTableConfig {
  const base = createDefaultTableConfig(seatCount);
  return {
    ...base,
    variant,
    betting:
      variant === 'omaha-hilo'
        ? 'pot-limit'
        : variant === 'five-card-draw'
          ? 'fixed-limit'
          : 'no-limit',
    heroSeatId: 0,
    autoPlayHero: true,
    seats: Array.from({ length: seatCount }, (_, index) => defaultSeatConfig(index, 0)),
    ...overrides,
  };
}

function runtimeSeats(table: SimTableConfig, stacks?: number[]): SimSeatRuntime[] {
  return table.seats.map((seat, id) => ({
    ...seat,
    id,
    stack: stacks?.[id] ?? seat.startingStack,
  }));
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

function finished(hand: SimHand): SimHand {
  let current = hand;
  for (let step = 0; step < 200; step++) {
    if (current.phase === 'complete' || current.phase === 'all-in-runout') {
      return { ...current, phase: 'complete', result: settleHand(current) };
    }
    const next = appendAction(current, simpleChoice(current));
    if (!next.ok) throw next.error;
    current = next.hand;
  }
  throw new Error('hand did not finish');
}

describe('simulated hand review', () => {
  it('compiles hidden and revealed reviews for every format', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      const table = makeTable(variant, variant === 'five-card-draw' ? 3 : 3, { seed: 777 });
      const hand = finished(startHand(table, runtimeSeats(table), 0, 1));
      const summary = summaryOf(hand);
      const hidden = buildReviewScenario(summary, { revealOpponents: false });
      const revealed = buildReviewScenario(summary, { revealOpponents: true });
      expect(hidden.id).toBe(summary.id);
      expect(hidden.focus?.actionIndex).toBe(summary.actions.length);
      expect(hidden.seats[0].holeCards).toBeDefined();
      expect(hidden.seats[1].holeCards).toBeUndefined();
      expect(hidden.seats[1].revealedHoleCards).toBeUndefined();
      expect(revealed.seats[1].holeCards).toBeUndefined();
      expect(revealed.seats[1].revealedHoleCards).toBeDefined();
      if (variant === 'five-card-draw') {
        expect(hidden.board).toBeUndefined();
      }
      for (const definition of [hidden, revealed]) {
        const result = compileScenario(definition);
        expect(result.errors).toEqual([]);
        expect(result.state).not.toBeNull();
        if (!result.state) continue;
        const npc = result.state.seats[1];
        expect(npc.fixedHand).toBeNull();
        expect(toHandState(result.state).seats[1].fixedHand).toBeUndefined();
        if (definition === revealed) expect(npc.revealedHand).not.toBeNull();
        else expect(npc.revealedHand).toBeNull();
      }
    }
  });

  it('reviews an all-in draw hand after the draw round', () => {
    const table = makeTable('five-card-draw', 2, { seed: 15 });
    const hand = finished(startHand(table, runtimeSeats(table, [10, 20]), 0, 1));
    const summary = summaryOf(hand);
    expect(summary.actions.some((action) => action.kind === 'draw')).toBe(true);
    const scenario = buildReviewScenario(summary, { revealOpponents: false });
    expect(scenario.board).toBeUndefined();
    const result = compileScenario(scenario);
    expect(result.errors).toEqual([]);
    expect(result.state).not.toBeNull();
  });

  it('reviews an all-in runout with the full board and no extra actions', () => {
    const table = makeTable('holdem', 2, { seed: 12 });
    const hand = finished(startHand(table, runtimeSeats(table, [20, 20]), 0, 1));
    const summary = summaryOf(hand);
    expect(summary.result.reason).toBe('showdown');
    const scenario = buildReviewScenario(summary, { revealOpponents: false });
    expect(scenario.board?.flop?.split(' ')).toHaveLength(3);
    expect(scenario.board?.turn).toBeDefined();
    expect(scenario.board?.river).toBeDefined();
    expect(scenario.actions.length).toBeLessThan(4);
    const result = compileScenario(scenario);
    expect(result.errors).toEqual([]);
    expect(result.state).not.toBeNull();
  });
});
