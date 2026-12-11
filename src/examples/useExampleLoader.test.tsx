// @spec L-LOAD P-REIFY
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { SCENARIOS } from './index';
import { useExampleLoader } from './useExampleLoader';

describe('example.loader process', () => {
  it('rejects unknown ids without dispatching', () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() => useExampleLoader(dispatch));
    act(() => {
      expect(result.current.load('missing-example')).toBe(false);
    });
    expect(result.current.error).toContain('Unknown example');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('compiles a known scenario and dispatches LOAD_SCENARIO once', () => {
    const dispatch = vi.fn();
    const { result } = renderHook(() => useExampleLoader(dispatch));
    act(() => {
      expect(result.current.load(SCENARIOS[0]!.id)).toBe(true);
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      type: 'LOAD_SCENARIO',
      scenarioId: SCENARIOS[0]!.id,
    });
    expect(result.current.error).toBeNull();
  });

  it('loads a URL example once on mount and dismisses errors', () => {
    window.history.replaceState(null, '', `/?example=${SCENARIOS[0]!.id}`);
    const dispatch = vi.fn();
    const { result } = renderHook(() => useExampleLoader(dispatch));
    expect(dispatch).toHaveBeenCalledTimes(1);
    act(() => {
      result.current.load('missing-example');
    });
    expect(result.current.error).not.toBeNull();
    act(() => result.current.dismiss());
    expect(result.current.error).toBeNull();
    window.history.replaceState(null, '', '/');
  });
});
