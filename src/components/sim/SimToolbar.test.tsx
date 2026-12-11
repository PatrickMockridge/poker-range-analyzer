// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { settleSession, simSession } from '../../test/fixtures/sim';
import { control, outputs } from '../../test/dom';
import type { SimSession } from '../../sim/types';
import { SimToolbar } from './SimToolbar';

function renderToolbar(state: SimSession = simSession()) {
  const props = {
    state,
    dispatch: vi.fn(),
    onOpenSetup: vi.fn(),
  };
  render(<SimToolbar {...props} />);
  return props;
}

describe('control: sim.toolbar.autoplay', () => {
  it('projects auto-play and dispatches its negation', () => {
    const props = renderToolbar();
    const button = control('sim.toolbar.autoplay');
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveTextContent('Auto-play hero: on');
    fireEvent.click(button);
    expect(props.dispatch).toHaveBeenCalledWith({ type: 'SET_AUTO_PLAY', value: false });
  });
});

describe('control: sim.toolbar.speed', () => {
  it('projects the speed and dispatches the chosen milliseconds', () => {
    const props = renderToolbar();
    const select = control('sim.toolbar.speed') as HTMLSelectElement;
    expect(select.value).toBe('500');
    fireEvent.change(select, { target: { value: '150' } });
    expect(props.dispatch).toHaveBeenCalledWith({ type: 'SET_SPEED', speedMs: 150 });
  });
});

describe('control: sim.toolbar.show-hands', () => {
  it('dispatches the opposite show-hands value', () => {
    const props = renderToolbar();
    const button = control('sim.toolbar.show-hands');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    expect(props.dispatch).toHaveBeenCalledWith({ type: 'SET_SHOW_HANDS', value: true });
  });
});

describe('control: sim.toolbar.history', () => {
  it('projects the history count and opens the panel', () => {
    const props = renderToolbar();
    const button = control('sim.toolbar.history');
    expect(button).toHaveTextContent('History (0)');
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    expect(props.dispatch).toHaveBeenCalledWith({ type: 'SET_HISTORY_OPEN', value: true });
  });
});

describe('control: sim.toolbar.next', () => {
  it('is disabled without a result and dispatches nothing', () => {
    const props = renderToolbar();
    const next = control('sim.toolbar.next');
    expect(next).toBeDisabled();
    fireEvent.click(next);
    expect(props.dispatch).not.toHaveBeenCalled();
  });

  it('is enabled after the hand settles', () => {
    const settled = settleSession(simSession());
    const props = renderToolbar(settled);
    const next = control('sim.toolbar.next');
    expect(next).toBeEnabled();
    fireEvent.click(next);
    expect(props.dispatch).toHaveBeenCalledWith({ type: 'NEXT_HAND' });
  });
});

describe('control: sim.toolbar.new-session', () => {
  it('opens the setup panel', () => {
    const props = renderToolbar();
    fireEvent.click(control('sim.toolbar.new-session'));
    expect(props.onOpenSetup).toHaveBeenCalledTimes(1);
  });
});

describe('control: sim.toolbar.dismiss-error', () => {
  it('clears the session error', () => {
    const props = renderToolbar({ ...simSession(), error: 'boom' });
    fireEvent.click(control('sim.toolbar.dismiss-error'));
    expect(props.dispatch).toHaveBeenCalledWith({ type: 'SET_ERROR', message: null });
  });
});

describe('control: sim.toolbar.badges', () => {
  it('projects the hand number and phase', () => {
    renderToolbar();
    const badges = outputs('sim.toolbar.badges');
    expect(badges).toHaveLength(2);
    expect(badges[0]).toHaveTextContent('hand #1');
    expect(badges[1]).toHaveTextContent('acting');
  });
});

describe('control: sim.toolbar.error', () => {
  it('renders the current error notice', () => {
    renderToolbar({ ...simSession(), error: 'boom' });
    expect(outputs('sim.toolbar.error')[0]).toHaveTextContent('boom');
  });
});
