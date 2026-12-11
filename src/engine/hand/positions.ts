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
  return street === 'preflop' ? 0 : street === 'flop' ? 1 : street === 'turn' ? 2 : 3;
}

export function nextStreet(street: Street): Street {
  return street === 'preflop' ? 'flop' : street === 'flop' ? 'turn' : 'river';
}
