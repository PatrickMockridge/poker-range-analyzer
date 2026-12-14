// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL U-RESPONSE L-VARIANT
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { conditionVariantHand } from '../../engine/belief/conditioningVariant';
import type { ActionRecord } from '../../engine/hand/types';
import { replayHand } from '../../engine/hand/replay';
import { formatVariantRange } from '../../engine/variant/notation';
import { variantPresetsFor } from '../../engine/variant/presets';
import type { VariantRangeEntry } from '../../engine/variant/types';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { apply, analyzerState } from '../../test/fixtures/analyzer';
import { control, controls, output, outputs } from '../../test/dom';
import { VariantRangePanel } from './VariantRangePanel';

const PRESETS = variantPresetsFor('omaha-hilo');

function omahaStarting(): AnalyzerState {
  return apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' });
}

function actionView() {
  const state = apply(omahaStarting(), {
    type: 'ADD_ACTION',
    street: 'preflop',
    seatId: 0,
    kind: 'call',
    amount: 10,
    range: { kind: 'carry' },
  });
  const hand = toHandState(state);
  const { replay } = replayHand(hand);
  const conditioning = conditionVariantHand({
    hand,
    replay,
    profiles: new Map(Object.entries(state.profiles)),
    trust: state.trust,
  });
  const node = conditioning.seats[0]!.nodes.find((entry) => entry.actionId === 1)!;
  expect(node).toBeTruthy();
  return { state, action: state.actions[0]!, node };
}

function callbacks() {
  return {
    onSetStartingRange: vi.fn(),
    onApplyPreset: vi.fn(),
    onSetRange: vi.fn(),
    onPriorKind: vi.fn(),
    onPriorRole: vi.fn(),
  };
}

function omahaWith(entries: VariantRangeEntry[]): AnalyzerState {
  return apply(omahaStarting(), {
    type: 'SET_VARIANT_RANGE',
    seatId: 0,
    range: { variant: 'omaha-hilo', entries },
  });
}

function variantRangeOf(state: AnalyzerState) {
  return toHandState(state).seats[0]!.variantRange ?? null;
}

function renderStarting(state: AnalyzerState = omahaStarting()) {
  const props = callbacks();
  render(
    <VariantRangePanel
      state={state}
      seat={state.seats[0]!}
      variantRange={variantRangeOf(state)}
      action={null}
      node={null}
      {...props}
    />,
  );
  return props;
}

describe('control: variant.range.prior-kind', () => {
  it('switches the computed variant prior source', () => {
    const props = renderStarting();
    const buttons = controls('variant.range.prior-kind');
    expect(buttons.map((button) => button.dataset.kind)).toEqual(['model', 'chart', 'manual']);
    fireEvent.click(buttons[1]!);
    expect(props.onPriorKind).toHaveBeenCalledWith(0, 'chart');
  });
});

describe('control: variant.range.prior-role', () => {
  it('dispatches a computed role change', () => {
    const props = renderStarting();
    const select = control('variant.range.prior-role') as HTMLSelectElement;
    expect(select.value).toBe('open');
    fireEvent.change(select, { target: { value: '3bet:BTN' } });
    expect(props.onPriorRole).toHaveBeenCalledWith(0, '3bet', 'BTN');
  });
});

describe('control: variant.range.prior-summary', () => {
  it('renders the computed variant model', () => {
    renderStarting();
    expect(output('variant.range.prior-summary')).toHaveTextContent('Computed');
    expect(output('variant.range.prior-summary')).toHaveTextContent('BTN Open');
  });
});

describe('control: variant.range.prior-mix', () => {
  it('renders the support taper and mixed patterns', () => {
    renderStarting();
    expect(output('variant.range.prior-mix')).toHaveTextContent('core');
    expect(output('variant.range.prior-mix')).toHaveTextContent('mixed patterns');
  });
});

function VariantHarness({ initial }: { initial: AnalyzerState }) {
  const [state, setState] = useState(initial);
  return (
    <VariantRangePanel
      state={state}
      seat={state.seats[0]!}
      variantRange={variantRangeOf(state)}
      action={null}
      node={null}
      onSetStartingRange={(seatId, range) =>
        setState((prev) => apply(prev, { type: 'SET_VARIANT_RANGE', seatId, range }))
      }
      onApplyPreset={() => undefined}
      onSetRange={() => undefined}
    />
  );
}

function renderAction(actionOverride?: ActionRecord) {
  const view = actionView();
  const action = actionOverride ?? view.action;
  const props = callbacks();
  render(
    <VariantRangePanel
      state={view.state}
      seat={view.state.seats[0]!}
      variantRange={variantRangeOf(view.state)}
      action={action}
      node={view.node}
      {...props}
    />,
  );
  return { ...view, action, ...props };
}

