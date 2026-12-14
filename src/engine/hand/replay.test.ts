import { describe, expect, it } from 'vitest';
import { parseCard, parseCards } from '../cards';
import { emptyRange } from '../range';
import { getLegalActions, replayHand } from './replay';
import type { ActionKind, ActionRecord, HandState, Seat, Street } from './types';

const seat = (id: number, stack: number, fixedHand?: [number, number]): Seat => ({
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

const totalStacks = (hand: HandState): number => hand.seats.reduce((sum, s) => sum + s.stack, 0);

describe('blinds and action order', () => {
  it('posts blinds and lets the heads-up button act first preflop', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000)]);
    const { replay, errors } = replayHand(h);
    expect(errors).toEqual([]);
    expect(replay.seats[0].position).toBe('BTN');
    expect(replay.seats[1].position).toBe('BB');
    expect(replay.seats[0].committedStreet).toBe(10);
    expect(replay.seats[1].committedStreet).toBe(20);
    expect(replay.currentBet).toBe(20);
    expect(replay.toAct).toBe(0);
    expect(replay.grossPot).toBe(30);
    expect(replay.roundClosed).toBe(false);
  });

  it('starts multiway preflop left of the big blind', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 1000)]);
    expect(replayHand(h).replay.toAct).toBe(0);
    const four = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 1000), seat(3, 1000)]);
    expect(replayHand(four).replay.toAct).toBe(3);
  });

  it('closes the preflop round and starts postflop left of the button', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 1000)], {
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
      actions: [
        act('preflop', 0, 'call', { amount: 20 }),
        act('preflop', 1, 'call', { amount: 10 }),
        act('preflop', 2, 'check'),
        act('flop', 1, 'check'),
      ],
    });
    const { replay, errors } = replayHand(h);
    expect(errors).toEqual([]);
    expect(replay.street).toBe('flop');
    expect(replay.toAct).toBe(2);
  });
});

describe('action validation', () => {
  it('rejects betting into a live bet', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000)], {
      actions: [act('preflop', 0, 'bet', { amount: 30 })],
    });
    expect(replayHand(h).errors[0].code).toBe('ILLEGAL_BET');
  });

  it('rejects checking while facing a bet', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 1000)], {
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
      actions: [
        act('preflop', 0, 'call', { amount: 20 }),
        act('preflop', 1, 'call', { amount: 10 }),
        act('preflop', 2, 'check'),
        act('flop', 1, 'bet', { amount: 30 }),
        act('flop', 2, 'check'),
      ],
    });
    expect(replayHand(h).errors[0].code).toBe('ILLEGAL_CHECK');
  });

  it('enforces the minimum raise', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000)], {
      actions: [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'raise', { raiseTo: 40 }),
        act('preflop', 0, 'raise', { raiseTo: 50 }),
      ],
    });
    expect(replayHand(h).errors[0].code).toBe('ILLEGAL_RAISE');
  });

  it('does not let a short all-in raise reopen the betting', () => {
    const partial = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 25)], {
      actions: [
        act('preflop', 0, 'call', { amount: 20 }),
        act('preflop', 1, 'call', { amount: 10 }),
        act('preflop', 2, 'bet', { amount: 5 }),
      ],
    });
    const { replay, errors } = replayHand(partial);
    expect(errors).toEqual([]);
    expect(replay.toAct).toBe(0);
    const legal = getLegalActions(partial, replay, 0);
    expect(legal.some((a) => a.kind === 'call')).toBe(true);
    expect(legal.some((a) => a.kind === 'raise')).toBe(false);

    const illegal = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 25)], {
      actions: [
        act('preflop', 0, 'call', { amount: 20 }),
        act('preflop', 1, 'call', { amount: 10 }),
        act('preflop', 2, 'bet', { amount: 5 }),
        act('preflop', 0, 'raise', { raiseTo: 60 }),
      ],
    });
    expect(replayHand(illegal).errors[0].code).toBe('ILLEGAL_RAISE');

    const calls = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 25)], {
      actions: [
        act('preflop', 0, 'call', { amount: 20 }),
        act('preflop', 1, 'call', { amount: 10 }),
        act('preflop', 2, 'bet', { amount: 5 }),
        act('preflop', 0, 'call', { amount: 5 }),
        act('preflop', 1, 'call', { amount: 5 }),
      ],
    });
    const result = replayHand(calls);
    expect(result.errors).toEqual([]);
    expect(result.replay.grossPot).toBe(75);
    expect(result.replay.roundClosed).toBe(true);
  });

  it('rejects actions out of turn and on the wrong street', () => {
    const outOfTurn = makeHand([seat(0, 1000), seat(1, 1000)], {
      actions: [act('preflop', 1, 'check')],
    });
    expect(replayHand(outOfTurn).errors[0].code).toBe('OUT_OF_TURN');

    const wrongStreet = makeHand([seat(0, 1000), seat(1, 1000)], {
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
      actions: [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'check'),
        act('preflop', 0, 'check'),
      ],
    });
    expect(replayHand(wrongStreet).errors[0].code).toBe('WRONG_STREET');
  });

  it('requires the board before dealing the next street and the round to close first', () => {
    const notClosed = makeHand([seat(0, 1000), seat(1, 1000)], {
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
      actions: [act('preflop', 0, 'call', { amount: 10 }), act('flop', 1, 'check')],
    });
    expect(replayHand(notClosed).errors[0].code).toBe('ROUND_NOT_CLOSED');

    const noBoard = makeHand([seat(0, 1000), seat(1, 1000)], {
      actions: [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'check'),
      ],
    });
    expect(replayHand(noBoard).errors[0].code).toBe('BOARD_INCOMPLETE');
  });
});

