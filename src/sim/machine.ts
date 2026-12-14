import type { Card } from '../engine/cards';
import { bettingRulesOf, betUnitForStreet } from '../engine/hand/betting';
import { evaluate5, evaluateBest } from '../engine/evaluator';
import { evaluateOmaha } from '../engine/evaluatorOmaha';
import { describeHand } from '../engine/handLabels';
import { assignPositions, nextStreetFor } from '../engine/hand/positions';
import {
  firstToActOnNewStreet,
  getLegalActions,
  replayHand,
  visibleBoard,
  visibleBoardCount,
} from '../engine/hand/replay';
import {
  settleLayerInteger,
  type LayerSettlement,
  type ShowdownScore,
} from '../engine/hand/settlement';
import type {
  ActionRecord,
  BoardState,
  HandState,
  LegalAction,
  Replay,
  ReplayError,
  Seat,
  Street,
} from '../engine/hand/types';
import { formatRange } from '../engine/notation';
import { formatVariantRange } from '../engine/variant/notation';
import { variantSpec } from '../engine/variant/registry';
import { deriveHoldemPrior, deriveVariantPrior } from '../engine/range/priorModel';
import { defaultPriorFor } from '../state/prior';
import { holdemRangeFor } from '../state/rangeDefaults';
import { dealHand, deriveHandSeed, drawReplacements } from './deal';
import { SimError } from './errors';
import type {
  SimChoice,
  SimDeal,
  SimDrawExchange,
  SimHand,
  SimHandResult,
  SimHandSeat,
  SimPhase,
  SimSeatRuntime,
  SimTableConfig,
} from './types';

export type HandView = {
  revealSeatIds: ReadonlySet<number> | 'all';
  drawDetailSeatIds: ReadonlySet<number> | 'all';
  board: 'full' | 'revealed';
};

const FULL_VIEW: HandView = {
  revealSeatIds: 'all',
  drawDetailSeatIds: 'all',
  board: 'full',
};

/**
 * Build the card view for a seat watching a hand.
 *
 * Design: only the requesting seat's hole cards and draw details are revealed, so hidden cards
 * never leak into a public state.
 *
 * @spec S-CARDS
 */
export function publicViewFor(seatId: number): HandView {
  return {
    revealSeatIds: new Set([seatId]),
    drawDetailSeatIds: new Set([seatId]),
    board: 'full',
  };
}

function viewHas(view: ReadonlySet<number> | 'all', seatId: number): boolean {
  return view === 'all' || view.has(seatId);
}

/**
 * Split a flat board list into flop, turn, and river slots.
 *
 * Design: preserving the canonical slot shape lets partial boards round-trip through the engine.
 *
 * @spec S-CARDS
 */
export function boardStateFor(cards: readonly Card[]): BoardState {
  return {
    flop: cards.slice(0, 3),
    turn: cards.length >= 4 ? cards[3] : null,
    river: cards.length >= 5 ? cards[4] : null,
  };
}

/**
 * Return every board card dealt for a hand.
 *
 * Design: reading through the river guarantees settlement sees the complete board regardless of
 * how much has been revealed on screen.
 *
 * @spec S-CARDS
 */
export function fullBoard(hand: SimHand): Card[] {
  return visibleBoard(hand.deal.board, 'river');
}

/**
 * Project a simulated hand into the engine's hand state.
 *
 * Design: the view decides which hole cards and draw exchanges are exposed, so the same hand can
 * be replayed privately or fully.
 *
 * @spec S-CARDS, S-PHASE
 */
export function toHandState(hand: SimHand, view: HandView = FULL_VIEW): HandState {
  const actions: ActionRecord[] = hand.actions.map((action) => {
    if (action.kind !== 'draw' || !action.draw) return { ...action };
    const exchange = hand.draws.find((entry) => entry.actionId === action.id);
    if (!exchange || !viewHas(view.drawDetailSeatIds, action.seatId)) {
      return {
        ...action,
        draw: { discardCount: action.draw.discardCount },
      };
    }
    return {
      ...action,
      draw: {
        discardCount: exchange.discardCount,
        discards: exchange.discards.slice(),
        replacements: exchange.replacements.slice(),
      },
    };
  });

  const seats: Seat[] = hand.seats.map((seat) => {
    const fixedHand =
      viewHas(view.revealSeatIds, seat.id) && hand.deal.holeCards[seat.id]
        ? hand.deal.holeCards[seat.id].slice()
        : undefined;
    return {
      id: seat.id,
      label: seat.label,
      stack: seat.stack,
      startingRange: seat.startingRange,
      variantRange: seat.variantRange ?? undefined,
      profileId: seat.style,
      fixedHand,
    };
  });

  let board = hand.deal.board;
  if (view.board === 'revealed') {
    const cards = fullBoard(hand).slice(0, hand.revealedBoardCount);
    board = boardStateFor(cards);
  }

  return {
    variant: hand.table.variant,
    betting: hand.table.betting,
    fixedLimit: hand.table.fixedLimit,
    seats,
    buttonSeatId: hand.buttonSeatId,
    smallBlind: hand.table.smallBlind,
    bigBlind: hand.table.bigBlind,
    ante: hand.table.ante,
    board,
    actions,
  };
}

