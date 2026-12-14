// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { analyzerState, derived, jobState } from '../../test/fixtures/analyzer';
import { controls, output } from '../../test/dom';
import { Inspector } from './Inspector';

const TABS = ['range', 'composition', 'policy', 'equity', 'ev', 'pots', 'coverage'] as const;

function renderInspector() {
  const state = analyzerState();
  const { replay, conditioning } = derived(state);
  const props = {
    state,
    replay,
    conditioning,
    seat: state.seats[0]!,
    action: null,
    node: null,
    timeline: null,
    profile: state.profiles.balanced!,
    signature: 'signature',
    equityJob: jobState(),
    evJob: jobState(),
    onTab: vi.fn(),
    onBrush: vi.fn(),
    onGridMode: vi.fn(),
    onPaintStarting: vi.fn(),
    onImportStarting: vi.fn(),
    onApplyStartingPreset: vi.fn(),
    onSetSource: vi.fn(),
    onPaintManual: vi.fn(),
    onPriorKind: vi.fn(),
    onPriorRole: vi.fn(),
    onDisplayMode: vi.fn(),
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
  };
  render(<Inspector {...props} />);
  return props;
}

describe('control: analyzer.inspector.tab', () => {
  it('renders seven tabs and marks the selected tab', () => {
    renderInspector();
    const tabs = controls('analyzer.inspector.tab');
    expect(tabs).toHaveLength(7);
    expect(tabs.map((tab) => tab.dataset.tab)).toEqual([...TABS]);
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
  });

  it('dispatches the clicked tab id for every tab', () => {
    const props = renderInspector();
    const tabs = controls('analyzer.inspector.tab');
    for (const tab of tabs) fireEvent.click(tab);
    expect(props.onTab.mock.calls.map((call) => call[0])).toEqual([...TABS]);
  });

  it('moves between tabs with the arrow keys and wires the tabpanel', () => {
    const props = renderInspector();
    const tabs = controls('analyzer.inspector.tab');
    fireEvent.keyDown(tabs[0]!, { key: 'ArrowRight' });
    expect(props.onTab).toHaveBeenCalledWith('composition');
    expect(tabs[1]).toHaveFocus();
    expect(tabs[0]).toHaveAttribute('aria-controls', 'inspector-panel-range');
    expect(tabs[1]).toHaveAttribute('aria-controls', 'inspector-panel-composition');
    expect(document.getElementById('inspector-panel-range')).toHaveAttribute(
      'aria-labelledby',
      'inspector-tab-range',
    );
  });
});

describe('control: analyzer.inspector.question', () => {
  it('shows the question for the active tab', () => {
    renderInspector();
    expect(output('analyzer.inspector.question')).toHaveTextContent(
      'What hands can this player hold now?',
    );
  });
});
