// @spec L-PRIOR
import { describe, expect, it } from 'vitest';
import { weightedComboCount } from '../engine/range';
import { variantPresetAsRange, variantPresetsFor } from '../engine/variant/presets';
import { analyzerState, apply } from '../test/fixtures/analyzer';

function range(state: ReturnType<typeof analyzerState>, seatId: number): number[] {
  return [...state.seats[seatId]!.startingRange];
}

describe('L-PRIOR computed starting ranges', () => {
  it('starts every seat with a mixed computed prior', () => {
    const state = analyzerState();
    for (const seat of state.seats) {
      expect(seat.prior.kind).toBe('computed');
      const mixed = [...seat.startingRange].filter((weight) => weight > 0 && weight < 100);
      expect(mixed.length).toBeGreaterThan(0);
    }
  });

  it('adds a position-aware seat instead of reusing one fallback chart', () => {
    const state = apply(analyzerState(), { type: 'ADD_SEAT' });
    const added = state.seats[2]!;
    expect(added.prior.kind).toBe('computed');
    expect(added.prior).toMatchObject({ kind: 'computed', action: 'defend', vs: 'BTN' });
    expect([...added.startingRange].some((weight) => weight > 0 && weight < 100)).toBe(true);
  });

  it('re-resolves computed priors when the button moves', () => {
    let state = apply(analyzerState(), { type: 'ADD_SEAT' }, { type: 'ADD_SEAT' });
    const before = range(state, 0);
    state = apply(state, { type: 'SET_BUTTON', seatId: 1 });
    expect(range(state, 0)).not.toEqual(before);
  });

  it('re-resolves computed priors when the stack or blinds change', () => {
    const state = analyzerState();
    const before = range(state, 0);
    const deeper = apply(state, { type: 'SET_STACK', seatId: 0, stack: 4000 });
    expect(range(deeper, 0)).not.toEqual(before);
    const blind = apply(state, { type: 'SET_BLIND', field: 'bigBlind', value: 40 });
    expect(range(blind, 0)).not.toEqual(before);
  });

  it('preserves manual and chart priors across structural edits', () => {
    const manual = apply(analyzerState(), {
      type: 'PAINT_STARTING',
      seatId: 0,
      classIds: [0],
      weight: 25,
    });
    const manualWeights = range(manual, 0);
    const afterStack = apply(manual, { type: 'SET_STACK', seatId: 0, stack: 4000 });
    expect(range(afterStack, 0)).toEqual(manualWeights);
    expect(afterStack.seats[0]!.prior.kind).toBe('manual');

    const chart = apply(analyzerState(), {
      type: 'APPLY_STARTING_PRESET',
      seatId: 0,
      presetId: 'UTG_open',
    });
    const chartWeights = range(chart, 0);
    const afterButton = apply(chart, { type: 'SET_BUTTON', seatId: 1 });
    expect(range(afterButton, 0)).toEqual(chartWeights);
    expect(afterButton.seats[0]!.prior).toEqual({ kind: 'chart', presetId: 'UTG_open' });
  });

  it('switches between computed, manual, and chart without losing the computed range', () => {
    const base = analyzerState();
    const openCombos = weightedComboCount(base.seats[0]!.startingRange);
    const threeBet = apply(base, {
      type: 'SET_PRIOR_ROLE',
      seatId: 0,
      action: '3bet',
      vs: 'BTN',
    });
    expect(weightedComboCount(threeBet.seats[0]!.startingRange)).toBeLessThan(openCombos);

    const manual = apply(threeBet, { type: 'SET_PRIOR_KIND', seatId: 0, kind: 'manual' });
    expect(manual.seats[0]!.prior.kind).toBe('manual');
    expect(range(manual, 0)).toEqual(range(threeBet, 0));

    const computed = apply(manual, { type: 'SET_PRIOR_KIND', seatId: 0, kind: 'computed' });
    expect(computed.seats[0]!.prior).toMatchObject({ kind: 'computed', action: 'open' });
    expect(range(computed, 0)).not.toEqual(range(manual, 0));
  });

  it('marks an applied variant preset as a chart prior', () => {
    const state = apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' });
    const preset = variantPresetsFor('omaha-hilo')[0]!;
    const applied = apply(state, {
      type: 'SET_VARIANT_RANGE',
      seatId: 0,
      range: variantPresetAsRange(preset),
      presetId: preset.id,
    });
    expect(applied.seats[0]!.prior).toEqual({ kind: 'chart', presetId: preset.id });
  });

  it('is deterministic', () => {
    expect(range(analyzerState(), 0)).toEqual(range(analyzerState(), 0));
  });
});