/**
 * Replay a hand's action transcript through the engine.
 *
 * Design: replay is pure and total, returning errors alongside the partial replay so callers can
 * validate without throwing.
 *
 * @spec S-REDUCE, S-DET
 */
export function deriveReplay(hand: SimHand): { replay: Replay; errors: ReplayError[] } {
  return replayHand(toHandState(hand, FULL_VIEW));
}

function liveReplaySeats(replay: Replay) {
  return replay.seats.filter((seat) => !seat.folded);
}

function allLiveAllIn(replay: Replay): boolean {
  const live = liveReplaySeats(replay);
  return live.length > 0 && live.every((seat) => seat.allIn || seat.stack <= 0);
}

/**
 * Resolve the street the hand is logically on after a closed round.
 *
 * Design: the replay reports the round just closed, so this advances to the next street only
 * when the round is complete and the hand is still live.
 *
 * @spec S-PHASE
 */
export function logicalStreet(hand: SimHand, replay: Replay): Street {
  if (!replay.roundClosed || replay.handOver) return replay.street;
  const spec = variantSpec(hand.table.variant);
  if (replay.street === 'predraw') return 'draw';
  if (replay.street === 'draw') return 'postdraw';
  if (replay.street === 'river' || replay.street === 'postdraw') return replay.street;
  return nextStreetFor(spec, replay.street);
}

function nextDrawer(hand: SimHand, replay: Replay): number | null {
  const count = replay.seats.length;
  for (let offset = 1; offset <= count; offset++) {
    const seatId = (hand.buttonSeatId + offset) % count;
    const seat = replay.seats[seatId];
    if (seat && !seat.folded) return seatId;
  }
  return null;
}

/**
 * Identify the seat that must act next, if any.
 *
 * Design: an open round names the actor directly; a closed round advances to the draw drawer or
 * the first seat on the next street, returning null when the hand is over or all-in.
 *
 * @spec S-PHASE, S-DET
 */
export function currentActor(hand: SimHand, replay: Replay): number | null {
  if (replay.handOver) return null;
  if (!replay.roundClosed) return replay.toAct;
  const street = logicalStreet(hand, replay);
  if (street === 'draw') return nextDrawer(hand, replay);
  if (street === replay.street) return null;
  if (allLiveAllIn(replay)) return null;
  return firstToActOnNewStreet(replay, hand.buttonSeatId);
}

/**
 * List the legal actions for a seat at the current logical node.
 *
 * Design: `getLegalActions` describes the open round; when the round is closed this builds the
 * first actions of the next street, mirroring the engine's street reset.
 *
 * @spec S-PHASE, S-DET
 */
export function legalActionsAtNode(hand: SimHand, replay: Replay, seatId: number): LegalAction[] {
  if (!replay.roundClosed) {
    return getLegalActions(toHandState(hand, FULL_VIEW), replay, seatId);
  }
  const street = logicalStreet(hand, replay);
  if (street === replay.street) return [];
  const seat = replay.seats[seatId];
  if (!seat || seat.folded) return [];
  const spec = variantSpec(hand.table.variant);
  if (street === 'draw') return [{ kind: 'draw', min: 0, max: spec.holeCards }];
  if (seat.allIn || seat.stack <= 0 || allLiveAllIn(replay)) return [];
  const rules = bettingRulesOf(toHandState(hand, FULL_VIEW));
  const actions: LegalAction[] = [{ kind: 'check' }];
  if (rules.structure === 'fixed-limit') {
    const amount = Math.min(betUnitForStreet(spec, street, rules), seat.stack);
    if (amount > 0) actions.push({ kind: 'bet', min: amount, max: amount });
  } else {
    const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
    const max = rules.structure === 'pot-limit' ? Math.min(seat.stack, pot) : seat.stack;
    if (max > 0) actions.push({ kind: 'bet', min: Math.min(hand.table.bigBlind, max), max });
  }
  return actions;
}

