import { describe, expect, it } from 'vitest';
import { parseCard, parseCards } from '../cards';
import { emptyRange } from '../range';
import { variantSpec } from '../variant/registry';
import { getLegalActions, nextActorContext, replayHand } from './replay';
import type { ActionKind, ActionRecord, HandState, Seat, Street } from './types';

const seat = (id: number, stack: number, fixedHand?: number[]): Seat => ({
  id,
  label: `Seat ${id}`,
  stack,
  startingRange: emptyRange(),
  profileId: 'balanced',
  fixedHand,
});

const makeHand = (seats: Seat[], over: Partial<HandState> = {}): HandState => ({
  seats,
  buttonSeatId: 0,
  smallBlind: 10,
  bigBlind: 20,
  ante: 0,
  board: { flop: [], turn: null, river: null },
  actions: [],
  ...over,
});

let nextId = 1;
const act = (
  street: Street,
  seatId: number,
  kind: ActionKind,
  fields: Partial<ActionRecord> = {},
): ActionRecord => ({
  id: nextId++,
  street,
  seatId,
  kind,
  amount: 0,
  range: { kind: 'carry' },
  ...fields,
});

const preflopCheckdown = (street: Street = 'preflop'): ActionRecord[] => [
  act(street, 0, 'call', { amount: 10 }),
  act(street, 1, 'check'),
];

describe('Omaha Hi-Lo replay', () => {
  it('accepts four hole cards and rejects two', () => {
    const ok = makeHand([seat(0, 1000, parseCards('As Ks Qs Js')), seat(1, 1000)], {
      variant: 'omaha-hilo',
    });
    expect(replayHand(ok).errors).toEqual([]);
    const bad = makeHand([seat(0, 1000, [parseCard('As'), parseCard('Ks')]), seat(1, 1000)], {
      variant: 'omaha-hilo',
    });
    expect(replayHand(bad).errors[0].code).toBe('INVALID_SETUP');
  });

  it('enforces pot-limit bet and raise maximums', () => {
    const base = makeHand([seat(0, 1000), seat(1, 1000)], {
      variant: 'omaha-hilo',
      board: { flop: parseCards('Ah Kd 7c'), turn: null, river: null },
      actions: [...preflopCheckdown(), act('flop', 1, 'bet', { amount: 41 })],
    });
    expect(replayHand(base).errors[0].code).toBe('ILLEGAL_BET');

    const raiseBase = preflopCheckdown();
    const allowed = makeHand([seat(0, 1000), seat(1, 1000)], {
      variant: 'omaha-hilo',
      board: { flop: parseCards('Ah Kd 7c'), turn: null, river: null },
      actions: [
        ...raiseBase,
        act('flop', 1, 'bet', { amount: 40 }),
        act('flop', 0, 'raise', { raiseTo: 160 }),
      ],
    });
    expect(replayHand(allowed).errors).toEqual([]);

    const tooBig = makeHand([seat(0, 1000), seat(1, 1000)], {
      variant: 'omaha-hilo',
      board: { flop: parseCards('Ah Kd 7c'), turn: null, river: null },
      actions: [
        ...raiseBase,
        act('flop', 1, 'bet', { amount: 40 }),
        act('flop', 0, 'raise', { raiseTo: 161 }),
      ],
    });
    expect(replayHand(tooBig).errors[0].code).toBe('ILLEGAL_RAISE');
  });

  it('does not require a board for Omaha preflop', () => {
    const hand = makeHand([seat(0, 1000), seat(1, 1000)], { variant: 'omaha-hilo' });
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    expect(replay.toAct).toBe(0);
  });
});

describe('fixed-limit replay', () => {
  it('uses fixed bets and enforces the raise cap', () => {
    const over = {
      betting: 'fixed-limit' as const,
      fixedLimit: { smallBet: 20, bigBet: 40, raiseCap: 4 },
    };
    const capped = makeHand([seat(0, 1000), seat(1, 1000)], {
      ...over,
      actions: [
        act('preflop', 0, 'raise', { raiseTo: 40 }),
        act('preflop', 1, 'raise', { raiseTo: 60 }),
        act('preflop', 0, 'raise', { raiseTo: 80 }),
        act('preflop', 1, 'raise', { raiseTo: 100 }),
        act('preflop', 0, 'raise', { raiseTo: 120 }),
      ],
    });
    expect(replayHand(capped).errors[0].code).toBe('ILLEGAL_RAISE');

    const wrongSize = makeHand([seat(0, 1000), seat(1, 1000)], {
      ...over,
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
      actions: [...preflopCheckdown(), act('flop', 1, 'bet', { amount: 30 })],
    });
    expect(replayHand(wrongSize).errors[0].code).toBe('ILLEGAL_BET');
  });

  it('exposes only fixed sizes as legal actions', () => {
    const hand = makeHand([seat(0, 1000), seat(1, 1000)], {
      betting: 'fixed-limit',
      fixedLimit: { smallBet: 20, bigBet: 40, raiseCap: 4 },
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
      actions: [...preflopCheckdown(), act('flop', 1, 'check')],
    });
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    expect(replay.toAct).toBe(0);
    const legal = getLegalActions(hand, replay, 0);
    expect(legal).toContainEqual({ kind: 'bet', min: 20, max: 20 });
  });
});

