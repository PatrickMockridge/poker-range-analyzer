import { describe, expect, it } from 'vitest';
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
    expect(parsed.seats[0]!.startingRange).toEqual(state.seats[0]!.startingRange);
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
    file.schemaVersion = 1;
    for (const seat of file.seats) delete seat.prior;
    const parsed = parseSpot(JSON.stringify(file));
    expect(parsed.seats[0]!.prior).toEqual({ kind: 'manual' });
    expect(parsed.seats[0]!.startingRange).toEqual(state.seats[0]!.startingRange);
  });

  it('rejects an invalid v2 prior', () => {
    const state = flopState();
    const file = JSON.parse(serializeSpot(state)) as {
      seats: Array<Record<string, unknown>>;
    };
    file.seats[0]!.prior = { kind: 'bogus' };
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
      source: 'carry',
    });
    expect(() => parseSpot(JSON.stringify(file))).toThrow();
  });
});
