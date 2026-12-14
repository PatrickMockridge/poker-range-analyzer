// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { parseCards } from '../../engine/cards';
import { replayHand } from '../../engine/hand/replay';
import { variantPresetsFor } from '../../engine/variant/presets';
import type { AnalyzerAction, AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { apply, analyzerState } from '../../test/fixtures/analyzer';
import { control, controls, output } from '../../test/dom';
import { VariantActionEntry, type AddedVariantAction } from './VariantActionEntry';

const PRESETS = variantPresetsFor('omaha-hilo');

function omahaFacing(): AnalyzerState {
  return apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' });
}

function omahaCheckBet(): AnalyzerState {
  return apply(omahaFacing(), {
    type: 'ADD_ACTION',
    street: 'preflop',
    seatId: 0,
    kind: 'call',
    amount: 10,
  });
}

function drawState(): AnalyzerState {
  return apply(
    analyzerState(),
    { type: 'SET_VARIANT', variant: 'five-card-draw' },
    { type: 'SET_SEAT_HAND', seatId: 0, hand: parseCards('As Kd Qh Jc 9s') },
    { type: 'ADD_ACTION', street: 'predraw', seatId: 0, kind: 'call', amount: 10 },
    { type: 'ADD_ACTION', street: 'predraw', seatId: 1, kind: 'check' },
    {
      type: 'ADD_ACTION',
      street: 'draw',
      seatId: 1,
      kind: 'draw',
      amount: 0,
      range: { kind: 'carry' },
      draw: { discardCount: 0 },
    },
  ) as AnalyzerState;
}

function renderEntry(
  state: AnalyzerState,
  actions: AnalyzerAction[] = [],
): { onAdd: ReturnType<typeof vi.fn>; replay: ReturnType<typeof replayHand>['replay'] } {
  const next = actions.length > 0 ? apply(state, ...actions) : state;
  const hand = toHandState(next);
  const { replay, errors } = replayHand(hand);
  expect(errors).toHaveLength(0);
  const onAdd = vi.fn();
  render(<VariantActionEntry state={next} replay={replay} onAdd={onAdd} />);
  return { onAdd, replay };
}

function payload(call: ReturnType<typeof vi.fn>): AddedVariantAction {
  return call.mock.calls[0]![0] as AddedVariantAction;
}

describe('control: variant.entry.source', () => {
  it('projects the carry default and carries the chosen source into the action payload', () => {
    const props = renderEntry(omahaFacing());
    const source = control('variant.entry.source') as HTMLSelectElement;
    expect(source.value).toBe('carry');
    fireEvent.change(source, { target: { value: 'model' } });
    expect(source.value).toBe('model');
    fireEvent.click(control('variant.entry.call'));
    expect(payload(props.onAdd)).toMatchObject({
      range: { kind: 'model' },
      kind: 'call',
      seatId: 0,
    });
  });
});

describe('control: variant.entry.chart', () => {
  it('reveals the chart picker and sends the selected preset id', () => {
    const props = renderEntry(omahaFacing());
    fireEvent.change(control('variant.entry.source'), { target: { value: 'preset' } });
    const chart = control('variant.entry.chart') as HTMLSelectElement;
    expect(chart.value).toBe(PRESETS[0]!.id);
    fireEvent.change(chart, { target: { value: PRESETS[1]!.id } });
    fireEvent.click(control('variant.entry.call'));
    expect(payload(props.onAdd)).toMatchObject({
      range: { kind: 'chart', presetId: PRESETS[1]!.id },
    });
  });
});

describe('control: variant.entry.fold', () => {
  it('adds a fold for the actor on the current street', () => {
    const props = renderEntry(omahaFacing());
    fireEvent.click(control('variant.entry.fold'));
    expect(payload(props.onAdd)).toMatchObject({
      street: 'preflop',
      seatId: 0,
      kind: 'fold',
      range: { kind: 'carry' },
    });
  });
});

describe('control: variant.entry.check', () => {
  it('adds a check when the big blind has no call to make', () => {
    const props = renderEntry(omahaCheckBet());
    fireEvent.click(control('variant.entry.check'));
    expect(payload(props.onAdd)).toMatchObject({
      street: 'preflop',
      seatId: 1,
      kind: 'check',
      range: { kind: 'carry' },
    });
  });
});

describe('control: variant.entry.call', () => {
  it('adds the exact amount to call', () => {
    const props = renderEntry(omahaFacing());
    fireEvent.click(control('variant.entry.call'));
    expect(payload(props.onAdd)).toMatchObject({
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
    });
  });
});

describe('control: variant.entry.bet-size', () => {
  it('adds a bet at the clicked quick size', () => {
    const props = renderEntry(omahaCheckBet());
    const sizes = controls('variant.entry.bet-size');
    expect(sizes.length).toBeGreaterThan(0);
    const size = Number(sizes[0]!.dataset.size);
    fireEvent.click(sizes[0]!);
    expect(payload(props.onAdd)).toMatchObject({
      street: 'preflop',
      seatId: 1,
      kind: 'bet',
      amount: size,
    });
  });
});

describe('control: variant.entry.bet-input', () => {
  it('projects the input bounds and feeds the typed amount to the confirm payload', () => {
    const props = renderEntry(omahaCheckBet());
    const input = control('variant.entry.bet-input') as HTMLInputElement;
    expect(input).toHaveAttribute('aria-label', 'Bet amount');
    expect(input.min).toBe('20');
    expect(input.max).toBe('40');
    const confirm = control('variant.entry.bet-confirm');
    expect(confirm).toBeDisabled();
    fireEvent.change(input, { target: { value: '30' } });
    expect(input.value).toBe('30');
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);
    expect(payload(props.onAdd)).toMatchObject({ kind: 'bet', amount: 30 });
  });
});

