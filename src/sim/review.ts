import { formatCard } from '../engine/cards';
import { boardSizeForStreet } from '../engine/hand/positions';
import { variantSpec } from '../engine/variant/registry';
import { variantPresetsFor } from '../engine/variant/presets';
import { formatRange } from '../engine/notation';
import { formatVariantRange } from '../engine/variant/notation';
import { DEFAULT_NEW_SEAT_RANGE } from '../state/rangeDefaults';
import type { ScenarioAction, ScenarioBoard, ScenarioDefinition } from '../examples/types';
import { fullBoard } from './machine';
import type { SimHandSummary } from './types';

const VARIANT_LABEL: Record<SimHandSummary['table']['variant'], string> = {
  holdem: "No-limit Hold'em",
  'omaha-hilo': 'Omaha Hi-Lo',
  'five-card-draw': '5-card draw',
};

function seatRange(hand: SimHandSummary, seatId: number): string {
  const seat = hand.seats[seatId]!;
  if (hand.table.variant === 'holdem') {
    return seat.range.variant === 'holdem'
      ? formatRange(seat.range.weights) || DEFAULT_NEW_SEAT_RANGE
      : DEFAULT_NEW_SEAT_RANGE;
  }
  if (seat.range.variant !== 'holdem') return formatVariantRange(seat.range.range);
  const fallback = variantPresetsFor(hand.table.variant)[0];
  return fallback?.notation ?? DEFAULT_NEW_SEAT_RANGE;
}

function cardString(cards: readonly number[]): string {
  return cards.map(formatCard).join(' ');
}

function reviewBoard(hand: SimHandSummary): ScenarioBoard | undefined {
  if (hand.table.variant === 'five-card-draw' || !hand.result) return undefined;
  if (hand.result.reason === 'showdown') {
    const cards = fullBoard(hand);
    return {
      flop: cardString(cards.slice(0, 3)),
      turn: cards[3] !== undefined ? formatCard(cards[3]) : undefined,
      river: cards[4] !== undefined ? formatCard(cards[4]) : undefined,
    };
  }
  const lastStreet = hand.actions[hand.actions.length - 1]?.street ?? 'preflop';
  const size = boardSizeForStreet(variantSpec(hand.table.variant), lastStreet);
  const cards = fullBoard(hand).slice(0, size);
  if (cards.length < 3) return undefined;
  return {
    flop: cardString(cards.slice(0, 3)),
    turn: cards[3] !== undefined ? formatCard(cards[3]) : undefined,
    river: cards[4] !== undefined ? formatCard(cards[4]) : undefined,
  };
}

function reviewActions(hand: SimHandSummary): ScenarioAction[] {
  const heroId = hand.table.heroSeatId;
  return hand.actions.map((action) => {
    const exchange = hand.draws.find((entry) => entry.actionId === action.id);
    const includeExactDraw = action.kind === 'draw' && heroId !== null && action.seatId === heroId;
    return {
      street: action.street,
      seatId: action.seatId,
      kind: action.kind,
      amount:
        action.kind === 'check' || action.kind === 'fold' || action.kind === 'draw'
          ? undefined
          : action.amount,
      raiseTo: action.raiseTo,
      source: action.range.kind === 'model' ? 'model' : 'carry',
      draw: action.draw
        ? {
            discardCount: action.draw.discardCount,
            discards: includeExactDraw && exchange ? cardString(exchange.discards) : undefined,
            replacements:
              includeExactDraw && exchange ? cardString(exchange.replacements) : undefined,
          }
        : undefined,
    };
  });
}

/**
 * Title shown when a saved hand is loaded for review.
 *
 * Design: the number and variant label are enough to identify the hand without exposing cards.
 *
 * @spec L-LOAD
 */
export function reviewTitle(hand: SimHandSummary): string {
  return `Simulated hand #${hand.handNumber} · ${VARIANT_LABEL[hand.table.variant]}`;
}

/**
 * Convert a saved hand summary into a loadable review scenario.
 *
 * Design: hidden draws are reduced to count-only, opponent cards are display-only revealed
 * cards, and only the hero's hole cards become part of the scenario.
 *
 * @spec L-REVEAL, L-LOAD
 */
export function buildReviewScenario(
  hand: SimHandSummary,
  options: { revealOpponents: boolean; focusSeatId?: number },
): ScenarioDefinition {
  const heroId = hand.table.heroSeatId;
  const seats = hand.seats.map((seat) => ({
    label: seat.label,
    stack: seat.stack,
    profileId: seat.style,
    range: seatRange(hand, seat.id),
    holeCards: heroId === seat.id ? cardString(hand.deal.holeCards[seat.id]) : undefined,
    revealedHoleCards:
      options.revealOpponents && heroId !== seat.id
        ? cardString(hand.currentHoleCards[seat.id])
        : undefined,
  }));
  const focusSeatId =
    options.focusSeatId ?? heroId ?? hand.actions[hand.actions.length - 1]?.seatId ?? 0;
  return {
    version: 1,
    id: hand.id,
    title: reviewTitle(hand),
    blurb: `Seed ${hand.handSeed} · ${hand.seats.length} seats · ${hand.result?.reason ?? 'completed'} · review loaded with ${options.revealOpponents ? 'revealed' : 'hidden'} opponent cards.`,
    variant: hand.table.variant,
    betting: hand.table.betting,
    fixedLimit: hand.table.fixedLimit,
    seats,
    buttonSeatId: hand.buttonSeatId,
    smallBlind: hand.table.smallBlind,
    bigBlind: hand.table.bigBlind,
    ante: hand.table.ante,
    board: reviewBoard(hand),
    actions: reviewActions(hand),
    trust: hand.table.trust,
    precision: hand.table.precision,
    focus: {
      seatId: focusSeatId,
      actionIndex: hand.actions.length > 0 ? hand.actions.length : undefined,
      tab: 'range',
      gridMode: 'posterior',
      setupOpen: false,
    },
  };
}
