// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { VARIANT_LIST } from '../../engine/variant/registry';
import { analyzerState, apply, derived } from '../../test/fixtures/analyzer';
import { control, controls, outputs } from '../../test/dom';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { HandSetupPanel } from './HandSetupPanel';

function renderPanel(state: AnalyzerState = analyzerState({ setupOpen: true })) {
  const props = {
    state,
    replay: derived(state).replay,
    onToggle: vi.fn(),
    onAddSeat: vi.fn(),
    onRemoveSeat: vi.fn(),
    onStack: vi.fn(),
    onBlind: vi.fn(),
    onButton: vi.fn(),
    onProfile: vi.fn(),
    onEditStartingRange: vi.fn(),
    onClearActions: vi.fn(),
    onReset: vi.fn(),
    onVariant: vi.fn(),
    onBetting: vi.fn(),
    onFixedLimit: vi.fn(),
  };
  render(<HandSetupPanel {...props} />);
  return props;
}

const threeSeats = (): AnalyzerState =>
  apply(analyzerState({ setupOpen: true }), { type: 'ADD_SEAT' });

describe('control: analyzer.setup.toggle', () => {
  it('projects the open state and dispatches the inverse', () => {
    const props = renderPanel();
    const toggle = control('analyzer.setup.toggle');
    expect(toggle).toHaveTextContent('Hide setup');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle);
    expect(props.onToggle).toHaveBeenCalledWith(false);
  });

  it('keeps the game selector visible while the body is closed', () => {
    const props = renderPanel(analyzerState({ setupOpen: false }));
    expect(controls('analyzer.setup.variant')).toHaveLength(3);
    expect(controls('analyzer.setup.betting')).toHaveLength(0);
    expect(control('analyzer.setup.toggle')).toHaveTextContent('Show setup');
    expect(control('analyzer.setup.toggle')).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(control('analyzer.setup.toggle'));
    expect(props.onToggle).toHaveBeenCalledWith(true);
  });
});

