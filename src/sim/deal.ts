import { makeCard, type Card } from '../engine/cards';
import type { BoardState } from '../engine/hand/types';
import { Rng } from '../engine/rng';
import { variantSpec } from '../engine/variant/registry';
import type { VariantId } from '../engine/variant/types';
import { SimError } from './errors';
import type { SimDeal, SimHand, SimTableConfig } from './types';

/**
 * Derive a per-hand seed from the session seed and hand number.
 *
 * Design: hashing both inputs keeps successive hands independent while replaying a hand number
 * reproduces the same deal exactly.
 *
 * @spec S-DET, S-CARDS
 */
export function deriveHandSeed(sessionSeed: number, handNumber: number): number {
  let hash = (sessionSeed ^ Math.imul(handNumber + 1, 0x9e3779b1)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35) >>> 0;
  return (hash ^ (hash >>> 16)) >>> 0;
}

/**
 * Shuffle a full 52-card deck with a seeded Fisher-Yates pass.
 *
 * Design: consuming `rng` in reverse index order yields one permutation of unique cards, so the
 * same seed always produces the same deck.
 *
 * @spec S-CARDS, S-DET
 */
export function shuffledDeck(rng: Rng): Card[] {
  const deck = Array.from({ length: 52 }, (_, card) => card as Card);
  for (let index = deck.length - 1; index > 0; index--) {
    const swap = rng.nextInt(index + 1);
    const card = deck[index];
    deck[index] = deck[swap];
    deck[swap] = card;
  }
  return deck;
}

/**
 * Largest seat count the simulator will deal for a variant.
 *
 * Design: draw seats are capped at 5 because each player can hold a full five-card hand, while
 * board variants allow 10.
 *
 * @spec S-CARDS
 */
export function maxSimSeats(variant: VariantId): number {
  return variant === 'five-card-draw' ? 5 : 10;
}

/**
 * Deal order starting one seat left of the button.
 *
 * Design: returning seat ids rather than cards keeps the order explicit and independent of any
 * RNG state.
 *
 * @spec S-CARDS, S-DET
 */
export function dealOrder(buttonSeatId: number, seatCount: number): number[] {
  return Array.from({ length: seatCount }, (_, offset) => (buttonSeatId + 1 + offset) % seatCount);
}

/**
 * Deal hole cards and board cards for a hand from a seeded deck.
 *
 * Design: the deck is a seeded Fisher-Yates permutation, so every card is unique and the same
 * table seed plus hand number always deals the same hand.
 *
 * @spec S-CARDS, S-DET
 */
export function dealHand(
  table: SimTableConfig,
  handNumber: number,
  buttonSeatId = table.initialButtonSeatId,
): SimDeal {
  const spec = variantSpec(table.variant);
  const seatCount = table.seats.length;
  const holeCards: Card[][] = Array.from({ length: seatCount }, () => []);
  const handSeed = deriveHandSeed(table.seed, handNumber);
  const rng = new Rng(handSeed);
  const deck = shuffledDeck(rng);
  let cursor = 0;
  const next = (): Card => {
    if (cursor >= deck.length)
      throw new SimError('DECK_EXHAUSTED', 'The deck ran out while dealing');
    return deck[cursor++];
  };
  const order = dealOrder(buttonSeatId, seatCount);
  for (let cardIndex = 0; cardIndex < spec.holeCards; cardIndex++) {
    for (const seatId of order) holeCards[seatId].push(next());
  }

  const board: BoardState = { flop: [], turn: null, river: null };
  if (spec.boardCards > 0) {
    board.flop = [next(), next(), next()];
    board.turn = next();
    board.river = next();
  }

  return { holeCards, board, deck, cursor };
}

/**
 * Resolve replacement cards for a draw from the remaining deck cursor.
 *
 * Design: discards must be distinct valid cards, and replacements are taken sequentially so the
 * cursor advances by exactly the number of cards drawn.
 *
 * @spec S-CARDS, S-DET
 */
export function drawReplacements(
  hand: SimHand,
  seatId: number,
  discards: readonly Card[],
): { replacements: Card[]; nextCursor: number } {
  if (discards.length === 0) return { replacements: [], nextCursor: hand.deal.cursor };
  const replacements: Card[] = [];
  let cursor = hand.deal.cursor;
  for (const card of discards) {
    if (!Number.isInteger(card) || card < 0 || card > 51) {
      throw new SimError('INVALID_STATE', 'Draw discards contain an invalid card');
    }
    if (new Set(discards).size !== discards.length) {
      throw new SimError('INVALID_STATE', 'Draw discards must be distinct');
    }
    if (cursor >= hand.deal.deck.length) {
      throw new SimError('DECK_EXHAUSTED', `Seat ${seatId} cannot draw enough replacement cards`);
    }
    replacements.push(hand.deal.deck[cursor++]);
  }
  return { replacements, nextCursor: cursor };
}

/**
 * Build a fresh full card list; useful for tests and deterministic previews.
 *
 * @spec S-CARDS
 */
export function fullDeck(): Card[] {
  return Array.from({ length: 52 }, (_, card) => makeCard(Math.floor(card / 4), card % 4));
}
