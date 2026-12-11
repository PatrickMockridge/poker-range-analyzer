import type { Card } from '../cards';
import { buildPotLayers } from './pots';
import {
  assignPositions,
  bigBlindSeat,
  nextStreet,
  smallBlindSeat,
  streetIndex,
} from './positions';
import type {
  ActionContext,
  ActionRecord,
  BoardState,
  HandState,
  LegalAction,
  Replay,
  ReplayError,
  ReplayResult,
  ReplaySeat,
  Street,
} from './types';

const STREETS: Street[] = ['preflop', 'flop', 'turn', 'river'];

function dealtBoard(board: BoardState): Card[] {
  const cards = [...board.flop];
  if (board.turn !== null) cards.push(board.turn);
  if (board.river !== null) cards.push(board.river);
  return cards;
}

function boardForStreet(board: BoardState, street: Street): Card[] | null {
  if (street === 'preflop') return [];
  if (board.flop.length !== 3) return null;
  if (street === 'flop') return [...board.flop];
  if (board.turn === null) return null;
  if (street === 'turn') return [...board.flop, board.turn];
  if (board.river === null) return null;
  return [...board.flop, board.turn, board.river];
}

function findNextToAct(
  seats: ReplaySeat[],
  startSeatId: number,
  currentBet: number,
): number | null {
  const n = seats.length;
  for (let offset = 1; offset <= n; offset++) {
    const seatId = (startSeatId + offset) % n;
    const seat = seats[seatId];
    if (seat.folded || seat.allIn || seat.stack <= 0) continue;
    if (!seat.actedSinceRaise || seat.committedStreet < currentBet) return seatId;
  }
  return null;
}

function liveSeats(seats: ReplaySeat[]): ReplaySeat[] {
  return seats.filter((seat) => !seat.folded);
}

function currentLiveBet(seats: ReplaySeat[]): number {
  let bet = 0;
  for (const seat of seats) {
    if (!seat.folded && seat.committedStreet > bet) bet = seat.committedStreet;
  }
  return bet;
}

function baseReplay(hand: HandState, positions: ReplaySeat['position'][]): Replay {
  return {
    seats: hand.seats.map((seat, index) => ({
      id: index,
      label: seat.label,
      position: positions[index] ?? 'BTN',
      stack: seat.stack,
      committedStreet: 0,
      committedTotal: 0,
      folded: false,
      allIn: seat.stack <= 0,
      actedSinceRaise: false,
    })),
    street: 'preflop',
    board: dealtBoard(hand.board),
    currentBet: 0,
    minRaise: hand.bigBlind,
    toAct: null,
    roundClosed: false,
    handOver: false,
    winnerSeatId: null,
    grossPot: 0,
    pot: {
      layers: [],
      returns: new Array(hand.seats.length).fill(0),
      dead: 0,
      totalPot: 0,
    },
    contributions: new Array(hand.seats.length).fill(0),
    actionContexts: [],
    errors: [],
  };
}

function validateSetup(hand: HandState, errors: ReplayError[]): boolean {
  const n = hand.seats.length;
  const add = (code: ReplayError['code'], message: string): void => {
    errors.push({ code, message });
  };

  if (n < 2 || n > 10) {
    add('INVALID_SETUP', 'Exactly 2 to 10 seats are supported');
    return false;
  }
  const ids = new Set<number>();
  for (let i = 0; i < n; i++) {
    const seat = hand.seats[i];
    if (seat.id !== i) add('INVALID_SETUP', `Seat ${i} must have id ${i}`);
    if (ids.has(seat.id)) add('INVALID_SETUP', `Duplicate seat id ${seat.id}`);
    ids.add(seat.id);
    if (!Number.isInteger(seat.stack) || seat.stack < 0) {
      add('INVALID_SETUP', `Seat ${i} stack must be a non-negative integer`);
    }
    if (!Number.isInteger(hand.smallBlind) || hand.smallBlind <= 0) {
      add('INVALID_SETUP', 'Small blind must be a positive integer');
    }
    if (!Number.isInteger(hand.bigBlind) || hand.bigBlind <= 0) {
      add('INVALID_SETUP', 'Big blind must be a positive integer');
    }
    if (!Number.isInteger(hand.ante) || hand.ante < 0) {
      add('INVALID_SETUP', 'Ante must be a non-negative integer');
    }
  }
  if (hand.buttonSeatId < 0 || hand.buttonSeatId >= n) {
    add('INVALID_SETUP', 'Button seat is out of range');
  }
  if (hand.board.flop.length !== 0 && hand.board.flop.length !== 3) {
    add('INVALID_SETUP', 'Flop must be empty or contain three cards');
  }
  if (hand.board.turn !== null && hand.board.flop.length !== 3) {
    add('INVALID_SETUP', 'A turn card requires a flop');
  }
  if (hand.board.river !== null && hand.board.turn === null) {
    add('INVALID_SETUP', 'A river card requires a turn card');
  }

  const seen = new Set<Card>();
  const addCard = (card: Card, context: string): void => {
    if (!Number.isInteger(card) || card < 0 || card > 51) {
      add('INVALID_SETUP', `Invalid card in ${context}`);
    } else if (seen.has(card)) {
      add('INVALID_SETUP', `Duplicate card in ${context}`);
    } else {
      seen.add(card);
    }
  };
  for (const card of hand.board.flop) addCard(card, 'the flop');
  if (hand.board.turn !== null) addCard(hand.board.turn, 'the turn');
  if (hand.board.river !== null) addCard(hand.board.river, 'the river');
  for (let i = 0; i < n; i++) {
    const fixed = hand.seats[i].fixedHand;
    if (!fixed) continue;
    if (fixed[0] === fixed[1]) add('INVALID_SETUP', `Seat ${i} fixed hand has duplicate cards`);
    addCard(fixed[0], `seat ${i}'s hand`);
    addCard(fixed[1], `seat ${i}'s hand`);
  }

  return errors.length === 0;
}

