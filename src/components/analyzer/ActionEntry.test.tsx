// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { PRESETS } from '../../engine/presets';
import { analyzerState, derived, flopState } from '../../test/fixtures/analyzer';
import { control, controls, output } from '../../test/dom';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { ActionEntry } from './ActionEntry';

function renderEntry(state: AnalyzerState = analyzerState()) {
  const props = {
    state,
    replay: derived(state).replay,
    onAdd: vi.fn(),
  };
  render(<ActionEntry {...props} />);
  return props;
}

describe('control: analyzer.entry.source', () => {
  it('projects the carried source preflop and reveals the preset picker', () => {
    const props = renderEntry();
    const select = control('analyzer.entry.source') as HTMLSelectElement;
    expect(select.value).toBe('carry');
    expect(controls('analyzer.entry.preset')).toHaveLength(0);
    fireEvent.change(select, { target: { value: 'preset' } });
    expect(select.value).toBe('preset');
    expect(controls('analyzer.entry.preset')).toHaveLength(1);
    expect(props.onAdd).not.toHaveBeenCalled();
  });
});

describe('control: analyzer.entry.preset', () => {
  it('includes the selected preset in the dispatched action', () => {
    const props = renderEntry();
    fireEvent.change(control('analyzer.entry.source'), { target: { value: 'preset' } });
    const preset = control('analyzer.entry.preset') as HTMLSelectElement;
    fireEvent.change(preset, { target: { value: PRESETS[1]!.id } });
    fireEvent.click(control('analyzer.entry.call'));
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
      raiseTo: undefined,
      source: 'preset',
      presetId: PRESETS[1]!.id,
    });
  });
});

describe('control: analyzer.entry.check', () => {
  it('renders on a new street and dispatches a check', () => {
    const props = renderEntry(flopState());
    const check = control('analyzer.entry.check');
    expect(check).toBeEnabled();
    fireEvent.click(check);
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'flop',
      seatId: 1,
      kind: 'check',
      amount: undefined,
      raiseTo: undefined,
      source: 'model',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.call', () => {
  it('projects the call size and dispatches the call amount', () => {
    const props = renderEntry();
    const call = control('analyzer.entry.call');
    expect(call).toHaveTextContent('Call 10');
    fireEvent.click(call);
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
      raiseTo: undefined,
      source: 'carry',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.fold', () => {
  it('dispatches a fold with no size', () => {
    const props = renderEntry();
    fireEvent.click(control('analyzer.entry.fold'));
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'preflop',
      seatId: 0,
      kind: 'fold',
      amount: undefined,
      raiseTo: undefined,
      source: 'carry',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.bet-fraction', () => {
  it('renders four fractions and sizes the pending bet from the pot', () => {
    renderEntry(flopState());
    const fractions = controls('analyzer.entry.bet-fraction');
    expect(fractions).toHaveLength(4);
    const pot = fractions.find((button) => button.dataset.fraction === 'Pot')!;
    fireEvent.click(pot);
    expect(control('analyzer.entry.bet-input')).toHaveValue(40);
  });
});

describe('control: analyzer.entry.bet-input', () => {
  it('projects the effective bet and dispatches the typed amount', () => {
    const props = renderEntry(flopState());
    const input = control('analyzer.entry.bet-input') as HTMLInputElement;
    expect(input.value).toBe('20');
    fireEvent.change(input, { target: { value: '120' } });
    expect(input.value).toBe('120');
    fireEvent.click(control('analyzer.entry.bet-confirm'));
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'flop',
      seatId: 1,
      kind: 'bet',
      amount: 120,
      raiseTo: undefined,
      source: 'model',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.bet-confirm', () => {
  it('commits the fraction-sized bet', () => {
    const props = renderEntry(flopState());
    const pot = controls('analyzer.entry.bet-fraction').find(
      (button) => button.dataset.fraction === 'Pot',
    )!;
    fireEvent.click(pot);
    fireEvent.click(control('analyzer.entry.bet-confirm'));
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'flop',
      seatId: 1,
      kind: 'bet',
      amount: 40,
      raiseTo: undefined,
      source: 'model',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.raise-fraction', () => {
  it('renders four fractions and raises by the pot above the current bet', () => {
    renderEntry();
    const fractions = controls('analyzer.entry.raise-fraction');
    expect(fractions).toHaveLength(4);
    const pot = fractions.find((button) => button.dataset.fraction === 'Pot')!;
    fireEvent.click(pot);
    expect(control('analyzer.entry.raise-input')).toHaveValue(50);
  });
});

describe('control: analyzer.entry.raise-input', () => {
  it('projects the effective raise-to and dispatches the typed amount', () => {
    const props = renderEntry();
    const input = control('analyzer.entry.raise-input') as HTMLInputElement;
    expect(input.value).toBe('40');
    fireEvent.change(input, { target: { value: '120' } });
    fireEvent.click(control('analyzer.entry.raise-confirm'));
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'preflop',
      seatId: 0,
      kind: 'raise',
      amount: undefined,
      raiseTo: 120,
      source: 'carry',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.raise-confirm', () => {
  it('commits the minimum legal raise by default', () => {
    const props = renderEntry();
    expect(control('analyzer.entry.raise-confirm')).toHaveTextContent('Raise to 40');
    fireEvent.click(control('analyzer.entry.raise-confirm'));
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'preflop',
      seatId: 0,
      kind: 'raise',
      amount: undefined,
      raiseTo: 40,
      source: 'carry',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.all-in', () => {
  it('shoves the whole stack as a bet when nobody has bet', () => {
    const props = renderEntry(flopState());
    fireEvent.click(control('analyzer.entry.all-in'));
    expect(props.onAdd).toHaveBeenCalledWith({
      street: 'flop',
      seatId: 1,
      kind: 'bet',
      amount: 980,
      raiseTo: undefined,
      source: 'model',
      presetId: undefined,
    });
  });
});

describe('control: analyzer.entry.head', () => {
  it('projects the street, actor, and pot', () => {
    renderEntry();
    const head = output('analyzer.entry.head');
    expect(head).toHaveTextContent('preflop');
    expect(head).toHaveTextContent('You');
    expect(head).toHaveTextContent('pot 30');
    expect(head).toHaveTextContent('to call 10');
  });
});

describe('control: analyzer.entry.call-price', () => {
  it('projects the required equity to call', () => {
    renderEntry();
    expect(output('analyzer.entry.call-price')).toHaveTextContent('25.0% required equity');
  });
});

describe('control: analyzer.entry.break-even', () => {
  it('projects the break-even equity and final pot', () => {
    renderEntry();
    const note = output('analyzer.entry.break-even');
    expect(note).toHaveTextContent('calling 10');
    expect(note).toHaveTextContent('25.0%');
    expect(note).toHaveTextContent('final pot 40');
  });
});
