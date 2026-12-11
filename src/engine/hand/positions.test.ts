import { describe, expect, it } from 'vitest';
import {
  assignPositions,
  bigBlindSeat,
  nextStreet,
  positionOrderFor,
  smallBlindSeat,
  streetIndex,
} from './positions';

describe('positions', () => {
  it('provides a clockwise order for every table size', () => {
    for (let n = 2; n <= 10; n++) {
      const order = positionOrderFor(n);
      expect(order).toHaveLength(n);
      expect(order[0]).toBe('BTN');
      expect(new Set(order).size).toBe(n);
    }
    expect(positionOrderFor(10)).toEqual([
      'BTN',
      'SB',
      'BB',
      'UTG',
      'UTG1',
      'UTG2',
      'MP',
      'MP1',
      'HJ',
      'CO',
    ]);
  });

  it('rotates positions so the button seat is BTN', () => {
    expect(assignPositions(6, 2)).toEqual(['HJ', 'CO', 'BTN', 'SB', 'BB', 'UTG']);
  });

  it('posts blinds correctly, including heads-up', () => {
    expect(smallBlindSeat(2, 0)).toBe(0);
    expect(bigBlindSeat(2, 0)).toBe(1);
    expect(smallBlindSeat(3, 0)).toBe(1);
    expect(bigBlindSeat(3, 0)).toBe(2);
    expect(smallBlindSeat(6, 4)).toBe(5);
    expect(bigBlindSeat(6, 4)).toBe(0);
  });

  it('orders streets', () => {
    expect(streetIndex('preflop')).toBe(0);
    expect(streetIndex('river')).toBe(3);
    expect(nextStreet('preflop')).toBe('flop');
    expect(nextStreet('flop')).toBe('turn');
    expect(nextStreet('turn')).toBe('river');
  });
});