/**
 * Board cards visible up to and including a street.
 *
 * Design: the prefix is derived from the deal rather than the reveal counter so street logic
 * cannot see cards it has not reached.
 *
 * @spec S-CARDS, S-PHASE
 */
export function visibleBoardFor(hand: SimHand, street: Street): Card[] {
  return visibleBoard(hand.deal.board, street);
}

function phaseFor(hand: SimHand, replay: Replay): { phase: SimPhase; revealedBoardCount: number } {
  const spec = variantSpec(hand.table.variant);
  const actor = currentActor(hand, replay);
  const logical = logicalStreet(hand, replay);
  const allIn = allLiveAllIn(replay);
  const heroId = hand.table.heroSeatId;

  if (replay.handOver) {
    return { phase: 'complete', revealedBoardCount: visibleBoardCount(replay.street) };
  }
  if (allIn && logical === 'draw') {
    return { phase: 'acting', revealedBoardCount: 0 };
  }
  if (allIn && spec.hasDrawPhase) {
    return { phase: 'complete', revealedBoardCount: 0 };
  }
  if (allIn) {
    return {
      phase: 'all-in-runout',
      revealedBoardCount: visibleBoardCount(replay.street),
    };
  }
  if (actor === null) {
    return {
      phase: 'complete',
      revealedBoardCount: visibleBoardCount(replay.street),
    };
  }
  const revealedBoardCount = visibleBoardCount(logical);
  if (heroId !== null && actor === heroId && !hand.table.autoPlayHero) {
    return { phase: 'awaiting-hero', revealedBoardCount };
  }
  return { phase: 'acting', revealedBoardCount };
}

/**
 * Recompute the phase and revealed board count for a hand.
 *
 * Design: phase is derived from the replay rather than stored by callers, so every transition
 * ends with one authoritative refresh.
 *
 * @spec S-PHASE, S-DET
 */
export function refreshHand(hand: SimHand): SimHand {
  const { replay, errors } = deriveReplay(hand);
  if (errors.length > 0) {
    return {
      ...hand,
      error: `${errors[0].code}: ${errors[0].message}`,
      phase: 'complete',
    };
  }
  const { phase, revealedBoardCount } = phaseFor(hand, replay);
  return { ...hand, phase, revealedBoardCount, error: null };
}

function legalActionMatches(legal: readonly LegalAction[], choice: SimChoice): boolean {
  return legal.some((action) => {
    if (action.kind !== choice.kind) return false;
    if (action.kind === 'call' && choice.kind === 'call') return action.amount === choice.amount;
    if (action.kind === 'bet' && choice.kind === 'bet') {
      return choice.amount >= action.min && choice.amount <= action.max;
    }
    if (action.kind === 'raise' && choice.kind === 'raise') {
      return choice.raiseTo >= action.minRaiseTo && choice.raiseTo <= action.maxRaiseTo;
    }
    if (action.kind === 'draw' && choice.kind === 'draw') {
      return choice.discards.length >= action.min && choice.discards.length <= action.max;
    }
    return true;
  });
}

function actionRecordFor(
  hand: SimHand,
  choice: SimChoice,
  street: Street,
  seatId: number,
  exactDraw: SimDrawExchange | null,
): ActionRecord {
  const base = {
    id: hand.actions.length + 1,
    street,
    seatId,
    amount: 0,
    source: choice.kind === 'draw' ? ('carry' as const) : ('model' as const),
  };
  switch (choice.kind) {
    case 'fold':
    case 'check':
      return { ...base, kind: choice.kind };
    case 'call':
      return { ...base, kind: 'call', amount: choice.amount };
    case 'bet':
      return { ...base, kind: 'bet', amount: choice.amount };
    case 'raise':
      return { ...base, kind: 'raise', raiseTo: choice.raiseTo };
    case 'draw':
      return {
        ...base,
        kind: 'draw',
        draw: {
          discardCount: exactDraw?.discardCount ?? choice.discards.length,
        },
      };
  }
}

export type AppendResult = { ok: true; hand: SimHand } | { ok: false; error: SimError };

/**
 * Append a validated choice to a hand's transcript.
 *
 * Design: legality and draw replacements are checked before any state is mutated, so an illegal
 * action leaves the hand untouched.
 *
 * @spec S-REDUCE, S-DET
 */