describe('control: analyzer.setup.clear-actions', () => {
  it('is disabled with an empty action line', () => {
    renderPanel();
    expect(control('analyzer.setup.clear-actions')).toBeDisabled();
  });

  it('clears a populated action line', () => {
    const state = apply(analyzerState({ setupOpen: true }), {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    const props = renderPanel(state);
    const clear = control('analyzer.setup.clear-actions');
    expect(clear).toBeEnabled();
    fireEvent.click(clear);
    expect(props.onClearActions).toHaveBeenCalledTimes(1);
  });
});

describe('control: analyzer.setup.reset', () => {
  it('dispatches a whole-hand reset', () => {
    const props = renderPanel();
    fireEvent.click(control('analyzer.setup.reset'));
    expect(props.onReset).toHaveBeenCalledTimes(1);
  });
});

describe('control: analyzer.setup.variant', () => {
  it('projects the current game and dispatches a new one', () => {
    const props = renderPanel();
    const buttons = controls('analyzer.setup.variant') as HTMLButtonElement[];
    expect(buttons).toHaveLength(3);
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Hold'em",
      'Omaha Hi-Lo',
      '5-card draw',
    ]);
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(buttons[1]!);
    expect(props.onVariant).toHaveBeenCalledWith(VARIANT_LIST[1]!.id);
  });

  it('confirms before replacing a populated hand', () => {
    const state = apply(analyzerState({ setupOpen: true }), {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    const confirm = vi.spyOn(window, 'confirm');
    const props = renderPanel(state);
    const buttons = controls('analyzer.setup.variant') as HTMLButtonElement[];
    fireEvent.click(buttons[2]!);
    expect(confirm).toHaveBeenCalled();
    expect(props.onVariant).toHaveBeenCalledWith(VARIANT_LIST[2]!.id);
    confirm.mockRestore();
  });
});

describe('control: analyzer.setup.betting', () => {
  it('projects the betting structure and dispatches changes', () => {
    const props = renderPanel();
    const select = control('analyzer.setup.betting') as HTMLSelectElement;
    expect(select.value).toBe('no-limit');
    fireEvent.change(select, { target: { value: 'fixed-limit' } });
    expect(props.onBetting).toHaveBeenCalledWith('fixed-limit');
  });
});

describe('control: analyzer.setup.fixed-limit', () => {
  it('renders three fields only for fixed-limit and dispatches the field name', () => {
    const state = analyzerState({ setupOpen: true, betting: 'fixed-limit' });
    const props = renderPanel(state);
    const fields = controls('analyzer.setup.fixed-limit') as HTMLInputElement[];
    expect(fields).toHaveLength(3);
    expect(fields.map((field) => field.value)).toEqual([
      String(state.fixedLimit.smallBet),
      String(state.fixedLimit.bigBet),
      String(state.fixedLimit.raiseCap),
    ]);
    fireEvent.change(fields[1]!, { target: { value: '60' } });
    expect(props.onFixedLimit).toHaveBeenCalledWith('bigBet', 60);
    fireEvent.change(fields[2]!, { target: { value: '5' } });
    expect(props.onFixedLimit).toHaveBeenCalledWith('raiseCap', 5);
  });

  it('is absent for no-limit', () => {
    renderPanel();
    expect(controls('analyzer.setup.fixed-limit')).toHaveLength(0);
  });
});

describe('control: analyzer.setup.blinds', () => {
  it('renders the three blind fields and dispatches each', () => {
    const props = renderPanel();
    const fields = controls('analyzer.setup.blinds') as HTMLInputElement[];
    expect(fields).toHaveLength(3);
    expect(fields.map((field) => field.value)).toEqual(['10', '20', '0']);
    fireEvent.change(fields[0]!, { target: { value: '15' } });
    expect(props.onBlind).toHaveBeenCalledWith('smallBlind', 15);
    fireEvent.change(fields[1]!, { target: { value: '30' } });
    expect(props.onBlind).toHaveBeenCalledWith('bigBlind', 30);
    fireEvent.change(fields[2]!, { target: { value: '5' } });
    expect(props.onBlind).toHaveBeenCalledWith('ante', 5);
  });
});

describe('control: analyzer.setup.button', () => {
  it('projects the button seat and dispatches a numeric seat id', () => {
    const props = renderPanel();
    const select = control('analyzer.setup.button') as HTMLSelectElement;
    expect(select.value).toBe('0');
    fireEvent.change(select, { target: { value: '1' } });
    expect(props.onButton).toHaveBeenCalledWith(1);
  });
});

describe('control: analyzer.setup.edit-seat', () => {
  it('renders one edit affordance per seat and selects that seat', () => {
    const props = renderPanel();
    const edits = controls('analyzer.setup.edit-seat');
    expect(edits).toHaveLength(2);
    fireEvent.click(edits[1]!);
    expect(props.onEditStartingRange).toHaveBeenCalledWith(1);
  });
});

describe('control: analyzer.setup.stack', () => {
  it('projects each stack and dispatches the edited seat stack', () => {
    const props = renderPanel();
    const stacks = controls('analyzer.setup.stack') as HTMLInputElement[];
    expect(stacks).toHaveLength(2);
    expect(stacks[0]!.value).toBe('1000');
    fireEvent.change(stacks[1]!, { target: { value: '1500' } });
    expect(props.onStack).toHaveBeenCalledWith(1, 1500);
  });
});

describe('control: analyzer.setup.profile', () => {
  it('projects the seat profile and dispatches a profile change', () => {
    const state = analyzerState({ setupOpen: true });
    const props = renderPanel(state);
    const selects = controls('analyzer.setup.profile') as HTMLSelectElement[];
    expect(selects[0]!.value).toBe('balanced');
    fireEvent.change(selects[0]!, { target: { value: 'tight' } });
    expect(props.onProfile).toHaveBeenCalledWith(0, 'tight');
  });
});

describe('control: analyzer.setup.edit-range', () => {
  it('selects the seat that owns the range', () => {
    const props = renderPanel();
    const edits = controls('analyzer.setup.edit-range');
    expect(edits).toHaveLength(2);
    fireEvent.click(edits[0]!);
    expect(props.onEditStartingRange).toHaveBeenCalledWith(0);
  });
});

describe('control: analyzer.setup.remove-seat', () => {
  it('removes a seat when more than two seats are live', () => {
    const props = renderPanel(threeSeats());
    const removes = controls('analyzer.setup.remove-seat');
    expect(removes).toHaveLength(2);
    expect(removes[0]).toBeEnabled();
    fireEvent.click(removes[0]!);
    expect(props.onRemoveSeat).toHaveBeenCalledWith(1);
  });

  it('is disabled while an action line exists', () => {
    const state = apply(threeSeats(), {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    renderPanel(state);
    for (const remove of controls('analyzer.setup.remove-seat')) {
      expect(remove).toBeDisabled();
    }
  });
});

describe('control: analyzer.setup.add-seat', () => {
  it('adds a seat when the table has room', () => {
    const props = renderPanel();
    const add = control('analyzer.setup.add-seat');
    expect(add).toBeEnabled();
    fireEvent.click(add);
    expect(props.onAddSeat).toHaveBeenCalledTimes(1);
  });

  it('is disabled at the five-seat draw cap', () => {
    let state = apply(analyzerState({ setupOpen: true }), {
      type: 'SET_VARIANT',
      variant: 'five-card-draw',
    });
    for (let index = 0; index < 3; index++) state = apply(state, { type: 'ADD_SEAT' });
    expect(state.seats).toHaveLength(5);
    renderPanel(state);
    expect(control('analyzer.setup.add-seat')).toBeDisabled();
  });

  it('is disabled while an action line exists', () => {
    const state = apply(analyzerState({ setupOpen: true }), {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
    renderPanel(state);
    expect(control('analyzer.setup.add-seat')).toBeDisabled();
  });
});

describe('control: analyzer.setup.position', () => {
  it('projects replay positions per seat', () => {
    renderPanel();
    const positions = outputs('analyzer.setup.position');
    expect(positions).toHaveLength(2);
    expect(positions.map((node) => node.textContent)).toEqual(['BTN', 'BB']);
  });
});

describe('control: analyzer.setup.prior-source', () => {
  it('labels each seat’s computed prior source', () => {
    renderPanel();
    const sources = outputs('analyzer.setup.prior-source');
    expect(sources).toHaveLength(2);
    expect(sources[0]).toHaveTextContent('Computed · open');
    expect(sources[1]).toHaveTextContent('Computed · defend vs BTN');
  });
});
