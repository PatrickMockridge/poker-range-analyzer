// @spec S-REDUCE S-PHASE S-CARDS S-CHIPS S-DET
import { describe, expect, it } from 'vitest';
import type { LegalAction } from '../engine/hand/types';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import {
  appendAction,
  currentActor,
  deriveReplay,
  legalActionsAtNode,
  refreshHand,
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
  if (legal.some((action) => action.kind === 'draw')) return { kind: 'draw', discards: [] };
  if (legal.some((action) => action.kind === 'check')) return { kind: 'check' };
  const call = legal.find((action) => action.kind === 'call');
  if (call && call.kind === 'call') return { kind: 'call', amount: call.amount };
  return { kind: 'fold' };
}

function playToEnd(hand: SimHand): { hand: SimHand; phases: SimHand['phase'][] } {
  const phases: SimHand['phase'][] = [];
  let current = hand;
  for (let step = 0; step < 300; step++) {
    phases.push(current.phase);
    if (current.phase === 'complete') {
      return { hand: { ...current, result: settleHand(current) }, phases };
    }
    if (current.phase === 'all-in-runout') {
      return {
        hand: { ...current, phase: 'complete', result: settleHand(current) },
        phases,
      };
    }
    const next = appendAction(current, simpleChoice(current));
    if (!next.ok) throw next.error;
    current = next.hand;
  }
  throw new Error('Hand did not finish');
}

function collectCards(hand: SimHand): { dealt: number[]; replacements: number[] } {
  const replacements: number[] = [];
  for (const draw of hand.draws) {
    for (const discard of draw.discards) {
      expect(hand.deal.holeCards[draw.seatId]).toContain(discard);
    }
    replacements.push(...draw.replacements);
  }
  const dealt = [
    ...hand.deal.holeCards.flat(),
    ...hand.deal.board.flop,
    ...(hand.deal.board.turn !== null ? [hand.deal.board.turn] : []),
    ...(hand.deal.board.river !== null ? [hand.deal.board.river] : []),
    ...replacements,
  ];
  return { dealt, replacements };
}

describe('simulator machine laws', () => {
  it('S-CARDS deals a permutation and keeps every card unique', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      for (const seatCount of variant === 'five-card-draw' ? [2, 5] : [2, 6]) {
        for (let seed = 1; seed <= 3; seed++) {
          const table = makeTable(variant, seatCount, { seed });
          const hand = startHand(table, runtimeSeats(table), 0, seed);
          expect([...hand.deal.deck].sort((a, b) => a - b)).toEqual(
            Array.from({ length: 52 }, (_, card) => card),
          );
          const finished = playToEnd(hand).hand;
          const { dealt, replacements } = collectCards(finished);
          expect(new Set(dealt).size).toBe(dealt.length);
          expect(new Set(replacements).size).toBe(replacements.length);
          for (const cards of finished.currentHoleCards) {
            expect(new Set(cards).size).toBe(cards.length);
            expect(cards).toHaveLength(variant === 'holdem' ? 2 : variant === 'omaha-hilo' ? 4 : 5);
          }
        }
      }
    }
  });

  it('S-CHIPS conserves chips and accounts for shares and returns', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      for (let seed = 1; seed <= 5; seed++) {
        const table = makeTable(variant, variant === 'five-card-draw' ? 5 : 4, { seed });
        const hand = startHand(table, runtimeSeats(table), 0, seed);
        const finished = playToEnd(hand).hand;
        const result = finished.result!;
        const starting = finished.seats.reduce((sum, seat) => sum + seat.stack, 0);
        expect(result.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(starting);
        const replay = deriveReplay(finished).replay;
        for (let seat = 0; seat < finished.seats.length; seat++) {
          const net =
            (result.shares[seat] ?? 0) +
            (result.returns[seat] ?? 0) -
            (replay.contributions[seat] ?? 0);
          expect(result.net[seat]).toBe(net);
          expect(result.finalStacks[seat]).toBe(finished.seats[seat]!.stack + net);
        }
        expect(
          result.shares.reduce((sum, value) => sum + value, 0) +
            result.returns.reduce((sum, value) => sum + value, 0),
        ).toBe(replay.contributions.reduce((sum, value) => sum + value, 0));
      }
    }
  });

  it('S-PHASE is always the refreshed phase and reveal count', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      const table = makeTable(variant, variant === 'five-card-draw' ? 4 : 3, { seed: 17 });
      let hand = startHand(table, runtimeSeats(table), 0, 1);
      for (let step = 0; step < 80 && hand.phase !== 'complete'; step++) {
        const refreshed = refreshHand(hand);
        expect(hand.phase).toBe(refreshed.phase);
        expect(hand.revealedBoardCount).toBe(refreshed.revealedBoardCount);
        expect([0, 3, 4, 5]).toContain(hand.revealedBoardCount);
        if (hand.phase === 'all-in-runout') break;
        const next = appendAction(hand, simpleChoice(hand));
        if (!next.ok) throw next.error;
        hand = next.hand;
      }
    }
  });

  it('S-REDUCE rejects illegal actions without mutating the hand', () => {
    const table = makeTable('holdem', 2, { seed: 5 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const before = structuredClone(hand);
    const result = appendAction(hand, { kind: 'bet', amount: 5000 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('ILLEGAL_ACTION');
    expect(hand).toEqual(before);
  });

  it('S-DET replays the same seed and transcript identically', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      for (let seed = 20; seed < 25; seed++) {
        const table = makeTable(variant, variant === 'five-card-draw' ? 5 : 4, { seed });
        const first = playToEnd(startHand(table, runtimeSeats(table), 0, 1)).hand;
        const second = playToEnd(startHand(table, runtimeSeats(table), 0, 1)).hand;
        expect(second.actions).toEqual(first.actions);
        expect(second.currentHoleCards).toEqual(first.currentHoleCards);
        expect(second.result).toEqual(first.result);
      }
    }
  });

  it('S-PHASE settles a preflop all-in from the pre-dealt board', () => {
    const table = makeTable('holdem', 2, { seed: 99 });
    const hand = startHand(table, runtimeSeats(table, [20, 20]), 0, 1);
    const { hand: finished, phases } = playToEnd(hand);
    expect(phases).toContain('all-in-runout');
    expect(finished.result?.reason).toBe('showdown');
    expect(finished.result?.showdown).toHaveLength(2);
    expect(finished.result?.pot).toBe(40);
    expect(toHandState(finished).board.flop).toHaveLength(3);
  });
});
