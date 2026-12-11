// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { simSummary } from '../../test/fixtures/sim';
import type { SimHandSummary } from '../../sim/types';
import { control, controls, output, outputs } from '../../test/dom';
import { SimHistoryPanel } from './SimHistoryPanel';

function renderHistory(overrides: Partial<Parameters<typeof SimHistoryPanel>[0]> = {}) {
  const summary = simSummary();
  const props = {
    history: [summary] as readonly SimHandSummary[],
    incognito: false,
    open: true,
    onClose: vi.fn(),
    onToggleIncognito: vi.fn(),
    onClear: vi.fn(),
    onReview: vi.fn(),
    ...overrides,
  };
  render(<SimHistoryPanel {...props} />);
  return { ...props, summary };
}

describe('control: sim.history.incognito', () => {
  it('projects the off state and toggles it', () => {
    const props = renderHistory();
    const button = control('sim.history.incognito');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(button).toHaveTextContent('Incognito');
    fireEvent.click(button);
    expect(props.onToggleIncognito).toHaveBeenCalledTimes(1);
  });

  it('projects the on state', () => {
    renderHistory({ incognito: true });
    expect(control('sim.history.incognito')).toHaveAttribute('aria-pressed', 'true');
    expect(control('sim.history.incognito')).toHaveTextContent('Incognito: on');
  });
});

describe('control: sim.history.clear', () => {
  it('requests a history clear', () => {
    const props = renderHistory();
    fireEvent.click(control('sim.history.clear'));
    expect(props.onClear).toHaveBeenCalledTimes(1);
  });
});

describe('control: sim.history.close', () => {
  it('requests the panel close', () => {
    const props = renderHistory();
    fireEvent.click(control('sim.history.close'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });
});

describe('control: sim.history.review', () => {
  it('reviews a stored hand hidden or revealed', () => {
    const props = renderHistory();
    const buttons = controls('sim.history.review');
    expect(buttons).toHaveLength(2);
    expect(buttons.map((button) => button.getAttribute('data-reveal'))).toEqual(['false', 'true']);
    fireEvent.click(buttons[0]!);
    expect(props.onReview).toHaveBeenCalledWith(props.summary, false);
    fireEvent.click(buttons[1]!);
    expect(props.onReview).toHaveBeenCalledWith(props.summary, true);
  });
});

describe('control: sim.history.empty', () => {
  it('reports an empty history', () => {
    renderHistory({ history: [] });
    expect(output('sim.history.empty')).toHaveTextContent('No completed hands yet.');
    expect(outputs('sim.history.rows')).toHaveLength(0);
  });

  it('renders nothing while the panel is closed', () => {
    renderHistory({ open: false });
    expect(controls('sim.history.close')).toHaveLength(0);
  });
});

describe('control: sim.history.rows', () => {
  it('projects the stored hand title, pot, and outcome', () => {
    const props = renderHistory();
    const rows = output('sim.history.rows');
    expect(rows).toHaveTextContent('Simulated hand #1');
    expect(rows).toHaveTextContent(`pot ${props.summary.result.pot}`);
    expect(rows).toHaveTextContent(
      props.summary.result.reason === 'fold' ? 'won by fold' : 'showdown',
    );
  });
});
