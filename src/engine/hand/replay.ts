import type { Card } from '../cards';
import { variantSpec, type VariantSpec } from '../variant/registry';
import {
  bettingRulesOf,
  betUnitForStreet,
  potLimitMaxBet,
  potLimitMaxRaiseTo,
  raiseCapReached,
  type BettingRules,
} from './betting';
import { buildPotLayers } from './pots';
import {
  assignPositions,
  bigBlindSeat,
  boardSizeForStreet,
  nextStreetFor,
  smallBlindSeat,
  streetIndexFor,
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
  if (street === 'predraw' || street === 'draw' || street === 'postdraw') return [];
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

function findNextDrawer(
  seats: ReplaySeat[],
  startSeatId: number,
  drawn: ReadonlySet<number>,
): number | null {
  const n = seats.length;
  for (let offset = 1; offset <= n; offset++) {
    const seatId = (startSeatId + offset) % n;
    const seat = seats[seatId];
    // All-in seats still draw; only folded seats skip the draw round.
    if (seat.folded) continue;
    if (!drawn.has(seatId)) return seatId;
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

function baseReplay(
  hand: HandState,
  spec: VariantSpec,
  positions: ReplaySeat['position'][],
  rules: BettingRules,
): Replay {
  const firstStreet = spec.streets[0];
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
    street: firstStreet,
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
    betsThisStreet:
      rules.structure === 'fixed-limit' && (firstStreet === 'preflop' || firstStreet === 'predraw')
        ? 1
        : 0,
    errors: [],
  };
}

function validateSetup(hand: HandState, spec: VariantSpec, errors: ReplayError[]): boolean {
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

  if (spec.boardCards === 0) {
    if (hand.board.flop.length !== 0 || hand.board.turn !== null || hand.board.river !== null) {
      add('INVALID_SETUP', `${spec.label} has no community board`);
    }
  } else {
    if (hand.board.flop.length !== 0 && hand.board.flop.length !== 3) {
      add('INVALID_SETUP', 'Flop must be empty or contain three cards');
    }
    if (hand.board.turn !== null && hand.board.flop.length !== 3) {
      add('INVALID_SETUP', 'A turn card requires a flop');
    }
    if (hand.board.river !== null && hand.board.turn === null) {
      add('INVALID_SETUP', 'A river card requires a turn card');
    }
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
    if (fixed.length !== spec.holeCards) {
      add(
        'INVALID_SETUP',
        `Seat ${i} needs exactly ${spec.holeCards} hole cards for ${spec.label}`,
      );
    }
    const fixedSeen = new Set<Card>();
    for (const card of fixed) {
      if (fixedSeen.has(card)) {
        add('INVALID_SETUP', `Seat ${i} fixed hand has duplicate cards`);
      }
      fixedSeen.add(card);
      addCard(card, `seat ${i}'s hand`);
    }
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

interface StreetAdvance {
  street: Street;
  currentBet: number;
  minRaise: number;
  toAct: number | null;
  betsThisStreet: number;
  error?: string;
}

function advanceToStreet(
  hand: HandState,
  spec: VariantSpec,
  seats: ReplaySeat[],
  from: Street,
  to: Street,
): StreetAdvance {
  if (spec.hasDrawPhase && from === 'predraw' && to === 'postdraw') {
    return {
      street: from,
      currentBet: 0,
      minRaise: hand.bigBlind,
      toAct: null,
      betsThisStreet: 0,
      error: 'The draw round must be completed before the post-draw betting round',
    };
  }

  let street = from;
  let currentBet = 0;
  let minRaise = hand.bigBlind;
  let betsThisStreet = 0;
  while (street !== to) {
    const target = nextStreetFor(spec, street);
    if (spec.boardCards > 0 && boardForStreet(hand.board, target) === null) {
      return {
        street,
        currentBet,
        minRaise,
        toAct: null,
        betsThisStreet,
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
    betsThisStreet = 0;
  }
  const toAct =
    street === 'draw'
      ? findNextDrawer(seats, hand.buttonSeatId, new Set<number>())
      : findNextToAct(seats, hand.buttonSeatId, currentBet);
  return { street, currentBet, minRaise, toAct, betsThisStreet };
}

export function replayHand(hand: HandState): ReplayResult {
  const spec = variantSpec(hand.variant);
  const rules = bettingRulesOf(hand);
  const errors: ReplayError[] = [];
  let positions: ReplaySeat['position'][] = [];
  if (hand.seats.length >= 2 && hand.seats.length <= 10) {
    try {
      positions = assignPositions(hand.seats.length, hand.buttonSeatId);
    } catch {
      positions = hand.seats.map(() => 'BTN');
    }
  }
  const replay = baseReplay(hand, spec, positions, rules);
  if (!validateSetup(hand, spec, errors)) {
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

  let street: Street = spec.streets[0];
  let currentBet = currentLiveBet(seats);
  let minRaise = hand.bigBlind;
  let handOver = false;
  let winnerSeatId: number | null = null;
  let betsThisStreet = replay.betsThisStreet ?? 0;
  const drawnSeats = new Set<number>();

  const live = liveSeats(seats);
  if (live.length === 1) {
    handOver = true;
    winnerSeatId = live[0].id;
  }
  const everyoneAllIn = live.length > 0 && live.every((seat) => seat.allIn || seat.stack <= 0);
  let toAct = handOver ? null : everyoneAllIn ? null : findNextToAct(seats, bb, currentBet);
  let roundClosed = toAct === null;

  // Exact draw cards are public to the replay engine even when hidden at the
  // table; they must never collide with any other known card.
  const knownUsed = new Set<Card>();
  for (const card of dealtBoard(hand.board)) knownUsed.add(card);
  for (const seat of hand.seats) {
    if (seat.fixedHand) for (const card of seat.fixedHand) knownUsed.add(card);
  }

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

    let actionStreetIndex: number;
    let currentStreetIndex: number;
    try {
      actionStreetIndex = streetIndexFor(spec, action.street);
      currentStreetIndex = streetIndexFor(spec, street);
    } catch {
      errors.push({
        code: 'WRONG_STREET',
        message: `Action ${action.id} is on a street that does not exist in ${spec.label}`,
        actionId: action.id,
        seatId: action.seatId,
      });
      break;
    }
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
      const advanced = advanceToStreet(hand, spec, seats, street, action.street);
      if (advanced.error) {
        errors.push({
          code:
            spec.hasDrawPhase && action.street === 'postdraw'
              ? 'DRAW_INCOMPLETE'
              : 'BOARD_INCOMPLETE',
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
      betsThisStreet = advanced.betsThisStreet;
      if (street === 'draw') drawnSeats.clear();
      roundClosed = toAct === null;
    }

    // All-in seats cannot bet, but they still draw.
    if (seat.folded || (street !== 'draw' && (seat.allIn || seat.stack <= 0))) {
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
    const potBefore = contributions.reduce((sum, amount) => sum + amount, 0);
    const actionContext: ActionContext = {
      actionId: action.id,
      seatId: action.seatId,
      street,
      potBefore,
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

    // Draw exchange: no betting, one record per live seat in draw order.
    if (street === 'draw') {
      if (action.kind !== 'draw') {
        error = `Only draw actions are allowed during the draw round`;
      } else {
        const draw = action.draw;
        if (!draw) {
          error = 'Draw action is missing its draw record';
        } else if (
          !Number.isInteger(draw.discardCount) ||
          draw.discardCount < 0 ||
          draw.discardCount > spec.holeCards
        ) {
          error = `Draw count must be between 0 and ${spec.holeCards}`;
        } else if (
          draw.discardCount === 0 &&
          (draw.discards?.length || draw.replacements?.length)
        ) {
          error = 'Standing pat cannot include discards or replacements';
        } else {
          const fixed = hand.seats[seat.id].fixedHand;
          if (draw.discards) {
            if (!fixed) {
              error = 'Exact discards require a known hand';
            } else if (draw.discards.length !== draw.discardCount) {
              error = 'Discard count must match the number of discards';
            } else if (new Set(draw.discards).size !== draw.discards.length) {
              error = 'Discards must be distinct';
            } else if (!draw.discards.every((card) => fixed.includes(card))) {
              error = 'Discards must come from the known hand';
            }
          }
          if (!error && draw.replacements) {
            if (!draw.discards) {
              error = 'Replacements require the exact discarded cards';
            } else if (draw.replacements.length !== draw.discardCount) {
              error = 'Replacement count must match the number of discards';
            } else if (new Set(draw.replacements).size !== draw.replacements.length) {
              error = 'Replacements must be distinct';
            } else {
              for (const card of draw.replacements) {
                if (!Number.isInteger(card) || card < 0 || card > 51) {
                  error = 'Replacement contains an invalid card';
                  break;
                }
                if (knownUsed.has(card)) {
                  error = 'Replacement collides with a known card';
                  break;
                }
              }
            }
          }
          if (!error) {
            if (draw.discards) for (const card of draw.discards) knownUsed.add(card);
            if (draw.replacements) for (const card of draw.replacements) knownUsed.add(card);
          }
        }
      }

      if (error) {
        errors.push({
          code: 'ILLEGAL_DRAW',
          message: error,
          actionId: action.id,
          seatId: action.seatId,
        });
        break;
      }
      replay.actionContexts.push(actionContext);
      drawnSeats.add(seat.id);
      toAct = findNextDrawer(seats, seat.id, drawnSeats);
      roundClosed = toAct === null;
      currentBet = 0;
      continue;
    }

    switch (action.kind) {
      case 'draw': {
        error = 'A draw action is only legal during the draw round';
        break;
      }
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
        let full = action.amount >= hand.bigBlind;

        if (rules.structure === 'fixed-limit') {
          if (raiseCapReached(rules, betsThisStreet)) {
            error = 'The betting round is capped';
            break;
          }
          const unit = betUnitForStreet(spec, street, rules);
          if (action.amount > unit) {
            error = `Fixed-limit bet is ${unit}`;
            break;
          }
          if (action.amount < unit && !isAllIn) {
            error = `Fixed-limit bet is ${unit}`;
            break;
          }
          full = action.amount >= unit;
        } else if (rules.structure === 'pot-limit') {
          const max = potLimitMaxBet(seat.stack, potBefore);
          if (action.amount > max) {
            error = `Pot-limit maximum bet is ${max}`;
            break;
          }
          if (action.amount < hand.bigBlind && !isAllIn) {
            error = `Minimum bet is ${hand.bigBlind}`;
            break;
          }
          full = action.amount >= hand.bigBlind;
        } else if (action.amount < hand.bigBlind && !isAllIn) {
          error = `Minimum bet is ${hand.bigBlind}`;
          break;
        }

        chipIn(seat, contributions, action.amount);
        currentBet = seat.committedStreet;
        if (full) {
          minRaise = action.amount;
          betsThisStreet++;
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
        let full = increment >= minRaise;

        if (rules.structure === 'fixed-limit') {
          if (raiseCapReached(rules, betsThisStreet)) {
            error = 'The betting round is capped';
            break;
          }
          const unit = betUnitForStreet(spec, street, rules);
          const expected = currentBet + unit;
          if (raiseTo > expected) {
            error = `Fixed-limit raise-to is ${expected}`;
            break;
          }
          if (raiseTo < expected && !isAllIn) {
            error = `Fixed-limit raise-to is ${expected}`;
            break;
          }
          full = increment >= unit;
        } else if (rules.structure === 'pot-limit') {
          const maxRaiseTo = potLimitMaxRaiseTo(currentBet, potBefore, seat.committedStreet);
          if (raiseTo > maxRaiseTo) {
            error = `Pot-limit maximum raise-to is ${maxRaiseTo}`;
            break;
          }
          if (!isAllIn && increment < minRaise) {
            error = `Minimum raise increment is ${minRaise}`;
            break;
          }
        } else if (!isAllIn && increment < minRaise) {
          error = `Minimum raise increment is ${minRaise}`;
          break;
        }

        chipIn(seat, contributions, chips);
        currentBet = seat.committedStreet;
        if (full) {
          minRaise = increment;
          betsThisStreet++;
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
                  : action.kind === 'draw'
                    ? 'ILLEGAL_DRAW'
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
  replay.betsThisStreet = betsThisStreet;
  replay.errors = errors;
  return { replay, errors };
}

export function getLegalActions(hand: HandState, replay: Replay, seatId: number): LegalAction[] {
  if (replay.handOver || replay.toAct !== seatId) return [];
  const seat = replay.seats[seatId];
  if (!seat || seat.folded) return [];
  const spec = variantSpec(hand.variant);
  const rules = bettingRulesOf(hand);

  // An all-in seat cannot bet, but it still takes its draw turn.
  if (replay.street === 'draw') {
    return [{ kind: 'draw', min: 0, max: spec.holeCards }];
  }
  if (seat.allIn || seat.stack <= 0) return [];

  const toCall = Math.max(0, replay.currentBet - seat.committedStreet);
  const actions: LegalAction[] = [];
  const potBefore = replay.grossPot;
  if (toCall === 0) {
    actions.push({ kind: 'check' });
    if (rules.structure === 'fixed-limit') {
      if (!raiseCapReached(rules, replay.betsThisStreet ?? 0)) {
        const amount = Math.min(betUnitForStreet(spec, replay.street, rules), seat.stack);
        actions.push({ kind: 'bet', min: amount, max: amount });
      }
    } else {
      const max =
        rules.structure === 'pot-limit' ? potLimitMaxBet(seat.stack, potBefore) : seat.stack;
      if (max > 0) {
        actions.push({ kind: 'bet', min: Math.min(hand.bigBlind, max), max });
      }
    }
  } else {
    actions.push({ kind: 'fold' });
    actions.push({ kind: 'call', amount: Math.min(toCall, seat.stack) });
    if (!seat.actedSinceRaise && !raiseCapReached(rules, replay.betsThisStreet ?? 0)) {
      const allInRaiseTo = seat.committedStreet + seat.stack;
      let maxRaiseTo = allInRaiseTo;
      if (rules.structure === 'pot-limit') {
        maxRaiseTo = Math.min(
          maxRaiseTo,
          potLimitMaxRaiseTo(replay.currentBet, potBefore, seat.committedStreet),
        );
      } else if (rules.structure === 'fixed-limit') {
        const expected = replay.currentBet + betUnitForStreet(spec, replay.street, rules);
        maxRaiseTo = Math.min(maxRaiseTo, expected);
      }
      if (maxRaiseTo > replay.currentBet) {
        const minRaiseTo =
          rules.structure === 'fixed-limit'
            ? maxRaiseTo
            : Math.min(replay.currentBet + replay.minRaise, maxRaiseTo);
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

/** Community cards visible after a street; zero for draw variants. */
export function visibleBoardCount(street: Street): number {
  if (street === 'predraw' || street === 'draw' || street === 'postdraw') return 0;
  if (street === 'preflop') return 0;
  if (street === 'flop') return 3;
  if (street === 'turn') return 4;
  return 5;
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

/**
 * Legal actions for the first actor on a street that has not been recorded yet.
 *
 * The replay's `toAct` is null while a round is closed, so the entry form and the
 * EV panel synthesise the same opening check/bet menu from this helper.
 */
export function firstActionOnStreet(
  hand: HandState,
  replay: Replay,
  seatId: number,
  street: Street,
): LegalAction[] {
  const seat = replay.seats[seatId];
  if (!seat || seat.folded || seat.allIn || seat.stack <= 0) return [];
  const spec = variantSpec(hand.variant);
  const rules = bettingRulesOf(hand);
  const actions: LegalAction[] = [{ kind: 'check' }];
  if (rules.structure === 'fixed-limit') {
    const amount = Math.min(betUnitForStreet(spec, street, rules), seat.stack);
    if (amount > 0) actions.push({ kind: 'bet', min: amount, max: amount });
  } else {
    const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
    const max = rules.structure === 'pot-limit' ? Math.min(seat.stack, pot) : seat.stack;
    if (max > 0) actions.push({ kind: 'bet', min: Math.min(hand.bigBlind, max), max });
  }
  return actions;
}

export interface NextActorContext {
  street: Street;
  seatId: number | null;
}

/** The street and actor that the next recorded action will belong to. */
export function nextActorContext(
  spec: VariantSpec,
  replay: Replay,
  buttonSeatId: number,
): NextActorContext {
  if (replay.handOver) return { street: replay.street, seatId: null };
  const lastStreet = spec.streets[spec.streets.length - 1]!;
  if (!replay.roundClosed || replay.street === lastStreet) {
    return { street: replay.street, seatId: replay.toAct };
  }
  const street = nextStreetFor(spec, replay.street);
  if (street === 'draw') {
    // The draw round includes all-in seats; `firstToActOnNewStreet` skips them. Use the same
    // drawer rule as replay, starting left of the button at the predraw-to-draw transition.
    const drawn = new Set<number>();
    for (const context of replay.actionContexts) {
      if (context.street === 'draw') drawn.add(context.seatId);
    }
    return { street, seatId: findNextDrawer(replay.seats, buttonSeatId, drawn) };
  }
  return {
    street,
    seatId: firstToActOnNewStreet(replay, buttonSeatId),
  };
}

export { boardSizeForStreet };