export function appendAction(hand: SimHand, choice: SimChoice): AppendResult {
  const { replay, errors } = deriveReplay(hand);
  if (errors.length > 0) {
    return {
      ok: false,
      error: new SimError('INVALID_STATE', `${errors[0].code}: ${errors[0].message}`),
    };
  }
  const seatId = currentActor(hand, replay);
  if (seatId === null) {
    return { ok: false, error: new SimError('INVALID_STATE', 'No seat is to act') };
  }
  const street = logicalStreet(hand, replay);
  const legal = legalActionsAtNode(hand, replay, seatId);
  if (!legalActionMatches(legal, choice)) {
    return {
      ok: false,
      error: new SimError('ILLEGAL_ACTION', `The ${choice.kind} action is not legal here`),
    };
  }

  let exactDraw: SimDrawExchange | null = null;
  let currentHoleCards = hand.currentHoleCards;
  let deal: SimDeal = hand.deal;
  if (choice.kind === 'draw') {
    const discards = choice.discards.slice();
    if (new Set(discards).size !== discards.length) {
      return {
        ok: false,
        error: new SimError('ILLEGAL_ACTION', 'Draw discards must be distinct'),
      };
    }
    if (!discards.every((card) => hand.currentHoleCards[seatId].includes(card))) {
      return {
        ok: false,
        error: new SimError('ILLEGAL_ACTION', 'Draw discards must come from the known hand'),
      };
    }
    try {
      const { replacements, nextCursor } = drawReplacements(hand, seatId, discards);
      exactDraw = {
        actionId: hand.actions.length + 1,
        seatId,
        discardCount: discards.length,
        discards,
        replacements,
      };
      deal = { ...hand.deal, cursor: nextCursor };
      const kept = hand.currentHoleCards[seatId].filter((card) => !discards.includes(card));
      currentHoleCards = hand.currentHoleCards.map((cards, index) =>
        index === seatId ? [...kept, ...replacements] : cards,
      );
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof SimError
            ? error
            : new SimError('INVALID_STATE', 'The draw could not be completed'),
      };
    }
  }

  const action = actionRecordFor(hand, choice, street, seatId, exactDraw);
  const candidate: SimHand = {
    ...hand,
    actions: [...hand.actions, action],
    draws: exactDraw ? [...hand.draws, exactDraw] : hand.draws,
    currentHoleCards,
    deal,
  };
  const validation = deriveReplay(candidate);
  if (validation.errors.length > 0) {
    return {
      ok: false,
      error: new SimError(
        'ILLEGAL_ACTION',
        `${validation.errors[0].code}: ${validation.errors[0].message}`,
      ),
    };
  }
  return { ok: true, hand: refreshHand(candidate) };
}

function oddChipOrder(seatCount: number, buttonSeatId: number): number[] {
  return Array.from({ length: seatCount }, (_, offset) => (buttonSeatId + 1 + offset) % seatCount);
}

function scoreFor(hand: SimHand, replay: Replay, seatId: number, board: Card[]): ShowdownScore {
  const live = replay.seats[seatId];
  if (live.folded) return { high: 0, low: 0 };
  const cards = hand.currentHoleCards[seatId];
  if (hand.table.variant === 'omaha-hilo') {
    const score = evaluateOmaha(cards, board);
    return { high: score.high, low: score.low };
  }
  if (hand.table.variant === 'five-card-draw') {
    if (cards.length !== 5) throw new SimError('INVALID_STATE', 'Draw seat must hold five cards');
    return {
      high: evaluate5(cards[0], cards[1], cards[2], cards[3], cards[4]),
      low: 0,
    };
  }
  return { high: evaluateBest([...cards, ...board]), low: 0 };
}

/**
 * Settle a completed hand into per-seat chip results.
 *
 * Design: each pot layer is awarded once and chips are conserved, so shares plus returns equal
 * contributions and final stacks stay constant.
 *
 * @spec S-CHIPS, S-DET
 */
