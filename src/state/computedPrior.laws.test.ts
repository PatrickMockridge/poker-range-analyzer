// @spec L-PRIOR L-ONE
import { describe, expect, it } from 'vitest';
import { weightedComboCount } from '../engine/range';
import { PRESETS, presetRange } from '../engine/presets';
import { variantPresetsFor } from '../engine/variant/presets';
import { toHandState } from './analyzerReducer';
import { analyzerState, apply } from '../test/fixtures/analyzer';

function range(state: ReturnType<typeof analyzerState>, seatId: number) {
  return toHandState(state).seats[seatId]!.startingRange;
}

function variantRange(state: ReturnType<typeof analyzerState>, seatId: number) {
  return toHandState(state).seats[seatId]!.variantRange ?? null;
}

describe('L-PRIOR computed starting ranges', () => {
  it('starts every seat with a mixed computed prior', () => {
    const state = analyzerState();
    for (const seat of state.seats) {
      expect(seat.prior.basis).toBe('model');
      const mixed = range(state, seat.id).filter((weight) => weight > 0 && weight < 100);
      expect(mixed.length).toBeGreaterThan(0);
    }
  });

  it('adds a position-aware seat instead of reusing one fallback chart', () => {
    const state = apply(analyzerState(), { type: 'ADD_SEAT' });
    const added = state.seats[2]!;
    expect(added.prior.basis).toBe('model');
    expect(added.prior).toMatchObject({ action: 'defend', vs: 'BTN' });
    expect(range(state, 2).some((weight) => weight > 0 && weight < 100)).toBe(true);
  });

  it('derives a new range when the button moves', () => {
    let state = apply(analyzerState(), { type: 'ADD_SEAT' }, { type: 'ADD_SEAT' });
    const before = range(state, 0);
    state = apply(state, { type: 'SET_BUTTON', seatId: 1 });
    expect(range(state, 0)).not.toEqual(before);
  });

  it('derives a new range when the stack or blinds change', () => {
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
    expect(afterStack.seats[0]!.prior.basis).toBe('manual');

    const chart = apply(analyzerState(), {
      type: 'SET_PRIOR_BASIS',
      seatId: 0,
      basis: 'chart',
    });
    const chartWeights = range(chart, 0);
    const afterButton = apply(chart, { type: 'SET_BUTTON', seatId: 1 });
    expect(range(afterButton, 0)).toEqual(chartWeights);
    expect(afterButton.seats[0]!.prior.basis).toBe('chart');
  });

  it('keeps role, versus, chart id, and manual weights in the one prior state', () => {
    const base = analyzerState();
    const openCombos = weightedComboCount(range(base, 0));
    const threeBet = apply(base, {
      type: 'SET_PRIOR_ROLE',
      seatId: 0,
      action: '3bet',
      vs: 'SB',
    });
    expect(weightedComboCount(range(threeBet, 0))).toBeLessThan(openCombos);

    const manual = apply(threeBet, { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'manual' });
    expect(manual.seats[0]!.prior.basis).toBe('manual');
    expect(manual.seats[0]!.prior).toMatchObject({ action: '3bet', vs: 'SB' });
    expect(range(manual, 0)).toEqual(range(threeBet, 0));

    const computed = apply(manual, { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'model' });
    expect(computed.seats[0]!.prior).toMatchObject({ basis: 'model', action: '3bet', vs: 'SB' });
    expect(range(computed, 0)).toEqual(range(threeBet, 0));

    const chart = apply(apply(base, { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'chart' }), {
      type: 'SET_PRIOR_CHART',
      seatId: 0,
      chartId: 'CO_open',
    });
    expect(chart.seats[0]!.prior).toMatchObject({ basis: 'chart', chartId: 'CO_open' });
    const chartWeights = range(chart, 0);
    const back = apply(chart, { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'model' });
    expect(back.seats[0]!.prior.chartId).toBe('CO_open');
    const again = apply(back, { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'chart' });
    expect(range(again, 0)).toEqual(chartWeights);
  });

  it('makes Chart frequency-weighted with the chart support and authored weights', () => {
    const chart = apply(
      apply(analyzerState(), { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'chart' }),
      { type: 'SET_PRIOR_CHART', seatId: 0, chartId: 'BTN_open' },
    );
    const derived = range(chart, 0);
    const authored = [...presetRange('BTN_open')];
    const partial = derived.filter((weight) => weight > 0 && weight < 100);
    expect(partial.length).toBeGreaterThan(0);
    expect(derived.every((weight, id) => authored[id]! > 0 === weight > 0)).toBe(true);
  });

  it('preserves authored partial weights on a mixed 3-bet chart', () => {
    const chart = apply(
      apply(analyzerState(), { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'chart' }),
      { type: 'SET_PRIOR_CHART', seatId: 0, chartId: 'BB_3bet_vs_BTN' },
    );
    const derived = range(chart, 0);
    expect(derived.some((weight) => weight > 0 && weight < 100)).toBe(true);
    expect(derived.some((weight) => weight === 50 || weight === 25)).toBe(true);
  });

  it('marks a variant chart prior as tapered chart mode', () => {
    const state = apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' });
    const preset = variantPresetsFor('omaha-hilo')[0]!;
    const chart = apply(
      state,
      { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'chart' },
      { type: 'SET_PRIOR_CHART', seatId: 0, chartId: preset.id },
    );
    expect(chart.seats[0]!.prior).toMatchObject({ basis: 'chart', chartId: preset.id });
    expect(variantRange(chart, 0)?.entries.length).toBeGreaterThan(0);
    expect(variantRange(chart, 0)?.entries.some((entry) => entry.weight < 100)).toBe(true);
  });

  it('uses chart selection from the stored prior, not weight matching', () => {
    const state = analyzerState();
    const chart = apply(
      state,
      { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'chart' },
      { type: 'SET_PRIOR_CHART', seatId: 0, chartId: PRESETS[3]!.id },
    );
    expect(chart.seats[0]!.prior.chartId).toBe(PRESETS[3]!.id);
  });

  it('is deterministic', () => {
    expect(range(analyzerState(), 0)).toEqual(range(analyzerState(), 0));
  });
});
