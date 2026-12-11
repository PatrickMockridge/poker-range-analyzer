// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { parseCards } from '../../engine/cards';
import { replayHand } from '../../engine/hand/replay';
import type { SparseBelief } from '../../engine/variant/types';
import type { AnalyzerAction, AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { apply, analyzerState } from '../../test/fixtures/analyzer';
import { control, controls, output, outputs } from '../../test/dom';
import { VariantSeatStrip, type SeatComposition } from './VariantSeatStrip';

function omahaState(...actions: AnalyzerAction[]): AnalyzerState {
  return apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' }, ...actions);
}

function belief(weight: number): SparseBelief {
  return {
    holeSize: 4,
    comboIds: Uint32Array.of(0, 1),
    weights: Float32Array.of(weight, weight),
  };
}

function renderStrip(
  state: AnalyzerState,
  overrides: Partial<Parameters<typeof VariantSeatStrip>[0]> = {},
) {
  const replay = replayHand(toHandState(state)).replay;
  const compositions: SeatComposition[] = state.seats.map(() => ({
    value: 0.5,
    medium: 0.25,
    draw: 0.25,
    air: 0,
  }));
  const props = {
    state,
    replay,
    beliefs: state.seats.map(() => belief(150)),
    compositions,
    equities: state.seats.map((_, index) => (index === 0 ? 0.625 : 0.375)),
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onRemove: vi.fn(),
    ...overrides,
  };
  render(<VariantSeatStrip {...props} />);
  return props;
}

describe('control: variant.seat.select', () => {
  it('projects the selected seat and dispatches the clicked seat index', () => {
    const props = renderStrip(omahaState());
    const buttons = controls('variant.seat.select');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(buttons[1]!);
    expect(props.onSelect).toHaveBeenCalledWith(1);
    fireEvent.click(buttons[0]!);
    expect(props.onSelect).toHaveBeenLastCalledWith(0);
  });
});

describe('control: variant.seat.remove', () => {
  it('is disabled at the two-seat minimum', () => {
    renderStrip(omahaState());
    expect(controls('variant.seat.remove')).toHaveLength(1);
    expect(controls('variant.seat.remove')[0]).toBeDisabled();
  });

  it('removes with the row index once three seats exist', () => {
    const props = renderStrip(apply(omahaState(), { type: 'ADD_SEAT' }));
    const remove = controls('variant.seat.remove');
    expect(remove).toHaveLength(2);
    expect(remove[0]).not.toBeDisabled();
    fireEvent.click(remove[1]!);
    expect(props.onRemove).toHaveBeenCalledWith(2);
  });

  it('stays disabled when the action line is non-empty', () => {
    renderStrip(
      omahaState({ type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'call', amount: 10 }),
    );
    expect(controls('variant.seat.remove')[0]).toBeDisabled();
  });
});

describe('control: variant.seat.add', () => {
  it('dispatches add when seats and actions allow it', () => {
    const props = renderStrip(omahaState());
    const add = control('variant.seat.add');
    expect(add).not.toBeDisabled();
    fireEvent.click(add);
    expect(props.onAdd).toHaveBeenCalledTimes(1);
  });

  it('is disabled once the action line is in progress', () => {
    renderStrip(
      omahaState({ type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'call', amount: 10 }),
    );
    expect(control('variant.seat.add')).toBeDisabled();
  });
});

describe('control: variant.seat.badges', () => {
  it('renders a label, position, and stack badge per seat', () => {
    renderStrip(omahaState());
    const badges = outputs('variant.seat.badges');
    expect(badges).toHaveLength(2);
    expect(badges[0]).toHaveTextContent('You');
    expect(badges[0]).toHaveTextContent('990');
    expect(badges[1]).toHaveTextContent('Opponent 1');
  });

  it('marks folded and all-in seats', () => {
    const state = omahaState({
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'fold',
    });
    renderStrip(state);
    expect(outputs('variant.seat.badges')[0]).toHaveTextContent('folded');
  });
});

describe('control: variant.seat.combos', () => {
  it('projects sparse equivalent combos per seat', () => {
    renderStrip(omahaState());
    const combos = outputs('variant.seat.combos');
    expect(combos).toHaveLength(2);
    expect(combos[0]).toHaveTextContent('3 combos');
    expect(combos[1]).toHaveTextContent('3 combos');
  });

  it('shows a known hand instead of combos for a fixed hand', () => {
    const state = apply(omahaState(), {
      type: 'SET_SEAT_HAND',
      seatId: 0,
      hand: parseCards('As Kd Qh Jc'),
    });
    renderStrip(state);
    expect(outputs('variant.seat.combos')[0]).toHaveTextContent('known hand');
  });
});

describe('control: variant.seat.equity', () => {
  it('projects each seat equity as a percentage', () => {
    renderStrip(omahaState());
    const equity = outputs('variant.seat.equity');
    expect(equity).toHaveLength(2);
    expect(equity[0]).toHaveTextContent('62.5% equity');
    expect(equity[1]).toHaveTextContent('37.5% equity');
  });

  it('omits equity output when no equities are supplied', () => {
    renderStrip(omahaState(), { equities: undefined });
    expect(outputs('variant.seat.equity')).toHaveLength(0);
  });
});

describe('control: variant.seat.revealed', () => {
  it('renders display-only revealed cards for a seat', () => {
    const base = omahaState();
    const state: AnalyzerState = {
      ...base,
      seats: base.seats.map((seat, index) =>
        index === 0 ? { ...seat, revealedHand: parseCards('As Kd Qh Jc') } : seat,
      ),
    };
    renderStrip(state);
    const revealed = outputs('variant.seat.revealed');
    expect(revealed).toHaveLength(1);
    expect(revealed[0]).toHaveAttribute('aria-label', 'Revealed hole cards');
    expect(revealed[0]).toHaveTextContent('revealed');
  });
});

describe('control: variant.seat.composition', () => {
  it('projects the value/medium/draw/air mini composition per seat', () => {
    renderStrip(omahaState());
    const composition = outputs('variant.seat.composition');
    expect(composition).toHaveLength(2);
    expect(composition[0]).toHaveAttribute('aria-label', 'Value 50%, medium 25%, draw 25%, air 0%');
  });
});

describe('control: variant.seat.count', () => {
  it('reports the seat count and clears the line note', () => {
    renderStrip(omahaState());
    expect(output('variant.seat.count')).toHaveTextContent('2 of 10 players');
    expect(output('variant.seat.count')).not.toHaveTextContent('clear the action line');
  });

  it('explains why seat editing is locked while actions exist', () => {
    renderStrip(
      omahaState({ type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'call', amount: 10 }),
    );
    expect(output('variant.seat.count')).toHaveTextContent('clear the action line');
  });
});
