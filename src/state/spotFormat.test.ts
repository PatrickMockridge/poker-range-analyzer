import { describe, expect, it } from 'vitest';
import { toHandState } from './analyzerReducer';
import { flopState } from '../test/fixtures/analyzer';
import { parseSpot, serializeSpot } from './spotFormat';

describe('spot format', () => {
  it('round-trips a hand, its seed, and its profiles', () => {
    const state = flopState();
    state.ui.seed = 42;
    state.ui.precision = 'fast';
    state.trust = 0.6;
    const parsed = parseSpot(serializeSpot(state));
    expect(parsed.variant).toBe(state.variant);
    expect(parsed.betting).toBe(state.betting);
    expect(parsed.actions).toHaveLength(state.actions.length);
    expect(parsed.board).toEqual(state.board);
    expect(parsed.ui.seed).toBe(42);
    expect(parsed.ui.precision).toBe('fast');
    expect(parsed.trust).toBeCloseTo(0.6);
    expect(toHandState(parsed).seats[0]!.startingRange).toEqual(
      toHandState(state).seats[0]!.startingRange,
    );
    expect(parsed.seats[0]!.prior).toEqual(state.seats[0]!.prior);
    expect(parsed.seats[1]!.prior).toEqual(state.seats[1]!.prior);

    const zero = flopState();
    zero.trust = 0;
    zero.brush = 0;
    const parsedZero = parseSpot(serializeSpot(zero));
    expect(parsedZero.trust).toBe(0);
    expect(parsedZero.brush).toBe(0);
  });

  it('loads a v1 spot as a manual prior', () => {
    const state = flopState();
    const file = JSON.parse(serializeSpot(state)) as {
      schemaVersion: number;
      seats: Array<Record<string, unknown>>;
    };
    const hand = toHandState(state);
    file.schemaVersion = 1;
    for (const [index, seat] of file.seats.entries()) {
      seat.startingRange = Array.from(hand.seats[index]!.startingRange);
      seat.variantRange = hand.seats[index]!.variantRange ?? null;
      delete seat.prior;
    }
    const parsed = parseSpot(JSON.stringify(file));
    expect(parsed.seats[0]!.prior.basis).toBe('manual');
    expect(toHandState(parsed).seats[0]!.startingRange).toEqual(hand.seats[0]!.startingRange);
  });

  it('loads a v2 computed prior as model state', () => {
    const state = flopState();
    const file = JSON.parse(serializeSpot(state)) as {
      schemaVersion: number;
      seats: Array<Record<string, unknown>>;
    };
    const hand = toHandState(state);
    file.schemaVersion = 2;
    for (const [index, seat] of file.seats.entries()) {
      seat.startingRange = Array.from(hand.seats[index]!.startingRange);
      seat.variantRange = hand.seats[index]!.variantRange ?? null;
      seat.prior = { kind: 'computed', action: '3bet', vs: 'SB' };
    }
    const parsed = parseSpot(JSON.stringify(file));
    expect(parsed.seats[0]!.prior).toMatchObject({ basis: 'model', action: '3bet', vs: 'SB' });
  });

  it('rejects an invalid v3 prior', () => {
    const state = flopState();
    const file = JSON.parse(serializeSpot(state)) as {
      seats: Array<Record<string, unknown>>;
    };
    file.seats[0]!.prior = { basis: 'bogus' };
    expect(() => parseSpot(JSON.stringify(file))).toThrow('invalid prior');
  });

  it('rejects malformed JSON and unknown schema versions', () => {
    expect(() => parseSpot('{')).toThrow('valid JSON');
    const state = flopState();
    const file = JSON.parse(serializeSpot(state)) as Record<string, unknown>;
    file.schemaVersion = 99;
    expect(() => parseSpot(JSON.stringify(file))).toThrow('Unsupported spot schema version');
  });

  it('rejects an action that the replay considers illegal', () => {
    const state = flopState();
    const file = JSON.parse(serializeSpot(state)) as {
      actions: Array<Record<string, unknown>>;
    };
    file.actions.push({
      id: 999,
      street: 'flop',
      seatId: 0,
      kind: 'bet',
      amount: 20,
      range: { kind: 'carry' },
    });
    expect(() => parseSpot(JSON.stringify(file))).toThrow();
  });
});
