// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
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
    source: 'carry',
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
    onSetClassWeight: vi.fn(),
    onApplyPreset: vi.fn(),
    onSetSource: vi.fn(),
    onSetManualRange: vi.fn(),
  };
}

function renderStarting(state: AnalyzerState = omahaStarting()) {
  const props = callbacks();
  render(
    <VariantRangePanel state={state} seat={state.seats[0]!} action={null} node={null} {...props} />,
  );
  return props;
}

function renderAction(actionOverride?: ActionRecord) {
  const view = actionView();
  const action = actionOverride ?? view.action;
  const props = callbacks();
  render(
    <VariantRangePanel
      state={view.state}
      seat={view.state.seats[0]!}
      action={action}
      node={view.node}
      {...props}
    />,
  );
  return { ...view, action, ...props };
}

describe('control: variant.range.preset', () => {
  it('applies the chosen starting preset for the selected seat', () => {
    const props = renderStarting();
    const preset = control('variant.range.preset') as HTMLSelectElement;
    expect(preset.value).toBe('');
    fireEvent.change(preset, { target: { value: PRESETS[0]!.id } });
    expect(props.onApplyPreset).toHaveBeenCalledWith(0, PRESETS[0]!.id);
  });
});

describe('control: variant.range.notation', () => {
  it('projects the current range as notation and edits a local draft', () => {
    const state = omahaStarting();
    renderStarting(state);
    const notation = control('variant.range.notation') as HTMLTextAreaElement;
    expect(notation.value).toBe(formatVariantRange(state.seats[0]!.variantRange!));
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
    expect(range.entries[0]!.kind).toBe('class');
    expect(outputs('variant.range.errors')).toHaveLength(0);
  });
});

describe('control: variant.range.search', () => {
  it('filters the visible class list by the local query', () => {
    renderStarting();
    const before = controls('variant.range.class-weight').length;
    expect(before).toBeGreaterThan(0);
    const classKey = (controls('variant.range.class-weight')[0] as HTMLInputElement).dataset
      .classKey!;
    const search = control('variant.range.search') as HTMLInputElement;
    fireEvent.change(search, { target: { value: classKey } });
    expect(search.value).toBe(classKey);
    const after = controls('variant.range.class-weight').length;
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(before);
  });
});

describe('control: variant.range.class-weight', () => {
  it('dispatches the class key and new weight for the edited slider', () => {
    const props = renderStarting();
    const slider = controls('variant.range.class-weight')[0] as HTMLInputElement;
    const classKey = slider.dataset.classKey!;
    fireEvent.change(slider, { target: { value: '55' } });
    expect(props.onSetClassWeight).toHaveBeenCalledWith(0, classKey, 55);
  });
});

describe('control: variant.range.source', () => {
  it('dispatches a non-manual source change for the selected action', () => {
    const { action, onSetSource } = renderAction();
    const source = control('variant.range.source') as HTMLSelectElement;
    expect(source.value).toBe('carry');
    fireEvent.change(source, { target: { value: 'model' } });
    expect(onSetSource).toHaveBeenCalledWith(action.id, 'model');
  });
});

describe('control: variant.range.chart', () => {
  it('shows the chart picker for preset sources and dispatches the chosen preset', () => {
    const view = actionView();
    const action: ActionRecord = {
      ...view.action,
      source: 'preset',
      presetId: PRESETS[0]!.id,
    };
    const props = renderAction(action);
    const chart = control('variant.range.chart') as HTMLSelectElement;
    expect(chart.value).toBe(PRESETS[0]!.id);
    fireEvent.change(chart, { target: { value: PRESETS[1]!.id } });
    expect(props.onSetSource).toHaveBeenCalledWith(action.id, 'preset', PRESETS[1]!.id);
  });
});

describe('control: variant.range.pin', () => {
  it('pins the posterior combos as a manual variant range', () => {
    const { action, onSetManualRange } = renderAction();
    fireEvent.click(control('variant.range.pin'));
    expect(onSetManualRange).toHaveBeenCalledTimes(1);
    const [actionId, range] = onSetManualRange.mock.calls[0]!;
    expect(actionId).toBe(action.id);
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
    const { action, onSetManualRange } = renderAction();
    fireEvent.click(control('variant.range.clear-pin'));
    expect(onSetManualRange).toHaveBeenCalledWith(action.id, undefined);
  });
});

describe('control: variant.range.manual-notation', () => {
  it('keeps the manual draft local until applied', () => {
    const { onSetManualRange } = renderAction();
    const manual = control('variant.range.manual-notation') as HTMLTextAreaElement;
    expect(manual.value).toBe('');
    fireEvent.change(manual, { target: { value: 'AA**' } });
    expect(manual.value).toBe('AA**');
    expect(onSetManualRange).not.toHaveBeenCalled();
  });
});

describe('control: variant.range.apply-manual', () => {
  it('sets the parsed manual range on the selected action', () => {
    const { action, onSetManualRange } = renderAction();
    fireEvent.change(control('variant.range.manual-notation'), { target: { value: 'AA**' } });
    fireEvent.click(control('variant.range.apply-manual'));
    expect(onSetManualRange).toHaveBeenCalledTimes(1);
    const [actionId, range] = onSetManualRange.mock.calls[0]!;
    expect(actionId).toBe(action.id);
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