function omahaChart(): AnalyzerState {
  const preset = PRESETS[0]!;
  return apply(
    omahaStarting(),
    { type: 'SET_PRIOR_BASIS', seatId: 0, basis: 'chart' },
    { type: 'SET_PRIOR_CHART', seatId: 0, chartId: preset.id },
  );
}

describe('control: variant.range.preset', () => {
  it('is hidden unless the Chart source is selected', () => {
    renderStarting();
    expect(controls('variant.range.preset')).toHaveLength(0);
  });

  it('applies the chosen starting preset for the selected seat', () => {
    const props = renderStarting(omahaChart());
    const preset = control('variant.range.preset') as HTMLSelectElement;
    expect(preset.value).toBe(PRESETS[0]!.id);
    fireEvent.change(preset, { target: { value: PRESETS[1]!.id } });
    expect(props.onApplyPreset).toHaveBeenCalledWith(0, PRESETS[1]!.id);
  });
});

describe('control: variant.range.preset-note', () => {
  it('explains the source choice for a computed range', () => {
    renderStarting();
    expect(output('variant.range.preset-note')).toHaveTextContent('source buttons');
  });

  it('explains that a preset replaces the range in Chart mode', () => {
    renderStarting(omahaChart());
    expect(output('variant.range.preset-note')).toHaveTextContent('replaces the current range');
  });
});

describe('control: variant.range.notation', () => {
  it('projects the current range as notation and edits a local draft', () => {
    const state = omahaStarting();
    renderStarting(state);
    const notation = control('variant.range.notation') as HTMLTextAreaElement;
    expect(notation.value).toBe(formatVariantRange(variantRangeOf(state)!));
    fireEvent.change(notation, { target: { value: 'AA**' } });
    expect(notation.value).toBe('AA**');
  });
});

describe('control: variant.range.apply-notation', () => {
  it('replaces the starting range with the parsed draft', () => {
    const props = renderStarting();
    fireEvent.change(control('variant.range.notation'), { target: { value: 'AA**, A2**' } });
    fireEvent.click(control('variant.range.apply-notation'));
    expect(props.onSetStartingRange).toHaveBeenCalledTimes(1);
    const [seatId, range] = props.onSetStartingRange.mock.calls[0]!;
    expect(seatId).toBe(0);
    expect(range.variant).toBe('omaha-hilo');
    expect(range.entries.length).toBeGreaterThan(0);
    expect(range.entries[0]!.kind).toBe('pattern');
    expect(outputs('variant.range.errors')).toHaveLength(0);
  });
});

describe('control: variant.range.pattern-weight', () => {
  it('updates the entry in place without reordering the rows', () => {
    const props = renderStarting();
    const sliders = controls('variant.range.pattern-weight') as HTMLInputElement[];
    expect(sliders.length).toBeGreaterThan(0);
    const index = Number(sliders[0]!.dataset.entryIndex);
    fireEvent.change(sliders[0]!, { target: { value: '55' } });
    expect(props.onSetStartingRange).toHaveBeenCalledTimes(1);
    const [seatId, range] = props.onSetStartingRange.mock.calls[0]!;
    expect(seatId).toBe(0);
    expect(range.entries[index]).toMatchObject({ weight: 55 });
    expect(range.entries).toHaveLength(variantRangeOf(omahaStarting())!.entries.length);
  });

  it('keeps a zero-weight row visible and editable', () => {
    const base = variantRangeOf(omahaStarting())!;
    renderStarting(omahaWith([...base.entries, { kind: 'pattern', pattern: 'KK**', weight: 0 }]));
    const sliders = controls('variant.range.pattern-weight') as HTMLInputElement[];
    const zero = sliders.find((slider) => slider.value === '0');
    expect(zero).toBeTruthy();
    fireEvent.change(zero!, { target: { value: '50' } });
  });

  it('renders stored order rather than weight order', () => {
    renderStarting(
      omahaWith([
        { kind: 'pattern', pattern: 'KK**', weight: 25 },
        { kind: 'pattern', pattern: 'AA**', weight: 100 },
      ]),
    );
    const sliders = controls('variant.range.pattern-weight') as HTMLInputElement[];
    expect(sliders.map((slider) => Number(slider.dataset.entryIndex))).toEqual([0, 1]);
    expect(sliders[0]!.closest('.variant-class-row')).toHaveTextContent('KK**');
  });
});

