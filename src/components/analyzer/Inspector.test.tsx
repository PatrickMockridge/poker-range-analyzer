// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { analyzerState, derived, jobState } from '../../test/fixtures/analyzer';
import { controls } from '../../test/dom';
import { Inspector } from './Inspector';

const TABS = ['range', 'composition', 'policy', 'equity', 'ev', 'pots'] as const;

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
  it('renders six tabs and marks the selected tab', () => {
    renderInspector();
    const tabs = controls('analyzer.inspector.tab');
    expect(tabs).toHaveLength(6);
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
});