export function settleHand(hand: SimHand): SimHandResult {
  const { replay, errors } = deriveReplay(hand);
  if (errors.length > 0) {
    throw new SimError('INVALID_STATE', `${errors[0].code}: ${errors[0].message}`);
  }
  const seatCount = hand.seats.length;
  const live = liveReplaySeats(replay);
  const board = fullBoard(hand);
  if (live.length > 1 && !variantSpec(hand.table.variant).hasDrawPhase && board.length < 5) {
    throw new SimError('INVALID_STATE', 'A showdown needs five board cards');
  }
  const scores: ShowdownScore[] =
    live.length > 1
      ? Array.from({ length: seatCount }, (_, seatId) => scoreFor(hand, replay, seatId, board))
      : Array.from({ length: seatCount }, () => ({ high: 0, low: 0 }));
  const shares = new Array<number>(seatCount).fill(0);
  const layerResults: LayerSettlement[] = [];
  const order = oddChipOrder(seatCount, hand.buttonSeatId);
  const layers = replay.pot.layers;

  for (const layer of layers) {
    if (live.length === 1) {
      const winner = live[0].id;
      const layerShares = new Array<number>(seatCount).fill(0);
      layerShares[winner] = layer.amount;
      shares[winner] += layer.amount;
      layerResults.push({
        amount: layer.amount,
        highWinners: [winner],
        lowWinners: [],
        highPot: layer.amount,
        lowPot: 0,
        shares: layerShares,
      });
      continue;
    }
    const settlement = settleLayerInteger(layer.amount, layer.eligibleSeatIds, scores, order);
    for (let seatId = 0; seatId < seatCount; seatId++) shares[seatId] += settlement.shares[seatId];
    layerResults.push(settlement);
  }

  const returns = replay.pot.returns.slice();
  const net = hand.seats.map(
    (_, seatId) => shares[seatId] + returns[seatId] - replay.contributions[seatId],
  );
  const finalStacks = hand.seats.map((seat, seatId) => seat.stack + net[seatId]);
  const winners = Array.from({ length: seatCount }, (_, seatId) => seatId).filter(
    (seatId) => shares[seatId] > 0,
  );
  const showdown =
    live.length > 1
      ? live.map((seat) => {
          const score = scores[seat.id];
          return {
            seatId: seat.id,
            holeCards: hand.currentHoleCards[seat.id].slice(),
            high: score.high,
            low: score.low,
            highLabel: describeHand(score.high),
            lowLabel: score.low > 0 ? '8-or-better low' : null,
          };
        })
      : undefined;

  return {
    reason: live.length === 1 ? 'fold' : 'showdown',
    winners,
    shares,
    returns,
    net,
    finalStacks,
    pot: layers.reduce((sum, layer) => sum + layer.amount, 0),
    grossPot: replay.grossPot,
    layers: layers.map((layer) => ({ ...layer, eligibleSeatIds: [...layer.eligibleSeatIds] })),
    layerResults,
    showdown,
  };
}

/**
 * Start a new hand with fresh positions, ranges, and a dealt deck.
 *
 * Design: stacks carry over while the seed, button, and hand number determine positions and
 * cards, and the finished hand is passed through `refreshHand`.
 *
 * @spec S-CARDS, S-PHASE, S-DET
 */
export function startHand(
  table: SimTableConfig,
  seats: readonly SimSeatRuntime[],
  buttonSeatId: number,
  handNumber: number,
): SimHand {
  const positions = assignPositions(seats.length, buttonSeatId);
  const deal = dealHand(table, handNumber, buttonSeatId);
  const handSeats: SimHandSeat[] = seats.map((seat, id) => {
    const position = positions[id]!;
    const role = defaultPriorFor(position);
    const stackBb = seat.stack / Math.max(1, table.bigBlind);
    const inputs = {
      variant: table.variant,
      position,
      action: role.kind === 'computed' ? role.action : ('open' as const),
      vs: role.kind === 'computed' ? role.vs : undefined,
      stackBb,
      players: seats.length,
    };
    const startingRange =
      table.variant === 'holdem' ? deriveHoldemPrior(inputs).weights : holdemRangeFor(position);
    const variantRange = table.variant === 'holdem' ? null : deriveVariantPrior(inputs).range;
    const rangeNotation =
      table.variant === 'holdem'
        ? formatRange(startingRange)
        : variantRange
          ? formatVariantRange(variantRange)
          : '';
    return {
      ...seat,
      position,
      stack: seat.stack,
      startingRange,
      variantRange,
      rangeNotation,
    };
  });

  return refreshHand({
    handNumber,
    handSeed: deriveHandSeed(table.seed, handNumber),
    table,
    buttonSeatId,
    seats: handSeats,
    deal,
    currentHoleCards: deal.holeCards.map((cards) => cards.slice()),
    actions: [],
    draws: [],
    phase: 'acting',
    revealedBoardCount: 0,
    result: null,
    error: null,
  });
}
