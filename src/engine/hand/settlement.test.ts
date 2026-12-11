import { describe, expect, it } from 'vitest';
import { settleLayerFractional, settleLayerInteger, type ShowdownScore } from './settlement';

const scores = (entries: Array<[number, number]>): ShowdownScore[] =>
  entries.map(([high, low]) => ({ high, low }));

describe('hi/lo settlement', () => {
  it('splits a layer between high and low winners', () => {
    const out = new Float64Array(3);
    settleLayerFractional(
      100,
      [0, 1, 2],
      scores([
        [100, 50],
        [90, 50],
        [80, 0],
      ]),
      out,
    );
    expect([...out]).toEqual([75, 25, 0]);
  });

  it('awards the whole layer to high when no low qualifies', () => {
    const out = new Float64Array(3);
    settleLayerFractional(
      100,
      [0, 1, 2],
      scores([
        [100, 0],
        [90, 0],
        [80, 0],
      ]),
      out,
    );
    expect([...out]).toEqual([100, 0, 0]);
  });

  it('lets one player scoop high and low', () => {
    const out = new Float64Array(2);
    settleLayerFractional(
      100,
      [0, 1],
      scores([
        [100, 70],
        [90, 60],
      ]),
      out,
    );
    expect([...out]).toEqual([100, 0]);
  });

  it('quarters a tied low against a high winner', () => {
    const out = new Float64Array(3);
    settleLayerFractional(
      100,
      [0, 1, 2],
      scores([
        [100, 0],
        [90, 70],
        [80, 70],
      ]),
      out,
    );
    expect([...out]).toEqual([50, 25, 25]);
  });

  it('gives the high half the odd chip in integer settlement', () => {
    const settlement = settleLayerInteger(
      101,
      [0, 1],
      scores([
        [100, 70],
        [90, 60],
      ]),
      [0, 1],
    );
    expect(settlement.highPot).toBe(51);
    expect(settlement.lowPot).toBe(50);
    expect(settlement.shares).toEqual([101, 0]);
    expect(settlement.highWinners).toEqual([0]);
    expect(settlement.lowWinners).toEqual([0]);
  });

  it('splits tied halves using the supplied clockwise order', () => {
    const settlement = settleLayerInteger(
      101,
      [0, 1, 2],
      scores([
        [100, 50],
        [90, 50],
        [80, 0],
      ]),
      [1, 2, 0],
    );
    expect(settlement.highPot).toBe(51);
    expect(settlement.lowPot).toBe(50);
    // High goes to player 0; the low tie (players 0 and 1) splits 25 each.
    expect(settlement.shares).toEqual([76, 25, 0]);
  });

  it('distributes odd chips inside a tie by clockwise order', () => {
    const settlement = settleLayerInteger(
      100,
      [0, 1, 2],
      scores([
        [100, 0],
        [100, 0],
        [100, 0],
      ]),
      [2, 0, 1],
    );
    expect(settlement.highPot).toBe(100);
    expect(settlement.lowPot).toBe(0);
    // 100 / 3 = 33 remainder 1; earliest in order is player 2.
    expect(settlement.shares).toEqual([33, 33, 34]);
  });
});