describe('streets and showdown', () => {
  it('replays a full check-down through all streets', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000)], {
      board: {
        flop: parseCards('As Kd 7c'),
        turn: parseCard('2h'),
        river: parseCard('3s'),
      },
      actions: [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'check'),
        act('flop', 0, 'check'),
        act('turn', 1, 'check'),
        act('turn', 0, 'check'),
        act('river', 1, 'check'),
        act('river', 0, 'check'),
      ],
    });
    const { replay, errors } = replayHand(h);
    expect(errors).toEqual([]);
    expect(replay.street).toBe('river');
    expect(replay.roundClosed).toBe(true);
    expect(replay.toAct).toBeNull();
    expect(replay.board).toEqual(parseCards('As Kd 7c 2h 3s'));
    expect(replay.grossPot).toBe(40);
    expect(replay.contributions).toEqual([20, 20]);
    expect(replay.pot.layers).toEqual([{ amount: 40, eligibleSeatIds: [0, 1] }]);
  });

  it('ends the hand when everyone folds to one seat', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000)], {
      actions: [act('preflop', 0, 'fold')],
    });
    const { replay, errors } = replayHand(h);
    expect(errors).toEqual([]);
    expect(replay.handOver).toBe(true);
    expect(replay.winnerSeatId).toBe(1);
    expect(replay.grossPot).toBe(30);
    expect(replay.pot.layers).toEqual([{ amount: 20, eligibleSeatIds: [1] }]);
    expect(replay.pot.returns[1]).toBe(10);
  });

  it('rejects further actions after the hand is over', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000)], {
      actions: [act('preflop', 0, 'fold'), act('preflop', 1, 'check')],
    });
    expect(replayHand(h).errors[0].code).toBe('HAND_OVER');
  });

  it('builds side pots for unequal all-ins', () => {
    const h = makeHand([seat(0, 100), seat(1, 50), seat(2, 100)], {
      actions: [
        act('preflop', 0, 'raise', { raiseTo: 100 }),
        act('preflop', 1, 'call', { amount: 40 }),
        act('preflop', 2, 'call', { amount: 80 }),
      ],
    });
    const { replay, errors } = replayHand(h);
    expect(errors).toEqual([]);
    expect(replay.contributions).toEqual([100, 50, 100]);
    expect(replay.pot.layers).toEqual([
      { amount: 150, eligibleSeatIds: [0, 1, 2] },
      { amount: 100, eligibleSeatIds: [0, 2] },
    ]);
    expect(replay.grossPot).toBe(250);
    expect(replay.roundClosed).toBe(true);
    expect(replay.toAct).toBeNull();
  });

  it('conserves chips in every replayed hand', () => {
    const h = makeHand([seat(0, 1000), seat(1, 1000), seat(2, 1000)], {
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
      actions: [
        act('preflop', 0, 'call', { amount: 20 }),
        act('preflop', 1, 'call', { amount: 10 }),
        act('preflop', 2, 'check'),
        act('flop', 1, 'bet', { amount: 30 }),
        act('flop', 2, 'call', { amount: 30 }),
        act('flop', 0, 'fold'),
      ],
    });
    const { replay, errors } = replayHand(h);
    expect(errors).toEqual([]);
    expect(replay.seats.reduce((sum, s) => sum + s.stack, 0) + replay.grossPot).toBe(
      totalStacks(h),
    );
  });
});

describe('setup validation', () => {
  it('rejects duplicate board cards and fixed-hand overlaps', () => {
    const duplicate = makeHand([seat(0, 100), seat(1, 100)], {
      board: {
        flop: [parseCard('As'), parseCard('As'), parseCard('Kd')],
        turn: null,
        river: null,
      },
    });
    expect(replayHand(duplicate).errors[0].code).toBe('INVALID_SETUP');

    const overlap = makeHand([seat(0, 100, [parseCard('As'), parseCard('Ah')]), seat(1, 100)], {
      board: { flop: parseCards('As Kd 7c'), turn: null, river: null },
    });
    expect(replayHand(overlap).errors[0].code).toBe('INVALID_SETUP');
  });

  it('rejects an incomplete flop and invalid button/seat counts', () => {
    const badFlop = makeHand([seat(0, 100), seat(1, 100)], {
      board: { flop: [parseCard('As')], turn: null, river: null },
    });
    expect(replayHand(badFlop).errors[0].code).toBe('INVALID_SETUP');

    const badButton = makeHand([seat(0, 100), seat(1, 100)], { buttonSeatId: 5 });
    expect(replayHand(badButton).errors[0].code).toBe('INVALID_SETUP');

    const tooFew = makeHand([seat(0, 100)]);
    expect(replayHand(tooFew).errors[0].code).toBe('INVALID_SETUP');
  });
});