describe('control: variant.entry.bet-confirm', () => {
  it('is disabled outside the legal range and submits the chosen amount inside it', () => {
    const props = renderEntry(omahaCheckBet());
    const input = control('variant.entry.bet-input');
    const confirm = control('variant.entry.bet-confirm');
    fireEvent.change(input, { target: { value: '19' } });
    expect(confirm).toBeDisabled();
    fireEvent.change(input, { target: { value: '25' } });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);
    expect(props.onAdd).toHaveBeenCalledTimes(1);
    expect(payload(props.onAdd)).toMatchObject({ kind: 'bet', amount: 25 });
  });
});

describe('control: variant.entry.raise-size', () => {
  it('adds a raise-to at the clicked quick size', () => {
    const props = renderEntry(omahaFacing());
    const sizes = controls('variant.entry.raise-size');
    expect(sizes.length).toBeGreaterThan(0);
    const size = Number(sizes[0]!.dataset.size);
    expect(size).toBeGreaterThan(20);
    fireEvent.click(sizes[0]!);
    expect(payload(props.onAdd)).toMatchObject({
      kind: 'raise',
      amount: 0,
      raiseTo: size,
    });
  });
});

describe('control: variant.entry.raise-input', () => {
  it('projects the raise-to bounds and feeds the typed total to the confirm payload', () => {
    const props = renderEntry(omahaFacing());
    const input = control('variant.entry.raise-input') as HTMLInputElement;
    expect(input).toHaveAttribute('aria-label', 'Raise-to amount');
    expect(input.min).toBe('40');
    expect(input.max).toBe('60');
    const confirm = control('variant.entry.raise-confirm');
    expect(confirm).toBeDisabled();
    fireEvent.change(input, { target: { value: '45' } });
    expect(input.value).toBe('45');
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);
    expect(payload(props.onAdd)).toMatchObject({ kind: 'raise', raiseTo: 45 });
  });
});

describe('control: variant.entry.raise-confirm', () => {
  it('stays disabled below the minimum raise and submits a legal raise total', () => {
    const props = renderEntry(omahaFacing());
    const input = control('variant.entry.raise-input');
    const confirm = control('variant.entry.raise-confirm');
    fireEvent.change(input, { target: { value: '39' } });
    expect(confirm).toBeDisabled();
    fireEvent.change(input, { target: { value: '50' } });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);
    expect(props.onAdd).toHaveBeenCalledTimes(1);
    expect(payload(props.onAdd)).toMatchObject({ kind: 'raise', raiseTo: 50 });
  });
});

describe('control: variant.entry.draw-stand', () => {
  it('records a zero-card draw for the drawing seat', () => {
    const props = renderEntry(drawState());
    fireEvent.click(control('variant.entry.draw-stand'));
    expect(payload(props.onAdd)).toMatchObject({
      street: 'draw',
      seatId: 0,
      kind: 'draw',
      amount: 0,
      range: { kind: 'carry' },
      draw: { discardCount: 0 },
    });
  });
});

describe('control: variant.entry.draw-count', () => {
  it('records the clicked public draw count', () => {
    const props = renderEntry(drawState());
    const two = controls('variant.entry.draw-count').find((button) => button.dataset.count === '2');
    expect(two).toBeDefined();
    fireEvent.click(two!);
    expect(payload(props.onAdd)).toMatchObject({
      street: 'draw',
      seatId: 0,
      kind: 'draw',
      draw: { discardCount: 2 },
    });
  });
});

describe('control: variant.entry.discard-toggle', () => {
  it('toggles a known-hand discard and exposes the selected state', () => {
    const props = renderEntry(drawState());
    const toggles = controls('variant.entry.discard-toggle');
    expect(toggles).toHaveLength(5);
    expect(toggles[0]).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggles[0]!);
    expect(toggles[0]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(control('variant.entry.draw-hidden'));
    const draw = payload(props.onAdd).draw;
    expect(draw).toMatchObject({ discardCount: 1, replacementSource: 'sampled' });
    expect(draw?.discards).toHaveLength(1);
    expect(draw?.replacements).toBeUndefined();
  });
});

