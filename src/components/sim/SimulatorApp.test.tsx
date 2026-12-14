// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { ActionRecord } from '../../engine/hand/types';
import { createInitialSimState } from '../../sim/session';
import type { SimSession } from '../../sim/types';
import { heroSession } from '../../test/fixtures/sim';
import { control, output } from '../../test/dom';
import { SimulatorApp } from './SimulatorApp';

function renderApp(overrides: Partial<Parameters<typeof SimulatorApp>[0]> = {}) {
  const props = {
    state: createInitialSimState(),
    dispatch: vi.fn(),
    mode: 'simulator' as const,
    onMode: vi.fn(),
    onReview: vi.fn(),
    ...overrides,
  };
  render(<SimulatorApp {...props} />);
  return props;
}

function errorState(): SimSession {
  const base = heroSession();
  const badAction: ActionRecord = {
    id: 1,
    street: 'preflop',
    seatId: 1,
    kind: 'check',
    amount: 0,
    range: { kind: 'model' },
  };
  return {
    ...base,
    hand: { ...base.hand!, actions: [badAction] },
    error: 'The hand transcript is invalid.',
  };
}

describe('control: sim.errors', () => {
  it('renders the first replay error above the workspace', () => {
    renderApp({ state: errorState() });
    expect(output('sim.errors')).toHaveTextContent("It is not Seat 2's turn to act");
  });
});

describe('control: sim.footer', () => {
  it('renders the simulator footer on the setup screen', () => {
    renderApp();
    expect(output('sim.footer')).toHaveTextContent('Watch the inference:');
    expect(output('sim.footer')).toHaveTextContent(
      'opponents use the same range/equity engine as the analyzer',
    );
  });

  it('renders the setup panel and dispatches START_SESSION', () => {
    const props = renderApp();
    expect(control('sim.setup.start')).toHaveTextContent('Deal first hand');
    fireEvent.click(control('sim.setup.start'));
    expect(props.dispatch).toHaveBeenCalledWith({
      type: 'START_SESSION',
      config: expect.any(Object),
    });
  });
});