function chipIn(seat: ReplaySeat, contributions: number[], amount: number): void {
  const chips = Math.min(amount, seat.stack);
  seat.stack -= chips;
  seat.committedStreet += chips;
  seat.committedTotal += chips;
  contributions[seat.id] += chips;
  if (seat.stack === 0) seat.allIn = true;
}

function advanceToStreet(
  hand: HandState,
  seats: ReplaySeat[],
  from: Street,
  to: Street,
): { street: Street; currentBet: number; minRaise: number; toAct: number | null; error?: string } {
  let street = from;
  let currentBet = 0;
  let minRaise = hand.bigBlind;
  while (street !== to) {
    const target = nextStreet(street);
    if (boardForStreet(hand.board, target) === null) {
      return {
        street,
        currentBet,
        minRaise,
        toAct: null,
        error: `The board has no cards for the ${target}`,
      };
    }
    street = target;
    for (const seat of seats) {
      seat.committedStreet = 0;
      seat.actedSinceRaise = false;
    }
    currentBet = 0;
    minRaise = hand.bigBlind;
  }
  const toAct = findNextToAct(seats, hand.buttonSeatId, currentBet);
  return { street, currentBet, minRaise, toAct };
}

export function replayHand(hand: HandState): ReplayResult {
  const errors: ReplayError[] = [];
  let positions: ReplaySeat['position'][] = [];
  if (hand.seats.length >= 2 && hand.seats.length <= 10) {
    try {
      positions = assignPositions(hand.seats.length, hand.buttonSeatId);
    } catch {
      positions = hand.seats.map(() => 'BTN');
    }
  }
  const replay = baseReplay(hand, positions);
  if (!validateSetup(hand, errors)) {
    replay.errors = errors;
    return { replay, errors };
  }

  const seats = replay.seats;
  const contributions = replay.contributions;
  const n = seats.length;

  // Antes are dead money and do not set the street bet.
  if (hand.ante > 0) {
    for (const seat of seats) chipIn(seat, contributions, hand.ante);
  }

  const sb = smallBlindSeat(n, hand.buttonSeatId);
  const bb = bigBlindSeat(n, hand.buttonSeatId);
  chipIn(seats[sb], contributions, hand.smallBlind);
  chipIn(seats[bb], contributions, hand.bigBlind);

  let street: Street = 'preflop';
  let currentBet = currentLiveBet(seats);
  let minRaise = hand.bigBlind;
  let handOver = false;
  let winnerSeatId: number | null = null;

  const live = liveSeats(seats);
  if (live.length === 1) {
    handOver = true;
    winnerSeatId = live[0].id;
  }
  const everyoneAllIn = live.length > 0 && live.every((seat) => seat.allIn || seat.stack <= 0);
  let toAct = handOver ? null : everyoneAllIn ? null : findNextToAct(seats, bb, currentBet);
  let roundClosed = toAct === null;

  for (const action of hand.actions) {
    if (errors.length > 0) break;
    if (handOver) {
      errors.push({
        code: 'HAND_OVER',
        message: 'The hand is already over',
        actionId: action.id,
        seatId: action.seatId,
      });
      break;
    }
    if (!Number.isInteger(action.seatId) || action.seatId < 0 || action.seatId >= n) {
      errors.push({
        code: 'BAD_SEAT',
        message: `Action ${action.id} references an invalid seat`,
        actionId: action.id,
        seatId: action.seatId,
      });
      break;
    }
    const seat = seats[action.seatId];

    const actionStreetIndex = streetIndex(action.street);
    const currentStreetIndex = streetIndex(street);
    if (actionStreetIndex < currentStreetIndex) {
      errors.push({
        code: 'WRONG_STREET',
        message: `Action ${action.id} is on an earlier street`,
        actionId: action.id,
        seatId: action.seatId,
      });
      break;
    }
    if (actionStreetIndex > currentStreetIndex) {
      if (!roundClosed) {
        errors.push({
          code: 'ROUND_NOT_CLOSED',
          message: `Cannot deal the ${action.street} before the ${street} betting round closes`,
          actionId: action.id,
          seatId: action.seatId,
        });
        break;
      }
      const advanced = advanceToStreet(hand, seats, street, action.street);
      if (advanced.error) {
        errors.push({
          code: 'BOARD_INCOMPLETE',
          message: advanced.error,
          actionId: action.id,
          seatId: action.seatId,
        });
        break;
      }
      street = advanced.street;
      currentBet = advanced.currentBet;
      minRaise = advanced.minRaise;
      toAct = advanced.toAct;
      roundClosed = toAct === null;
    }

    if (seat.folded || seat.allIn || seat.stack <= 0) {
      errors.push({
        code: 'SEAT_INACTIVE',
        message: `${seat.label} cannot act`,
        actionId: action.id,
        seatId: action.seatId,
      });
      break;
    }
    if (toAct === null || action.seatId !== toAct) {
      errors.push({
        code: 'OUT_OF_TURN',
        message: `It is not ${seat.label}'s turn to act`,
        actionId: action.id,
        seatId: action.seatId,
      });
      break;
    }

    const toCall = Math.max(0, currentBet - seat.committedStreet);
    const actionContext: ActionContext = {
      actionId: action.id,
      seatId: action.seatId,
      street,
      potBefore: contributions.reduce((sum, amount) => sum + amount, 0),
      currentBetBefore: currentBet,
      toCall,
      stackBefore: seat.stack,
      committedStreetBefore: seat.committedStreet,
      facing:
        currentBet > 0
          ? seats.some((s) => !s.folded && s.committedStreet === currentBet && s.allIn)
            ? 'allin'
            : 'bet'
          : 'none',
    };
    let error: string | null = null;

    switch (action.kind) {
      case 'check': {
        if (toCall > 0) error = `${seat.label} cannot check facing a bet`;
        else seat.actedSinceRaise = true;
        break;
      }
      case 'fold': {
        seat.folded = true;
        seat.actedSinceRaise = true;
        break;
      }
      case 'call': {
        const expected = Math.min(toCall, seat.stack);
        if (toCall <= 0) error = `${seat.label} has nothing to call`;
        else if (action.amount !== expected) {
          error = `Call amount must be ${expected}`;
        } else {
          chipIn(seat, contributions, expected);
          seat.actedSinceRaise = true;
        }
        break;
      }
      case 'bet': {
        if (toCall > 0) {
          error = `${seat.label} must call or raise, not bet`;
          break;
        }
        if (!Number.isInteger(action.amount) || action.amount <= 0) {
          error = 'Bet amount must be a positive integer';
          break;
        }
        if (action.amount > seat.stack) {
          error = 'Bet exceeds the remaining stack';
          break;
        }
        const isAllIn = action.amount === seat.stack;
        if (action.amount < hand.bigBlind && !isAllIn) {
          error = `Minimum bet is ${hand.bigBlind}`;
          break;
        }
        const full = action.amount >= hand.bigBlind;
        chipIn(seat, contributions, action.amount);
        currentBet = seat.committedStreet;
        if (full) {
          minRaise = action.amount;
          for (const other of seats) other.actedSinceRaise = false;
        }
        seat.actedSinceRaise = true;
        break;
      }
      case 'raise': {
        if (toCall <= 0) {
          error = `${seat.label} is not facing a bet; use bet`;
          break;
        }
        if (action.raiseTo === undefined || !Number.isInteger(action.raiseTo)) {
          error = 'Raise requires a raise-to amount';
          break;
        }
        const raiseTo = action.raiseTo;
        if (raiseTo <= currentBet) {
          error = `Raise-to must exceed ${currentBet}`;
          break;
        }
        const chips = raiseTo - seat.committedStreet;
        if (chips <= 0 || chips > seat.stack) {
          error = 'Raise exceeds the remaining stack';
          break;
        }
        if (seat.actedSinceRaise) {
          error = 'A short all-in raise does not reopen the betting';
          break;
        }
        const increment = raiseTo - currentBet;
        const isAllIn = chips === seat.stack;
        if (!isAllIn && increment < minRaise) {
          error = `Minimum raise increment is ${minRaise}`;
          break;
        }
        chipIn(seat, contributions, chips);
        const full = increment >= minRaise;
        currentBet = seat.committedStreet;
        if (full) {
          minRaise = increment;
          for (const other of seats) other.actedSinceRaise = false;
        }
        seat.actedSinceRaise = true;
        break;
      }
      default:
        error = `Unsupported action kind: ${(action as ActionRecord).kind}`;
    }

    if (error) {
      errors.push({
        code:
          action.kind === 'check'
            ? 'ILLEGAL_CHECK'
            : action.kind === 'bet'
              ? 'ILLEGAL_BET'
              : action.kind === 'call'
                ? 'ILLEGAL_CALL'
                : action.kind === 'raise'
                  ? 'ILLEGAL_RAISE'
                  : 'SEAT_INACTIVE',
        message: error,
        actionId: action.id,
        seatId: action.seatId,
      });
      break;
    }

    replay.actionContexts.push(actionContext);

    const stillLive = liveSeats(seats);
    if (stillLive.length === 1) {
      handOver = true;
      winnerSeatId = stillLive[0].id;
      toAct = null;
      roundClosed = true;
      continue;
    }
    const allIn = stillLive.every((s) => s.allIn || s.stack <= 0);
    if (allIn) {
      toAct = null;
      roundClosed = true;
      continue;
    }

    currentBet = currentLiveBet(seats);
    toAct = findNextToAct(seats, action.seatId, currentBet);
    roundClosed = toAct === null;
  }

  const folded = seats.map((seat) => seat.folded);
  const pot = buildPotLayers(contributions, folded);
  replay.street = street;
  replay.board = dealtBoard(hand.board);
  replay.currentBet = currentBet;
  replay.minRaise = minRaise;
  replay.toAct = toAct;
  replay.roundClosed = roundClosed;
  replay.handOver = handOver;
  replay.winnerSeatId = winnerSeatId;
  replay.pot = pot;
  replay.grossPot = contributions.reduce((sum, amount) => sum + amount, 0);
  replay.errors = errors;
  return { replay, errors };
}