describe('control: variant.range.rank-shares', () => {
  it('updates the starting rank chart with the pattern-weight slider (U-RESPONSE)', () => {
    render(
      <VariantHarness initial={omahaWith([{ kind: 'pattern', pattern: 'AA**', weight: 100 }])} />,
    );
    const chart = output('variant.range.rank-shares');
    expect(chart).toHaveAttribute('data-mode', 'starting');
    expect(chart.querySelectorAll('[data-rank-key]').length).toBeGreaterThan(0);
    const slider = controls('variant.range.pattern-weight')[0] as HTMLInputElement;
    expect(document.getElementById(slider.getAttribute('aria-controls')!)).toBe(chart);

    fireEvent.change(slider, { target: { value: '0' } });

    expect(chart.querySelectorAll('[data-rank-key]')).toHaveLength(0);
    expect(chart).toHaveTextContent('No weighted hands');
    expect(output('variant.range.combos')).toHaveTextContent('0.0');
  });
});

describe('control: variant.range.remove-pattern', () => {
  it('removes one row and leaves the others in order', () => {
    const props = renderStarting();
    const original = variantRangeOf(omahaStarting())!.entries;
    const remove = controls('variant.range.remove-pattern')[0] as HTMLButtonElement;
    const index = Number(remove.dataset.entryIndex);
    fireEvent.click(remove);
    const [seatId, range] = props.onSetStartingRange.mock.calls[0]!;
    expect(seatId).toBe(0);
    expect(range.entries).toHaveLength(original.length - 1);
    expect(range.entries).not.toContainEqual(original[index]);
  });

  it('removes an exact-hand pin', () => {
    const props = renderStarting(omahaWith([{ kind: 'combo', comboId: 0, weight: 100 }]));
    expect(document.querySelector('.variant-pin')).toBeTruthy();
    fireEvent.click(controls('variant.range.remove-pattern')[0]!);
    const [, range] = props.onSetStartingRange.mock.calls[0]!;
    expect(range.entries).toHaveLength(0);
  });
});

describe('control: variant.range.pattern-ranks', () => {
  it('renders one rank select per hole card and edits the local draft', () => {
    renderStarting();
    const selects = controls('variant.range.pattern-ranks') as HTMLSelectElement[];
    expect(selects).toHaveLength(4);
    fireEvent.change(selects[2]!, { target: { value: 'K' } });
    expect(selects[2]!.value).toBe('K');
  });

  it('renders five rank slots for five-card draw', () => {
    renderStarting(apply(analyzerState(), { type: 'SET_VARIANT', variant: 'five-card-draw' }));
    expect(controls('variant.range.pattern-ranks')).toHaveLength(5);
  });
});

describe('control: variant.range.pattern-shape', () => {
  it('offers suit shapes and edits the local draft', () => {
    renderStarting();
    const shape = control('variant.range.pattern-shape') as HTMLSelectElement;
    expect(shape.value).toBe('');
    expect([...shape.options].some((option) => option.value === '2,2')).toBe(true);
    fireEvent.change(shape, { target: { value: '2,2' } });
    expect(shape.value).toBe('2,2');
  });
});

describe('control: variant.range.add-pattern', () => {
  it('adds a canonical pattern entry at full weight', () => {
    const props = renderStarting();
    const ranks = controls('variant.range.pattern-ranks') as HTMLSelectElement[];
    fireEvent.change(ranks[1]!, { target: { value: 'K' } });
    fireEvent.click(control('variant.range.add-pattern'));
    const [, range] = props.onSetStartingRange.mock.calls[0]!;
    expect(range.entries).toContainEqual({ kind: 'pattern', pattern: 'AK**', weight: 100 });
  });

  it('updates an existing pattern without duplicating it', () => {
    const props = renderStarting(omahaWith([{ kind: 'pattern', pattern: 'AK**', weight: 40 }]));
    const ranks = controls('variant.range.pattern-ranks') as HTMLSelectElement[];
    fireEvent.change(ranks[1]!, { target: { value: 'K' } });
    fireEvent.click(control('variant.range.add-pattern'));
    const [, range] = props.onSetStartingRange.mock.calls[0]!;
    expect(range.entries).toHaveLength(1);
    expect(range.entries[0]).toMatchObject({ kind: 'pattern', pattern: 'AK**', weight: 40 });
  });

  it('is disabled when no hands match or the pattern is too broad', () => {
    renderStarting(omahaWith([]));
    const shape = control('variant.range.pattern-shape') as HTMLSelectElement;
    fireEvent.change(shape, { target: { value: '4' } });
    expect(control('variant.range.add-pattern')).toBeDisabled();

    const ranks = controls('variant.range.pattern-ranks') as HTMLSelectElement[];
    fireEvent.change(ranks[0]!, { target: { value: '' } });
    fireEvent.change(ranks[1]!, { target: { value: '' } });
    fireEvent.change(shape, { target: { value: '' } });
    expect(control('variant.range.add-pattern')).toBeDisabled();
  });
});

