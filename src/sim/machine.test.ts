import { describe, expect, it } from 'vitest';
import { parseCards } from '../engine/cards';
import type { BoardState, LegalAction } from '../engine/hand/types';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import {
  appendAction,
  currentActor,
  deriveReplay,
  legalActionsAtNode,
  settleHand,
  startHand,
  toHandState,
} from './machine';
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
    heroSeatId: null,
    autoPlayHero: true,
    seats: Array.from({ length: seatCount }, (_, index) => defaultSeatConfig(index, null)),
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
  if (legal.some((action) => action.kind === 'draw')) {
    return { kind: 'draw', discards: [] };
  }
  if (legal.some((action) => action.kind === 'check')) return { kind: 'check' };
  const call = legal.find((action) => action.kind === 'call');
  if (call && call.kind === 'call') return { kind: 'call', amount: call.amount };
  return { kind: 'fold' };
}

function playToEnd(hand: SimHand): SimHand {
  let current = hand;
  for (let step = 0; step < 200; step++) {
    if (current.phase === 'complete') {
      return { ...current, result: settleHand(current) };
    }
    if (current.phase === 'all-in-runout') {
      return { ...current, phase: 'complete', result: settleHand(current) };
    }
    const next = appendAction(current, simpleChoice(current));
    if (!next.ok) throw next.error;
    current = next.hand;
  }
  throw new Error('Hand did not finish');
}

describe('simulator machine', () => {
  it('plays deterministic check-down hands to settlement in every format', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      const table = makeTable(variant, variant === 'five-card-draw' ? 5 : 4, { seed: 1234 });
      const hand = startHand(table, runtimeSeats(table), 0, 1);
      const finished = playToEnd(hand);
      expect(finished.result).not.toBeNull();
      const result = finished.result!;
      expect(result.reason).toBe('showdown');
      expect(result.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(
        finished.seats.reduce((sum, seat) => sum + seat.stack, 0),
      );
      expect(result.pot).toBeGreaterThan(0);
      expect(result.winners.length).toBeGreaterThan(0);
    }
  });

  it('runs out the board and settles a preflop all-in', () => {
    const table = makeTable('holdem', 2, { seed: 99 });
    const hand = startHand(table, runtimeSeats(table, [20, 20]), 0, 1);
    const finished = playToEnd(hand);
    expect(finished.result?.reason).toBe('showdown');
    expect(finished.result?.showdown).toHaveLength(2);
    expect(finished.result?.pot).toBe(40);
    expect(finished.result?.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(40);
  });

  it('lets all-in draw seats complete the draw round before settling', () => {
    const table = makeTable('five-card-draw', 2, { seed: 7 });
    const hand = startHand(table, runtimeSeats(table, [10, 20]), 0, 1);
    expect(hand.phase).toBe('acting');
    const first = appendAction(hand, simpleChoice(hand));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.hand.actions[0].street).toBe('draw');
    const second = appendAction(first.hand, simpleChoice(first.hand));
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.hand.phase).toBe('complete');
    const result = settleHand(second.hand);
    expect(result.reason).toBe('showdown');
    expect(result.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(30);
  });

  it('rejects an action that is not legal at the current node', () => {
    const table = makeTable('holdem', 2, { seed: 5 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const result = appendAction(hand, { kind: 'bet', amount: 5000 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('ILLEGAL_ACTION');
  });

  it('keeps reveal and public views separate', () => {
    const table = makeTable('holdem', 2, { seed: 11 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const full = toHandState(hand);
    const publicView = toHandState(hand, {
      revealSeatIds: new Set([0]),
      drawDetailSeatIds: new Set([0]),
      board: 'full',
    });
    expect(full.seats[0].fixedHand).toBeDefined();
    expect(full.seats[1].fixedHand).toBeDefined();
    expect(publicView.seats[0].fixedHand).toBeDefined();
    expect(publicView.seats[1].fixedHand).toBeUndefined();
  });

  it('awards the pot to the last live seat after a fold', () => {
    const table = makeTable('holdem', 2, { seed: 3 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const folded = appendAction(hand, { kind: 'fold' });
    expect(folded.ok).toBe(true);
    if (!folded.ok) return;
    expect(folded.hand.phase).toBe('complete');
    const result = settleHand(folded.hand);
    expect(result.reason).toBe('fold');
    expect(result.winners).toEqual([1]);
    expect(result.net[1]).toBe(10);
    expect(result.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(2000);
  });

  it('settles an Omaha preflop fold without needing a board', () => {
    const table = makeTable('omaha-hilo', 2, { seed: 4 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const folded = appendAction(hand, { kind: 'fold' });
    expect(folded.ok).toBe(true);
    if (!folded.ok) return;
    const result = settleHand(folded.hand);
    expect(result.reason).toBe('fold');
    expect(result.winners).toEqual([1]);
    expect(result.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(2000);
  });

  it('settles unequal all-ins with main and side pots', () => {
    const table = makeTable('holdem', 3, { seed: 21 });
    const hand = startHand(table, runtimeSeats(table, [100, 50, 100]), 0, 1);
    const choices: SimChoice[] = [
      { kind: 'raise', raiseTo: 100 },
      { kind: 'call', amount: 40 },
      { kind: 'call', amount: 80 },
    ];
    let current = hand;
    for (const choice of choices) {
      const next = appendAction(current, choice);
      expect(next.ok).toBe(true);
      if (!next.ok) return;
      current = next.hand;
    }
    expect(current.phase).toBe('all-in-runout');
    const result = settleHand(current);
    expect(result.reason).toBe('showdown');
    expect(result.layers).toEqual([
      { amount: 150, eligibleSeatIds: [0, 1, 2] },
      { amount: 100, eligibleSeatIds: [0, 2] },
    ]);
    expect(result.pot).toBe(250);
    expect(result.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(250);
  });

  it('splits and quarters an Omaha Hi-Lo showdown', () => {
    const table = makeTable('omaha-hilo', 3, { seed: 31 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const board: BoardState = {
      flop: parseCards('2c 3d 4h'),
      turn: parseCards('8s')[0],
      river: parseCards('Kc')[0],
    };
    const hole = [parseCards('As 5d 6c 7c'), parseCards('Ac 5h 9d Td'), parseCards('Kd Kh Qs Js')];
    const prepared: SimHand = {
      ...hand,
      deal: { ...hand.deal, board, holeCards: hole },
      currentHoleCards: hole.map((cards) => cards.slice()),
    };
    const choices: SimChoice[] = [
      { kind: 'call', amount: 20 },
      { kind: 'call', amount: 10 },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
      { kind: 'check' },
    ];
    let current = prepared;
    for (const choice of choices) {
      const next = appendAction(current, choice);
      expect(next.ok).toBe(true);
      if (!next.ok) return;
      current = next.hand;
    }
    const result = settleHand(current);
    expect(result.reason).toBe('showdown');
    expect(result.pot).toBe(60);
    expect(result.shares).toEqual([45, 15, 0]);
    expect(result.layerResults[0].highWinners).toEqual([0]);
    expect(result.layerResults[0].lowWinners).toEqual([0, 1]);
    expect(result.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(3000);
  });
});
