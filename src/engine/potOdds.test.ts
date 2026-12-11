import { describe, expect, it } from 'vitest';
import { evaluatePotOdds, evCall, potOddsVerdict, requiredEquity } from './potOdds';

describe('requiredEquity', () => {
  it('computes bet / (pot + 2*bet)', () => {
    expect(requiredEquity(100, 50)).toBeCloseTo(0.25, 12);
    expect(requiredEquity(0, 100)).toBeCloseTo(0.5, 12);
    expect(requiredEquity(150, 75)).toBeCloseTo(0.25, 12);
  });

  it('is zero when there is no bet to call', () => {
    expect(requiredEquity(100, 0)).toBe(0);
  });

  it('rejects negative inputs', () => {
    expect(() => requiredEquity(-1, 10)).toThrow();
    expect(() => requiredEquity(10, -1)).toThrow();
  });
});

describe('evCall', () => {
  it('is zero at the break-even equity', () => {
    const pot = 100;
    const bet = 50;
    expect(evCall(pot, bet, requiredEquity(pot, bet))).toBeCloseTo(0, 10);
  });

  it('is positive above break-even and negative below', () => {
    expect(evCall(100, 50, 0.3)).toBeGreaterThan(0);
    expect(evCall(100, 50, 0.2)).toBeLessThan(0);
  });
});

describe('potOddsVerdict', () => {
  it('calls at or above the required equity', () => {
    expect(potOddsVerdict(0.25, 0.25)).toBe('call');
    expect(potOddsVerdict(0.3, 0.25)).toBe('call');
    expect(potOddsVerdict(0.2, 0.25)).toBe('fold');
  });
});

describe('evaluatePotOdds', () => {
  it('bundles required equity, margin, verdict, and EV', () => {
    const result = evaluatePotOdds(100, 50, 0.3);
    expect(result.requiredEquity).toBeCloseTo(0.25, 12);
    expect(result.margin).toBeCloseTo(0.05, 12);
    expect(result.verdict).toBe('call');
    expect(result.evCall).toBeCloseTo(0.3 * 150 - 0.7 * 50, 12);
  });
});
