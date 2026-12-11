import { describe, expect, it } from 'vitest';
import { Rng } from '../engine/rng';
import { dealHand, deriveHandSeed, drawReplacements, maxSimSeats, shuffledDeck } from './deal';
import { createDefaultTableConfig, defaultSeatConfig } from './defaults';
import type { SimHand, SimTableConfig } from './types';

function table(variant: SimTableConfig['variant'], seatCount: number): SimTableConfig {
  const base = createDefaultTableConfig(seatCount);
  return {
    ...base,
    variant,
    seats: Array.from({ length: seatCount }, (_, index) => defaultSeatConfig(index, 0)),
  };
}

function allDealt(deal: ReturnType<typeof dealHand>): number[] {
  return [
    ...deal.holeCards.flat(),
    ...deal.board.flop,
    ...(deal.board.turn !== null ? [deal.board.turn] : []),
    ...(deal.board.river !== null ? [deal.board.river] : []),
  ];
}

describe('deterministic dealing', () => {
  it('produces the same deal for the same hand seed', () => {
    const config = table('holdem', 6);
    const first = dealHand(config, 1);
    const second = dealHand(config, 1);
    expect(second.holeCards).toEqual(first.holeCards);
    expect(second.board).toEqual(first.board);
    expect(second.deck).toEqual(first.deck);
  });

  it('changes the deal when the session seed or hand number changes', () => {
    const config = table('holdem', 6);
    expect(dealHand({ ...config, seed: config.seed + 1 }, 1).holeCards).not.toEqual(
      dealHand(config, 1).holeCards,
    );
    expect(dealHand(config, 2).holeCards).not.toEqual(dealHand(config, 1).holeCards);
    expect(deriveHandSeed(config.seed, 2)).not.toBe(deriveHandSeed(config.seed, 1));
  });

  it('deals unique cards and the right counts for every variant', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      const seatCount = variant === 'five-card-draw' ? 5 : 6;
      const deal = dealHand(table(variant, seatCount), 3);
      const cards = allDealt(deal);
      expect(new Set(cards).size).toBe(cards.length);
      const holeSize = variant === 'holdem' ? 2 : variant === 'omaha-hilo' ? 4 : 5;
      expect(deal.holeCards).toHaveLength(seatCount);
      expect(deal.holeCards.every((hand) => hand.length === holeSize)).toBe(true);
      if (variant === 'five-card-draw') {
        expect(deal.board.flop).toHaveLength(0);
        expect(deal.board.turn).toBeNull();
      } else {
        expect(deal.board.flop).toHaveLength(3);
        expect(deal.board.turn).not.toBeNull();
        expect(deal.board.river).not.toBeNull();
      }
    }
  });

  it('deals clockwise from the button', () => {
    const config = table('holdem', 4);
    const deal = dealHand(config, 1, 2);
    const shuffled = shuffledDeck(new Rng(deriveHandSeed(config.seed, 1)));
    expect(deal.holeCards[3][0]).toBe(shuffled[0]);
    expect(deal.holeCards[0][0]).toBe(shuffled[1]);
    expect(deal.holeCards[1][0]).toBe(shuffled[2]);
    expect(deal.holeCards[2][0]).toBe(shuffled[3]);
  });

  it('caps draw tables at five seats', () => {
    expect(maxSimSeats('five-card-draw')).toBe(5);
    expect(maxSimSeats('holdem')).toBe(10);
    expect(maxSimSeats('omaha-hilo')).toBe(10);
  });

  it('draw replacements come from the remaining deck without duplicates', () => {
    const config = table('five-card-draw', 5);
    const deal = dealHand(config, 1);
    const draws = deal.holeCards[0].slice(0, 2);
    const hand = {
      deal,
      seats: config.seats.map((seat, id) => ({
        ...seat,
        id,
        stack: seat.startingStack,
        position: 'BTN' as const,
        startingRange: new Uint8Array(169),
        variantRange: null,
        rangeNotation: '',
      })),
    } as unknown as SimHand;
    const { replacements, nextCursor } = drawReplacements(hand, 0, draws);
    expect(replacements).toHaveLength(2);
    expect(nextCursor).toBe(deal.cursor + 2);
    const used = new Set([...deal.holeCards.flat(), ...draws, ...replacements]);
    expect(used.size).toBe(deal.holeCards.flat().length + replacements.length);
  });
});