describe('5-card draw replay', () => {
  const drawHand = (over: Partial<HandState> = {}): HandState =>
    makeHand([seat(0, 1000, parseCards('As Ks Qs Js 9s')), seat(1, 1000)], {
      variant: 'five-card-draw',
      betting: 'fixed-limit',
      fixedLimit: { smallBet: 20, bigBet: 40, raiseCap: 4 },
      ...over,
    });

  it('runs predraw betting, the draw round, then postdraw betting', () => {
    const hand = drawHand({
      actions: [
        ...preflopCheckdown('predraw'),
        act('draw', 1, 'draw', { draw: { discardCount: 2 } }),
        act('draw', 0, 'draw', { draw: { discardCount: 0 } }),
        act('postdraw', 1, 'check'),
      ],
    });
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    expect(replay.street).toBe('postdraw');
    expect(replay.toAct).toBe(0);
  });

  it('requires the draw round to finish before postdraw betting', () => {
    const skip = drawHand({
      actions: [...preflopCheckdown('predraw'), act('postdraw', 1, 'check')],
    });
    expect(replayHand(skip).errors[0].code).toBe('DRAW_INCOMPLETE');
  });

  it('rejects betting during the draw round and drawing out of order', () => {
    const betting = drawHand({
      actions: [...preflopCheckdown('predraw'), act('draw', 1, 'check')],
    });
    expect(replayHand(betting).errors[0].code).toBe('ILLEGAL_DRAW');

    const order = drawHand({
      actions: [
        ...preflopCheckdown('predraw'),
        act('draw', 0, 'draw', { draw: { discardCount: 1 } }),
      ],
    });
    expect(replayHand(order).errors[0].code).toBe('OUT_OF_TURN');
  });

  it('accepts exact hero discards and replacements, and rejects collisions', () => {
    const good = drawHand({
      actions: [
        ...preflopCheckdown('predraw'),
        act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
        act('draw', 0, 'draw', {
          draw: {
            discardCount: 1,
            discards: [parseCard('9s')],
            replacements: [parseCard('2c')],
          },
        }),
      ],
    });
    expect(replayHand(good).errors).toEqual([]);

    const collision = drawHand({
      actions: [
        ...preflopCheckdown('predraw'),
        act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
        act('draw', 0, 'draw', {
          draw: {
            discardCount: 1,
            discards: [parseCard('9s')],
            replacements: [parseCard('Ks')],
          },
        }),
      ],
    });
    expect(replayHand(collision).errors[0].code).toBe('ILLEGAL_DRAW');

    const notInHand = drawHand({
      actions: [
        ...preflopCheckdown('predraw'),
        act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
        act('draw', 0, 'draw', {
          draw: { discardCount: 1, discards: [parseCard('2c')] },
        }),
      ],
    });
    expect(replayHand(notInHand).errors[0].code).toBe('ILLEGAL_DRAW');
  });

  it('still lets all-in seats take their draw turn', () => {
    const hand = makeHand([seat(0, 1000), seat(1, 40, parseCards('2c 3d 4h 5s 7c'))], {
      variant: 'five-card-draw',
      betting: 'fixed-limit',
      fixedLimit: { smallBet: 20, bigBet: 40, raiseCap: 4 },
      actions: [
        act('predraw', 0, 'call', { amount: 10 }),
        act('predraw', 1, 'bet', { amount: 20 }),
        act('predraw', 0, 'call', { amount: 20 }),
        act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
        act('draw', 0, 'draw', { draw: { discardCount: 0 } }),
        act('postdraw', 0, 'check'),
      ],
    });
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    expect(replay.street).toBe('postdraw');
  });

  it('allows an all-in seat to draw and exposes its legal draw action', () => {
    const hand = makeHand(
      [seat(0, 10, parseCards('As Ks Qs Js 9s')), seat(1, 20, parseCards('Ah Kh Qh Jh 9h'))],
      {
        variant: 'five-card-draw',
        actions: [
          act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
          act('draw', 0, 'draw', { draw: { discardCount: 0 } }),
        ],
      },
    );
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    expect(replay.street).toBe('draw');
    expect(replay.toAct).toBeNull();

    const partial = makeHand(
      [seat(0, 10, parseCards('As Ks Qs Js 9s')), seat(1, 20, parseCards('Ah Kh Qh Jh 9h'))],
      {
        variant: 'five-card-draw',
        actions: [act('draw', 1, 'draw', { draw: { discardCount: 0 } })],
      },
    );
    const partialReplay = replayHand(partial);
    expect(partialReplay.errors).toEqual([]);
    expect(partialReplay.replay.toAct).toBe(0);
    expect(getLegalActions(partial, partialReplay.replay, 0)).toContainEqual({
      kind: 'draw',
      min: 0,
      max: 5,
    });
  });

  it('names the all-in seat as the first drawer when predraw closes', () => {
    const hand = makeHand(
      [seat(0, 1000, parseCards('As Ks Qs Js 9s')), seat(1, 40, parseCards('Ah Kh Qh Jh 9h'))],
      {
        variant: 'five-card-draw',
        betting: 'fixed-limit',
        fixedLimit: { smallBet: 20, bigBet: 40, raiseCap: 4 },
        actions: [
          act('predraw', 0, 'call', { amount: 10 }),
          act('predraw', 1, 'bet', { amount: 20 }),
          act('predraw', 0, 'call', { amount: 20 }),
        ],
      },
    );
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    expect(replay.roundClosed).toBe(true);
    expect(nextActorContext(variantSpec('five-card-draw'), replay, 0)).toEqual({
      street: 'draw',
      seatId: 1,
    });
  });

  it('has no community board', () => {
    const hand = drawHand({
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
    });
    expect(replayHand(hand).errors[0].code).toBe('INVALID_SETUP');
  });
});