export function getLegalActions(hand: HandState, replay: Replay, seatId: number): LegalAction[] {
  if (replay.handOver || replay.toAct !== seatId) return [];
  const seat = replay.seats[seatId];
  if (!seat || seat.folded || seat.allIn || seat.stack <= 0) return [];

  const toCall = Math.max(0, replay.currentBet - seat.committedStreet);
  const actions: LegalAction[] = [];
  if (toCall === 0) {
    actions.push({ kind: 'check' });
    const min = Math.min(hand.bigBlind, seat.stack);
    actions.push({ kind: 'bet', min, max: seat.stack });
  } else {
    actions.push({ kind: 'fold' });
    actions.push({ kind: 'call', amount: Math.min(toCall, seat.stack) });
    if (!seat.actedSinceRaise) {
      const maxRaiseTo = seat.committedStreet + seat.stack;
      if (maxRaiseTo > replay.currentBet) {
        const minRaiseTo = Math.min(replay.currentBet + replay.minRaise, maxRaiseTo);
        actions.push({ kind: 'raise', minRaiseTo, maxRaiseTo });
      }
    }
  }
  return actions;
}

export const STREET_ORDER = STREETS;

/** Board cards visible to the table at a given betting street. */
export function visibleBoard(board: BoardState, street: Street): Card[] {
  return boardForStreet(board, street) ?? [];
}

/** First active seat after the button, used when a new street begins. */
export function firstToActOnNewStreet(replay: Replay, buttonSeatId: number): number | null {
  const n = replay.seats.length;
  for (let offset = 1; offset <= n; offset++) {
    const seat = replay.seats[(buttonSeatId + offset) % n];
    if (!seat.folded && !seat.allIn && seat.stack > 0) return seat.id;
  }
  return null;
}
