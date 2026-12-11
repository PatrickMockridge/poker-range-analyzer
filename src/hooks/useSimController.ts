import { useEffect, type Dispatch } from 'react';
import { Rng } from '../engine/rng';
import { fallbackChoice, mixSeed, planSimStep } from '../sim/controller';
import { decideNpc, npcInputFor } from '../sim/policy/decide';
import type { SimEngineContext } from '../sim/policy/types';
import type { SimAction, SimChoice, SimSession } from '../sim/types';

/**
 * Execute the pure simulator step plan with timers.
 *
 * Design: `planSimStep` decides what should happen; this effect only schedules it, computes an
 * NPC choice in the callback, and dispatches one action. Cleanup clears the timer, so a
 * StrictMode remount cannot leave two pending steps (`S-CTRL`, `P-TIMER`). The decision itself
 * is synchronous and bounded by the precision-tier trial caps (`S-DET`).
 *
 * Effects: schedules one `setTimeout`; posts no messages; dispatches `SimAction`s.
 *
 * @spec S-CTRL, P-TERM
 */
export function useSimController(options: {
  state: SimSession;
  dispatch: Dispatch<SimAction>;
  caches: SimEngineContext;
  active: boolean;
}): void {
  const { state, dispatch, caches, active } = options;

  useEffect(() => {
    if (!active) return;
    const plan = planSimStep(state);
    if (plan.kind === 'wait') return;
    if (plan.kind === 'error') {
      if (state.error !== plan.message) {
        dispatch({ type: 'SET_ERROR', message: plan.message });
      }
      return;
    }

    const timer = setTimeout(() => {
      if (plan.kind === 'dispatch') {
        dispatch(plan.action);
        return;
      }
      const { hand, replay, actor, seed } = plan;
      let choice: SimChoice;
      try {
        const input = npcInputFor(
          hand,
          replay,
          actor,
          caches,
          new Rng(mixSeed(seed, 1, 0)),
          mixSeed(seed, 2, 0),
          state.config.precision,
        );
        choice = decideNpc(input);
      } catch {
        choice = fallbackChoice(hand, replay, actor) ?? { kind: 'fold' };
      }
      dispatch({ type: 'APPLY_ACTION', choice });
    }, plan.delayMs);
    return () => clearTimeout(timer);
  }, [active, state, dispatch, caches]);
}
