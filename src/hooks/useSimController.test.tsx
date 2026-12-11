// @spec S-CTRL P-TERM
import { StrictMode, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { BoardFeatureCache } from '../engine/belief/features';
import { DrawFeatureCache } from '../engine/belief/drawFeatures';
import { OmahaFeatureCache } from '../engine/belief/omahaFeatures';
import { simSession, heroSession } from '../test/fixtures/sim';
import { useSimController } from './useSimController';

const caches = {
  features: new BoardFeatureCache(),
  omaha: new OmahaFeatureCache(),
  draw: new DrawFeatureCache(),
};

function wrapper({ children }: { children: ReactNode }) {
  return <StrictMode>{children}</StrictMode>;
}

describe('sim.controller process', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('schedules one settle for a completed hand despite StrictMode', () => {
    const session = simSession();
    const state = { ...session, hand: { ...session.hand!, phase: 'complete' as const } };
    const dispatch = vi.fn();
    renderHook(() => useSimController({ state, dispatch, caches, active: true }), { wrapper });
    act(() => vi.advanceTimersByTime(120));
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledWith({ type: 'SETTLE' });
  });

  it('reveals an all-in street before settling', () => {
    const session = simSession();
    const state = {
      ...session,
      hand: { ...session.hand!, phase: 'all-in-runout' as const, revealedBoardCount: 0 },
    };
    const dispatch = vi.fn();
    renderHook(() => useSimController({ state, dispatch, caches, active: true }), { wrapper });
    act(() => vi.advanceTimersByTime(250));
    expect(dispatch).toHaveBeenCalledWith({ type: 'REVEAL_STREET' });
  });

  it('waits for a manual hero and clears timers on unmount', () => {
    const waiting = heroSession();
    const dispatch = vi.fn();
    const { unmount, rerender } = renderHook(
      ({ state }) => useSimController({ state, dispatch, caches, active: true }),
      { wrapper, initialProps: { state: waiting } },
    );
    act(() => vi.advanceTimersByTime(1000));
    expect(dispatch).not.toHaveBeenCalled();

    const session = simSession();
    rerender({ state: { ...session, hand: { ...session.hand!, phase: 'complete' as const } } });
    unmount();
    act(() => vi.advanceTimersByTime(1000));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('does nothing while inactive', () => {
    const session = simSession();
    const state = { ...session, hand: { ...session.hand!, phase: 'complete' as const } };
    const dispatch = vi.fn();
    renderHook(() => useSimController({ state, dispatch, caches, active: false }), { wrapper });
    act(() => vi.advanceTimersByTime(1000));
    expect(dispatch).not.toHaveBeenCalled();
  });
});
