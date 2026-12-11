// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { Composition } from '../../engine/belief/conditioning';
import { parseCards } from '../../engine/cards';
import { analyzerState, apply, derived } from '../../test/fixtures/analyzer';
import { control, controls, output, outputs } from '../../test/dom';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { AnalyzerSeatStrip } from './AnalyzerSeatStrip';

const composition: Composition = {
  value: 0.5,
  medium: 0.2,
  draw: 0.2,
  semiBluff: 0.2,
  air: 0.1,
  mass: 1,
  equivalentCombos: 100,
};

function renderStrip(
  state: AnalyzerState = analyzerState(),
  options: { equities?: number[]; compositions?: Composition[] } = {},
) {
  const { conditioning } = derived(state);
  const compositions =
    options.compositions ?? state.seats.map(() => ({ ...composition }) as Composition);
  const props = {
    state,
    replay: derived(state).replay,
    conditioning,
    compositions,
    equities: options.equities,
    onSelect: vi.fn(),
    onAdd: vi.fn(),
    onRemove: vi.fn(),
  };
  render(<AnalyzerSeatStrip {...props} />);
  return props;
}

const threeSeats = (): AnalyzerState => apply(analyzerState(), { type: 'ADD_SEAT' });

describe('control: analyzer.seat.select', () => {
  it('renders one select per seat, projects the selection, and dispatches the index', () => {
    const props = renderStrip();
    const selects = controls('analyzer.seat.select');
    expect(selects).toHaveLength(2);
    expect(selects[0]).toHaveAttribute('aria-pressed', 'true');
    expect(selects[1]).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(selects[1]!);
    expect(props.onSelect).toHaveBeenCalledWith(1);
  });
});

describe('control: analyzer.seat.remove', () => {
  it('is present per removable seat and enabled with three seats and no actions', () => {
    const props = renderStrip(threeSeats());
    const removes = controls('analyzer.seat.remove');
    expect(removes).toHaveLength(2);
    expect(removes[0]).toBeEnabled();
    fireEvent.click(removes[0]!);
    expect(props.onRemove).toHaveBeenCalledWith(1);
  });

  it('is disabled while an action line exists', () => {
    const state = apply(threeSeats(), {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    renderStrip(state);
    for (const remove of controls('analyzer.seat.remove')) {
      expect(remove).toBeDisabled();
    }
  });
});

describe('control: analyzer.seat.add', () => {
  it('adds a seat when the table has room', () => {
    const props = renderStrip();
    const add = control('analyzer.seat.add');
    expect(add).toBeEnabled();
    fireEvent.click(add);
    expect(props.onAdd).toHaveBeenCalledTimes(1);
  });

  it('is disabled while an action line exists', () => {
    const state = apply(analyzerState(), {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    renderStrip(state);
    expect(control('analyzer.seat.add')).toBeDisabled();
  });
});

describe('control: analyzer.seat.badges', () => {
  it('projects each seat label, position, and stack', () => {
    renderStrip();
    const badges = outputs('analyzer.seat.badges');
    expect(badges).toHaveLength(2);
    expect(badges[0]).toHaveTextContent('You');
    expect(badges[0]).toHaveTextContent('BTN');
    expect(badges[0]).toHaveTextContent('990');
    expect(badges[1]).toHaveTextContent('Opponent 1');
    expect(badges[1]).toHaveTextContent('BB');
    expect(badges[1]).toHaveTextContent('980');
  });
});

describe('control: analyzer.seat.combos', () => {
  it('projects effective combos for every seat', () => {
    renderStrip();
    const combos = outputs('analyzer.seat.combos');
    expect(combos).toHaveLength(2);
    expect(combos[0]).toHaveTextContent(/combos/);
    expect(combos[1]).toHaveTextContent(/combos/);
  });
});

describe('control: analyzer.seat.equity', () => {
  it('renders equity shares when supplied', () => {
    renderStrip(analyzerState(), { equities: [0.6, 0.4] });
    const equities = outputs('analyzer.seat.equity');
    expect(equities).toHaveLength(2);
    expect(equities[0]).toHaveTextContent('60.0% equity');
    expect(equities[1]).toHaveTextContent('40.0% equity');
  });

  it('omits equity when no results are supplied', () => {
    renderStrip();
    expect(outputs('analyzer.seat.equity')).toHaveLength(0);
  });
});

describe('control: analyzer.seat.revealed', () => {
  it('shows revealed hole cards without changing the projection inputs', () => {
    const state = analyzerState();
    state.seats[0]!.revealedHand = parseCards('As Kd');
    renderStrip(state);
    const revealed = outputs('analyzer.seat.revealed');
    expect(revealed).toHaveLength(1);
    expect(revealed[0]).toHaveTextContent('A');
    expect(revealed[0]).toHaveTextContent('K');
    expect(revealed[0]).toHaveTextContent('revealed');
  });
});

describe('control: analyzer.seat.composition', () => {
  it('projects the bucket mix with an accessible description', () => {
    renderStrip();
    const compositions = outputs('analyzer.seat.composition');
    expect(compositions).toHaveLength(2);
    expect(compositions[0]).toHaveAttribute(
      'aria-label',
      'Value 50%, medium 20%, draw 20%, air 10%',
    );
  });
});

describe('control: analyzer.seat.count', () => {
  it('projects the seat count', () => {
    renderStrip();
    expect(output('analyzer.seat.count')).toHaveTextContent('2 of 10 players');
  });

  it('adds the action-line hint while seats are locked', () => {
    const state = apply(analyzerState(), {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    renderStrip(state);
    expect(output('analyzer.seat.count')).toHaveTextContent('clear the action line');
  });
});
