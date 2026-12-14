// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { defaultProfile } from '../../engine/belief/policy';
import { replayHand } from '../../engine/hand/replay';
import type { SparseBelief } from '../../engine/variant/types';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { apply, analyzerState, jobState } from '../../test/fixtures/analyzer';
import { control, controls, output } from '../../test/dom';
import { VariantInspector } from './VariantInspector';

function omahaState(): AnalyzerState {
  return apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' });
}

function belief(): SparseBelief {
  return { holeSize: 4, comboIds: Uint32Array.of(0), weights: Float32Array.of(100) };
}

function renderInspector(overrides: Partial<Parameters<typeof VariantInspector>[0]> = {}) {
  const state = overrides.state ?? omahaState();
  const props = {
    state,
    replay: replayHand(toHandState(state)).replay,
    seat: state.seats[0]!,
    action: null,
    node: null,
    profile: defaultProfile(),
    beliefs: state.seats.map(() => belief()),
    signature: 'signature-1',
    equityJob: jobState(),
    evJob: jobState(),
    onTab: vi.fn(),
    onSetStartingRange: vi.fn(),
    onApplyStartingPreset: vi.fn(),
    onSetSource: vi.fn(),
    onSetManualRange: vi.fn(),
    onPriorKind: vi.fn(),
    onPriorRole: vi.fn(),
    coverage: null,
    coverageStatus: 'idle' as const,
    coverageProgress: null,
    coverageError: null,
    onCoverageMetric: vi.fn(),
    onCoverageCancel: vi.fn(),
    onProfileChange: vi.fn(),
    onProfileField: vi.fn(),
    onTrust: vi.fn(),
    onRunEquity: vi.fn(),
    onCancelEquity: vi.fn(),
    onRunEv: vi.fn(),
    onCancelEv: vi.fn(),
    ...overrides,
  };
  render(<VariantInspector {...props} />);
  return props;
}

describe('control: variant.inspector.tab', () => {
  it('renders the seven tabs with the current tab selected', () => {
    renderInspector();
    const tabs = controls('variant.inspector.tab');
    expect(tabs).toHaveLength(7);
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Range',
      'Composition',
      'Profile',
      'Equity',
      'EV',
      'Pots',
      'Coverage',
    ]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
  });

  it('dispatches the clicked tab id', () => {
    const props = renderInspector();
    const tabs = controls('variant.inspector.tab');
    fireEvent.click(tabs[1]!);
    expect(props.onTab).toHaveBeenCalledWith('composition');
    fireEvent.click(tabs[4]!);
    expect(props.onTab).toHaveBeenLastCalledWith('ev');
    fireEvent.click(tabs[5]!);
    expect(props.onTab).toHaveBeenLastCalledWith('pots');
  });

  it('projects the active tab into aria-selected and the visible panel', () => {
    const base = omahaState();
    renderInspector({ state: { ...base, ui: { ...base.ui, tab: 'composition' } } });
    const tabs = controls('variant.inspector.tab');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'false');
    expect(output('variant.composition.empty')).toBeInTheDocument();
  });

  it('keeps the range panel mounted for the default tab', () => {
    renderInspector();
    expect(control('variant.range.prior-kind')).toBeInTheDocument();
  });

  it('moves between tabs with the arrow keys and wires the tabpanel', () => {
    const props = renderInspector();
    const tabs = controls('variant.inspector.tab');
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    expect(props.onTab).toHaveBeenCalledWith('composition');
    expect(tabs[1]).toHaveFocus();
    expect(tabs[2]).toHaveAttribute('aria-controls', 'variant-inspector-panel-policy');
    expect(document.getElementById('variant-inspector-panel-range')).toHaveAttribute(
      'aria-labelledby',
      'variant-inspector-tab-range',
    );
  });
});

describe('control: variant.inspector.next-actor', () => {
  it('names the next actor when the selected seat is not to act', () => {
    const state = apply(
      omahaState(),
      { type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'call', amount: 10 },
      { type: 'SET_TAB', tab: 'range' },
    ) as AnalyzerState;
    renderInspector({ state, seat: state.seats[0]! });
    expect(output('variant.inspector.next-actor')).toHaveTextContent('Next action: Opponent 1');
    expect(output('variant.inspector.next-actor')).toHaveTextContent('for You');
  });
});

describe('control: variant.inspector.question', () => {
  it('shows the question for the active tab', () => {
    renderInspector();
    expect(output('variant.inspector.question')).toHaveTextContent(
      'What hands can this player hold now?',
    );
  });
});