describe('control: variant.entry.draw-error', () => {
  it('refuses a draw count that does not match the selected discards', () => {
    const props = renderEntry(drawState());
    fireEvent.click(controls('variant.entry.discard-toggle')[0]!);
    const three = controls('variant.entry.draw-count').find(
      (button) => button.dataset.count === '3',
    );
    fireEvent.click(three!);
    expect(props.onAdd).not.toHaveBeenCalled();
    expect(output('variant.entry.draw-error')).toHaveTextContent(
      'You selected 1 card but chose Draw 3',
    );
  });
});

describe('control: variant.entry.replacement-pick', () => {
  it('picks a replacement card for a known-hand discard', () => {
    const props = renderEntry(drawState());
    fireEvent.click(controls('variant.entry.discard-toggle')[0]!);
    fireEvent.click(control('variant.entry.replacement-pick'));
    const cards = controls('variant.entry.choose-card');
    expect(cards.length).toBeGreaterThan(0);
    const available = cards.find((card) => !(card as HTMLButtonElement).disabled);
    fireEvent.click(available!);
    fireEvent.click(control('variant.entry.draw-exact'));
    const draw = payload(props.onAdd).draw;
    expect(draw?.discards).toHaveLength(1);
    expect(draw?.replacements).toHaveLength(1);
  });
});

describe('control: variant.entry.choose-card', () => {
  it('stages a replacement card from the 52-card picker', () => {
    renderEntry(drawState());
    fireEvent.click(controls('variant.entry.discard-toggle')[0]!);
    fireEvent.click(control('variant.entry.replacement-pick'));
    expect(controls('variant.entry.choose-card').length).toBeGreaterThan(0);
  });
});

describe('control: variant.entry.remove-replacement', () => {
  it('removes a staged replacement card', () => {
    renderEntry(drawState());
    fireEvent.click(controls('variant.entry.discard-toggle')[0]!);
    fireEvent.click(control('variant.entry.replacement-pick'));
    const available = controls('variant.entry.choose-card').find(
      (card) => !(card as HTMLButtonElement).disabled,
    )!;
    fireEvent.click(available);
    const remove = controls('variant.entry.remove-replacement')[0]!;
    fireEvent.click(remove);
    expect(controls('variant.entry.remove-replacement')).toHaveLength(0);
  });
});

describe('control: variant.entry.draw-exact', () => {
  it('stays disabled until every replacement is chosen', () => {
    const props = renderEntry(drawState());
    fireEvent.click(controls('variant.entry.discard-toggle')[1]!);
    expect(control('variant.entry.draw-exact')).toBeDisabled();
    expect(props.onAdd).not.toHaveBeenCalled();

    fireEvent.click(control('variant.entry.replacement-pick'));
    const available = controls('variant.entry.choose-card').find(
      (card) => !(card as HTMLButtonElement).disabled,
    );
    fireEvent.click(available!);
    expect(control('variant.entry.draw-exact')).not.toBeDisabled();

    fireEvent.click(control('variant.entry.draw-exact'));
    const draw = payload(props.onAdd).draw;
    expect(draw).toMatchObject({ discardCount: 1, replacementSource: 'exact' });
    expect(draw?.discards).toHaveLength(1);
    expect(draw?.replacements).toHaveLength(1);
  });
});

describe('control: variant.entry.draw-hidden', () => {
  it('refuses hidden replacements when only some replacements are chosen', () => {
    const props = renderEntry(drawState());
    fireEvent.click(controls('variant.entry.discard-toggle')[0]!);
    fireEvent.click(controls('variant.entry.discard-toggle')[1]!);
    fireEvent.click(control('variant.entry.replacement-pick'));
    const available = controls('variant.entry.choose-card').find(
      (card) => !(card as HTMLButtonElement).disabled,
    );
    fireEvent.click(available!);
    fireEvent.click(control('variant.entry.draw-hidden'));
    expect(props.onAdd).not.toHaveBeenCalled();
    expect(output('variant.entry.draw-error')).toHaveTextContent(
      'You chose some replacement cards',
    );
  });

  it('records the discard count with hidden replacements', () => {
    const props = renderEntry(drawState());
    fireEvent.click(controls('variant.entry.discard-toggle')[0]!);
    fireEvent.click(control('variant.entry.draw-hidden'));
    const draw = payload(props.onAdd).draw;
    expect(draw).toMatchObject({ discardCount: 1, replacementSource: 'sampled' });
    expect(draw?.discards).toHaveLength(1);
    expect(draw?.replacements).toBeUndefined();
  });
});

describe('control: variant.entry.head', () => {
  it('projects the acting seat and anticipated street', () => {
    renderEntry(omahaFacing());
    expect(output('variant.entry.head')).toHaveTextContent('You · preflop');
  });

  it('projects the big blind after the small blind calls', () => {
    renderEntry(omahaCheckBet());
    expect(output('variant.entry.head')).toHaveTextContent('Opponent 1 · preflop');
  });
});
