// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL U-RESPONSE
import { useState, type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { ActionRecord } from '../../engine/hand/types';
import { PRESETS } from '../../engine/presets';
import { toHandState } from '../../state/analyzerReducer';
import { analyzerState, apply, derived, flopState } from '../../test/fixtures/analyzer';
import { control, controls, output } from '../../test/dom';
import { RangeInspector } from './RangeInspector';

type RangeProps = ComponentProps<typeof RangeInspector>;

function StartingHarness({ initialBrush, ...props }: RangeProps & { initialBrush: number }) {
  const [brush, setBrush] = useState(initialBrush);
  return <RangeInspector {...props} brush={brush} onBrush={setBrush} />;
}

function startingProps(
  state: ReturnType<typeof analyzerState>,
  brush = 50,
  overrides: Partial<RangeProps> = {},
): RangeProps {
  const hand = toHandState(state);
  return {
    seat: state.seats[0]!,
    startingRange: hand.seats[0]!.startingRange,
    action: null,
    node: null,
    timeline: null,
    gridMode: 'posterior' as const,
    brush,
    onBrush: vi.fn(),
    onGridMode: vi.fn(),
    onPaintStarting: vi.fn(),
    onImportStarting: vi.fn(),
    onApplyStartingPreset: vi.fn(),
    onSetRange: vi.fn(),
    onPaintManual: vi.fn(),
    onPriorKind: vi.fn(),
    onPriorRole: vi.fn(),
    onDisplayMode: vi.fn(),
    ...overrides,
  };
}

function renderStarting(brush = 50, overrides: Partial<RangeProps> = {}) {
  const props = startingProps(analyzerState(), brush, overrides);
  render(<RangeInspector {...props} />);
  return props;
}

function renderStartingState(
  state: ReturnType<typeof analyzerState>,
  overrides: Partial<RangeProps> = {},
) {
  const props = startingProps(state, 50, overrides);
  render(<RangeInspector {...props} />);
  return props;
}

function renderStartingLive(initialBrush = 50) {
  const state = analyzerState();
  const props = startingProps(state, initialBrush);
  render(<StartingHarness {...props} initialBrush={initialBrush} />);
  return props;
}

function renderAction(overrides: Partial<ActionRecord> = {}) {
  const state = flopState();
  const { conditioning } = derived(state);
  const timeline = conditioning.seats[0]!;
  const node = timeline.nodes[0]!;
  const action: ActionRecord = { ...state.actions[0]!, ...overrides };
  const hand = toHandState(state);
  const props = {
    seat: state.seats[0]!,
    startingRange: hand.seats[0]!.startingRange,
    action,
    node,
    timeline,
    gridMode: 'posterior' as const,
    brush: 50,
    onBrush: vi.fn(),
    onGridMode: vi.fn(),
    onPaintStarting: vi.fn(),
    onImportStarting: vi.fn(),
    onApplyStartingPreset: vi.fn(),
    onSetRange: vi.fn(),
    onPaintManual: vi.fn(),
  };
  render(<RangeInspector {...props} />);
  return { ...props, node };
}

function chartState(chartId?: string) {
  let state = apply(analyzerState(), {
    type: 'SET_PRIOR_BASIS',
    seatId: 0,
    basis: 'chart',
  });
  if (chartId) {
    state = apply(state, { type: 'SET_PRIOR_CHART', seatId: 0, chartId });
  }
  return state;
}

describe('control: analyzer.range.preset', () => {
  it('is hidden unless the Chart source is selected', () => {
    renderStarting();
    expect(controls('analyzer.range.preset')).toHaveLength(0);
  });

  it('shows the stored chart and dispatches a new one', () => {
    const props = renderStartingState(chartState('CO_open'));
    const select = control('analyzer.range.preset') as HTMLSelectElement;
    expect(select.value).toBe('CO_open');
    fireEvent.change(select, { target: { value: PRESETS[0]!.id } });
    expect(props.onApplyStartingPreset).toHaveBeenCalledWith(props.seat.id, PRESETS[0]!.id);
  });

  it('uses the prior chart id rather than matching the weights', () => {
    const props = renderStartingState(chartState('BTN_open'));
    expect((control('analyzer.range.preset') as HTMLSelectElement).value).toBe('BTN_open');
    expect(props.seat.prior.chartId).toBe('BTN_open');
  });
});

describe('control: analyzer.range.prior-kind', () => {
  it('switches the starting range source', () => {
    const props = renderStarting();
    const buttons = controls('analyzer.range.prior-kind');
    expect(buttons.map((button) => button.dataset.kind)).toEqual(['model', 'chart', 'manual']);
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(buttons[1]!);
    expect(props.onPriorKind).toHaveBeenCalledWith(props.seat.id, 'chart');
    fireEvent.click(buttons[2]!);
    expect(props.onPriorKind).toHaveBeenCalledWith(props.seat.id, 'manual');
  });
});

describe('control: analyzer.range.prior-role', () => {
  it('projects the computed role and dispatches a role change', () => {
    const props = renderStarting();
    const select = control('analyzer.range.prior-role') as HTMLSelectElement;
    expect(select.value).toBe('open');
    fireEvent.change(select, { target: { value: '3bet:BTN' } });
    expect(props.onPriorRole).toHaveBeenCalledWith(props.seat.id, '3bet', 'BTN');
  });
});

describe('control: analyzer.range.display-mode', () => {
  it('switches the grid between frequency and share', () => {
    const props = renderStarting();
    const buttons = controls('analyzer.range.display-mode');
    expect(buttons.map((button) => button.dataset.mode)).toEqual(['frequency', 'share']);
    fireEvent.click(buttons[1]!);
    expect(props.onDisplayMode).toHaveBeenCalledWith('share');
  });
});

describe('control: analyzer.range.prior-summary', () => {
  it('renders the computed model inputs and version', () => {
    renderStarting();
    expect(output('analyzer.range.prior-summary')).toHaveTextContent('Computed');
    expect(output('analyzer.range.prior-summary')).toHaveTextContent('BTN Open');
  });
});

describe('control: analyzer.range.prior-mix', () => {
  it('renders the threshold, band, and weight counts', () => {
    renderStarting();
    expect(output('analyzer.range.prior-mix')).toHaveTextContent('threshold');
    expect(output('analyzer.range.prior-mix')).toHaveTextContent('mixed');
  });
});

describe('control: analyzer.range.share', () => {
  it('renders combos and share of all combos', () => {
    renderStarting();
    expect(output('analyzer.range.share')).toHaveTextContent('combos');
    expect(output('analyzer.range.share')).toHaveTextContent('% of all combos');
  });
});

describe('control: analyzer.range.source', () => {
  it('projects the action source and dispatches model and preset choices', () => {
    const props = renderAction();
    const select = control('analyzer.range.source') as HTMLSelectElement;
    expect(select.value).toBe('carry');
    fireEvent.change(select, { target: { value: 'model' } });
    expect(props.onSetRange).toHaveBeenCalledWith(props.action.id, { kind: 'model' });
    fireEvent.change(select, { target: { value: 'preset' } });
    expect(props.onSetRange).toHaveBeenCalledWith(props.action.id, {
      kind: 'chart',
      presetId: 'BTN_open',
    });
  });

  it('pins the current posterior when switching to a manual range', () => {
    const props = renderAction();
    fireEvent.change(control('analyzer.range.source'), { target: { value: 'manual' } });
    const call = (props.onSetRange as unknown as ReturnType<typeof vi.fn>).mock.calls.at(-1)!;
    expect(call[0]).toBe(props.action.id);
    expect(call[1]).toMatchObject({ kind: 'manual', value: { kind: 'holdem' } });
    expect(Array.from(call[1].value.combos)).toEqual(Array.from(props.node.posterior));
  });
});

describe('control: analyzer.range.chart', () => {
  it('renders only for the chart source and dispatches the chosen chart', () => {
    const props = renderAction({ range: { kind: 'chart', presetId: PRESETS[2]!.id } });
    const chart = control('analyzer.range.chart') as HTMLSelectElement;
    expect(chart.value).toBe(PRESETS[2]!.id);
    fireEvent.change(chart, { target: { value: PRESETS[3]!.id } });
    expect(props.onSetRange).toHaveBeenCalledWith(props.action.id, {
      kind: 'chart',
      presetId: PRESETS[3]!.id,
    });
  });

  it('is absent for a non-chart source', () => {
    renderAction();
    expect(controls('analyzer.range.chart')).toHaveLength(0);
  });
});

describe('control: analyzer.range.grid-mode', () => {
  it('renders prior/posterior modes only after an action and dispatches a change', () => {
    const props = renderAction();
    const modes = controls('analyzer.range.grid-mode');
    expect(modes.map((mode) => mode.dataset.mode)).toEqual(['prior', 'posterior']);
    expect(modes[0]).not.toHaveClass('active');
    expect(modes[1]).toHaveClass('active');
    fireEvent.click(modes[0]!);
    expect(props.onGridMode).toHaveBeenCalledWith('prior');
  });

  it('is absent for the starting range', () => {
    renderStarting();
    expect(controls('analyzer.range.grid-mode')).toHaveLength(0);
  });
});

describe('control: analyzer.range.brush', () => {
  it('renders five weights, projects the active one, and dispatches a click', () => {
    const props = renderStarting(50);
    const brushes = controls('analyzer.range.brush');
    expect(brushes).toHaveLength(5);
    expect(brushes.map((brush) => brush.dataset.weight)).toEqual(['0', '25', '50', '75', '100']);
    expect(brushes[2]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(brushes[3]!);
    expect(props.onBrush).toHaveBeenCalledWith(75);
  });
});

describe('control: analyzer.range.brush-slider', () => {
  it('projects the brush and dispatches the slider value', () => {
    const props = renderStarting(50);
    const slider = control('analyzer.range.brush-slider') as HTMLInputElement;
    expect(slider.value).toBe('50');
    fireEvent.change(slider, { target: { value: '35' } });
    expect(props.onBrush).toHaveBeenCalledWith(35);
  });
});

describe('control: analyzer.range.brush-preview', () => {
  it('changes the swatch and readout with the slider (U-RESPONSE)', () => {
    renderStartingLive(50);
    const slider = control('analyzer.range.brush-slider') as HTMLInputElement;
    const preview = output('analyzer.range.brush-preview');
    const beforeStyle = preview.getAttribute('style');
    expect(preview).toHaveAttribute('data-weight', '50');
    expect(document.getElementById(slider.getAttribute('aria-controls')!)).not.toBeNull();

    fireEvent.change(slider, { target: { value: '90' } });

    expect(preview).toHaveAttribute('data-weight', '90');
    expect(preview.getAttribute('style')).not.toBe(beforeStyle);
    expect(output('analyzer.range.brush-readout')).toHaveTextContent('90%');
    expect(document.querySelector('[data-output-id="analyzer.range.selected-cell"]')).toBeNull();
  });
});

describe('control: analyzer.range.selected-cell', () => {
  it('previews the brush on the selected cell without dispatching paint (U-RESPONSE)', () => {
    const props = renderStartingLive(50);
    const slider = control('analyzer.range.brush-slider') as HTMLInputElement;
    const cell = controls('range.grid.cell')[0]!;
    const classId = Number(cell.dataset.classId);

    fireEvent.pointerDown(cell, { button: 0 });
    expect(cell).toHaveAttribute('aria-selected', 'true');
    const beforeBackground = cell.style.background;
    (props.onPaintStarting as unknown as ReturnType<typeof vi.fn>).mockClear();

    fireEvent.change(slider, { target: { value: '90' } });

    const selected = output('analyzer.range.selected-cell');
    expect(selected).toHaveAttribute('data-class-id', String(classId));
    expect(selected).toHaveAttribute('data-preview-weight', '90');
    expect(selected).toHaveTextContent('→ 90%');
    expect(cell).toHaveAttribute('data-preview-weight', '90');
    expect(cell.style.background).not.toBe(beforeBackground);
    expect(cell.getAttribute('aria-label')).toContain('preview 90 percent');
    expect(props.onPaintStarting).not.toHaveBeenCalled();

    fireEvent.pointerDown(cell, { button: 0 });
    expect(props.onPaintStarting).toHaveBeenLastCalledWith(props.seat.id, [classId], 90);
  });
});

describe('control: range.grid.cell', () => {
  it('paints the starting range from a grid cell with the active brush', () => {
    const props = renderStarting(50);
    const cells = controls('range.grid.cell');
    expect(cells).toHaveLength(169);
    const cell = cells[0]!;
    const classId = Number(cell.dataset.classId);
    fireEvent.click(cell);
    expect(props.onPaintStarting).toHaveBeenCalledWith(props.seat.id, [classId], 50);
  });

  it('is read-only for a carried posterior and emits nothing', () => {
    const props = renderAction();
    expect(document.querySelector('[role="grid"]')).toHaveAttribute('aria-readonly', 'true');
    const cell = controls('range.grid.manual-cell')[0]!;
    fireEvent.click(cell);
    expect(props.onPaintStarting).not.toHaveBeenCalled();
    expect(props.onPaintManual).not.toHaveBeenCalled();
  });
});

describe('control: range.grid.manual-cell', () => {
  it('paints a manually pinned posterior range', () => {
    const props = renderAction({
      range: { kind: 'manual', value: { kind: 'holdem', combos: new Float32Array(1326) } },
    });
    const cells = controls('range.grid.manual-cell');
    expect(cells).toHaveLength(169);
    const classId = Number(cells[0]!.dataset.classId);
    fireEvent.click(cells[0]!);
    expect(props.onPaintManual).toHaveBeenCalledWith(props.action.id, [classId], 50);
  });
});

describe('control: analyzer.range.combos', () => {
  it('projects the weighted combo count of the starting range', () => {
    renderStarting();
    expect(output('analyzer.range.combos')).toHaveTextContent(/combos/);
  });
});

describe('control: analyzer.range.brush-readout', () => {
  it('projects the active brush weight', () => {
    renderStarting(50);
    expect(output('analyzer.range.brush-readout')).toHaveTextContent('50%');
  });
});

describe('control: analyzer.range.readonly-note', () => {
  it('explains a read-only posterior and its source', () => {
    renderAction();
    const note = output('analyzer.range.readonly-note');
    expect(note).toHaveTextContent('This range comes from the Carried source.');
    expect(note).toHaveTextContent('Pinned range');
  });

  it('is absent for the editable starting range', () => {
    renderStarting();
    expect(document.querySelector('[data-output-id="analyzer.range.readonly-note"]')).toBeNull();
  });
});

describe('control: analyzer.range.node-summary', () => {
  it('projects the selected node composition and action badge', () => {
    const props = renderAction();
    const summary = output('analyzer.range.node-summary');
    expect(summary).toHaveTextContent('combos');
    expect(summary).toHaveTextContent('value');
    expect(summary).toHaveTextContent('air');
    expect(summary).toHaveTextContent(`action #${props.action.id}`);
  });

  it('is absent without a node', () => {
    renderStarting();
    expect(document.querySelector('[data-output-id="analyzer.range.node-summary"]')).toBeNull();
  });
});