describe('control: variant.range.source', () => {
  it('dispatches a non-manual source change for the selected action', () => {
    const { action, onSetRange } = renderAction();
    const source = control('variant.range.source') as HTMLSelectElement;
    expect(source.value).toBe('carry');
    fireEvent.change(source, { target: { value: 'model' } });
    expect(onSetRange).toHaveBeenCalledWith(action.id, { kind: 'model' });
  });
});

describe('control: variant.range.chart', () => {
  it('shows the chart picker for preset sources and dispatches the chosen preset', () => {
    const view = actionView();
    const action: ActionRecord = {
      ...view.action,
      range: { kind: 'chart', presetId: PRESETS[0]!.id },
    };
    const props = renderAction(action);
    const chart = control('variant.range.chart') as HTMLSelectElement;
    expect(chart.value).toBe(PRESETS[0]!.id);
    fireEvent.change(chart, { target: { value: PRESETS[1]!.id } });
    expect(props.onSetRange).toHaveBeenCalledWith(action.id, {
      kind: 'chart',
      presetId: PRESETS[1]!.id,
    });
  });
});

describe('control: variant.range.pin', () => {
  it('pins the posterior combos as a manual variant range', () => {
    const { action, onSetRange } = renderAction();
    fireEvent.click(control('variant.range.pin'));
    expect(onSetRange).toHaveBeenCalledTimes(1);
    const [actionId, value] = onSetRange.mock.calls[0]!;
    expect(actionId).toBe(action.id);
    const range = value.value.range;
    expect(range.variant).toBe('omaha-hilo');
    expect(range.entries.length).toBeGreaterThan(0);
    expect(range.entries.every((entry: VariantRangeEntry) => entry.kind === 'combo')).toBe(true);
    expect(
      range.entries.every((entry: VariantRangeEntry) => entry.weight > 0 && entry.weight <= 100),
    ).toBe(true);
  });
});

describe('control: variant.range.clear-pin', () => {
  it('clears the manual range for the selected action', () => {
    const { action, onSetRange } = renderAction();
    fireEvent.click(control('variant.range.clear-pin'));
    expect(onSetRange).toHaveBeenCalledWith(action.id, { kind: 'carry' });
  });
});

describe('control: variant.range.manual-notation', () => {
  it('keeps the manual draft local until applied', () => {
    const { onSetRange } = renderAction();
    const manual = control('variant.range.manual-notation') as HTMLTextAreaElement;
    expect(manual.value).toBe('');
    fireEvent.change(manual, { target: { value: 'AA**' } });
    expect(manual.value).toBe('AA**');
    expect(onSetRange).not.toHaveBeenCalled();
  });
});

describe('control: variant.range.apply-manual', () => {
  it('sets the parsed manual range on the selected action', () => {
    const { action, onSetRange } = renderAction();
    fireEvent.change(control('variant.range.manual-notation'), { target: { value: 'AA**' } });
    fireEvent.click(control('variant.range.apply-manual'));
    expect(onSetRange).toHaveBeenCalledTimes(1);
    const [actionId, value] = onSetRange.mock.calls[0]!;
    expect(actionId).toBe(action.id);
    const range = value.value.range;
    expect(range.variant).toBe('omaha-hilo');
    expect(range.entries.length).toBeGreaterThan(0);
  });
});

describe('control: variant.range.combos', () => {
  it('projects sparse equivalent combos for the starting range', () => {
    renderStarting();
    expect(output('variant.range.combos')).toHaveTextContent('combos');
  });
});

describe('control: variant.range.pins', () => {
  it('reports the pinned combo count for the starting range', () => {
    renderStarting();
    expect(output('variant.range.pins')).toHaveTextContent('0 exact pins');
  });
});

describe('control: variant.range.errors', () => {
  it('surfaces parse errors from invalid notation', () => {
    renderStarting();
    fireEvent.change(control('variant.range.notation'), { target: { value: 'ZZ**' } });
    fireEvent.click(control('variant.range.apply-notation'));
    expect(output('variant.range.errors')).toHaveTextContent('Unknown rank');
  });
});

describe('control: variant.range.node-summary', () => {
  it('projects posterior and prior combos for the selected action node', () => {
    renderAction();
    const summary = output('variant.range.node-summary');
    expect(summary).toHaveTextContent('combos');
    expect(summary).toHaveTextContent('prior');
  });
});

describe('control: variant.range.rank-shares', () => {
  it('projects posterior rank shares with prior comparison', () => {
    renderAction();
    const shares = output('variant.range.rank-shares');
    expect(shares.children.length).toBeGreaterThan(0);
    expect(shares).toHaveTextContent('%');
  });
});
