import type { VariantSpec } from '../variant/registry';
import type { Position, Street } from './types';

/**
 * Position labels in clockwise order starting at the button. Shorter tables skip
 * the earliest positions so the last seats keep their usual names.
 */
const ORDER_BY_COUNT: Record<number, Position[]> = {
  2: ['BTN', 'BB'],
  3: ['BTN', 'SB', 'BB'],
  4: ['BTN', 'SB', 'BB', 'CO'],
  5: ['BTN', 'SB', 'BB', 'UTG', 'CO'],
  6: ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'],
  7: ['BTN', 'SB', 'BB', 'UTG', 'MP', 'HJ', 'CO'],
  8: ['BTN', 'SB', 'BB', 'UTG', 'MP', 'MP1', 'HJ', 'CO'],
  9: ['BTN', 'SB', 'BB', 'UTG', 'UTG1', 'MP', 'MP1', 'HJ', 'CO'],
  10: ['BTN', 'SB', 'BB', 'UTG', 'UTG1', 'UTG2', 'MP', 'MP1', 'HJ', 'CO'],
};

export function positionOrderFor(seatCount: number): Position[] {
  const order = ORDER_BY_COUNT[seatCount];
  if (!order) throw new Error(`Unsupported seat count: ${seatCount}`);
  return order.slice();
}

/** Position per seat index, rotating the clockwise order so index=button has BTN. */
export function assignPositions(seatCount: number, buttonSeatId: number): Position[] {
  if (buttonSeatId < 0 || buttonSeatId >= seatCount) {
    throw new Error(`Invalid button seat: ${buttonSeatId}`);
  }
  const order = positionOrderFor(seatCount);
  return Array.from(
    { length: seatCount },
    (_, index) => order[(index - buttonSeatId + seatCount) % seatCount],
  );
}

export const seatAfter = (seatId: number, seatCount: number): number => (seatId + 1) % seatCount;

export function smallBlindSeat(seatCount: number, buttonSeatId: number): number {
  return seatCount === 2 ? buttonSeatId : seatAfter(buttonSeatId, seatCount);
}

export function bigBlindSeat(seatCount: number, buttonSeatId: number): number {
  return seatAfter(smallBlindSeat(seatCount, buttonSeatId), seatCount);
}

export function streetIndex(street: Street): number {
  switch (street) {
    case 'preflop':
    case 'predraw':
      return 0;
    case 'flop':
    case 'draw':
      return 1;
    case 'turn':
    case 'postdraw':
      return 2;
    default:
      return 3;
  }
}

export function nextStreet(street: Street): Street {
  switch (street) {
    case 'preflop':
      return 'flop';
    case 'flop':
      return 'turn';
    case 'predraw':
      return 'draw';
    case 'draw':
      return 'postdraw';
    default:
      return street === 'turn' ? 'river' : street;
  }
}

export function streetIndexFor(spec: VariantSpec, street: Street): number {
  const index = spec.streets.indexOf(street);
  if (index < 0) throw new Error(`Street '${street}' is not in ${spec.label}`);
  return index;
}

export function nextStreetFor(spec: VariantSpec, street: Street): Street {
  const index = streetIndexFor(spec, street);
  return spec.streets[Math.min(index + 1, spec.streets.length - 1)];
}

export function isBettingStreet(spec: VariantSpec, street: Street): boolean {
  return spec.bettingStreets.includes(street);
}

/** Number of community cards visible after the given street. */
export function boardSizeForStreet(spec: VariantSpec, street: Street): number {
  if (spec.boardCards === 0) return 0;
  const index = spec.bettingStreets.indexOf(street);
  if (index <= 0) return 0;
  let total = 0;
  for (let i = 0; i < index; i++) total += spec.boardDeal[i] ?? 0;
  return total;
}

export function streetLabel(street: Street): string {
  switch (street) {
    case 'predraw':
      return 'Pre-draw';
    case 'draw':
      return 'Draw';
    case 'postdraw':
      return 'Post-draw';
    default:
      return street.charAt(0).toUpperCase() + street.slice(1);
  }
}
