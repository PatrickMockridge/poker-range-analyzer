import { useEffect, type Dispatch } from 'react';
import { Rng } from '../engine/rng';
import type { LegalAction, Replay } from '../engine/hand/types';
import { currentActor, deriveReplay, legalActionsAtNode } from '../sim/machine';
import { decideNpc, npcInputFor } from '../sim/policy/decide';
import type { SimEngineContext } from '../sim/policy/types';
import type { SimAction, SimChoice, SimHand, SimSession } from '../sim/types';

function mixSeed(a: number, b: number, c: number): number {
  let hash = (a ^ Math.imul(b + 1, 0x9e3779b1) ^ Math.imul(c + 1, 0x85ebca6b)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0xc2b2ae35) >>> 0;
  return (hash ^ (hash >>> 13)) >>> 0;
}

function fallbackChoice(hand: SimHand, replay: Replay, actor: number): SimChoice | null {
  const legal: LegalAction[] = legalActionsAtNode(hand, replay, actor);
  if (legal.some((action) => action.kind === 'check')) return { kind: 'check' };
  const call = legal.find((action) => action.kind === 'call');
  if (call && call.kind === 'call') return { kind: 'call', amount: call.amount };
  if (legal.some((action) => action.kind === 'draw')) return { kind: 'draw', discards: [] };
  if (legal.some((action) => action.kind === 'fold')) return { kind: 'fold' };
  const bet = legal.find((action) => action.kind === 'bet');
  if (bet && bet.kind === 'bet') return { kind: 'bet', amount: bet.min };
  const raise = legal.find((action) => action.kind === 'raise');
  if (raise && raise.kind === 'raise') return { kind: 'raise', raiseTo: raise.minRaiseTo };
  return null;
}

export function useSimController(options: {
  state: SimSession;
  dispatch: Dispatch<SimAction>;
  caches: SimEngineContext;
  active: boolean;
}): void {
  const { state, dispatch, caches, active } = options;

  useEffect(() => {
    if (!active || !state.hand || state.error) return;
    const hand = state.hand;
    const { replay, errors } = deriveReplay(hand);
    if (errors.length > 0) {
      if (state.error !== errors[0].message) {
        dispatch({ type: 'SET_ERROR', message: errors[0].message });
      }
      return;
    }

    const speed = Math.max(120, state.config.speedMs);
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (delay: number, action: SimAction): (() => void) => {
      timer = setTimeout(() => dispatch(action), delay);
      return () => clearTimeout(timer);
    };

    if (hand.phase === 'all-in-runout') {
      if (hand.revealedBoardCount >= 5) {
        return schedule(Math.min(300, speed), { type: 'SETTLE' });
      }
      return schedule(Math.max(180, Math.round(speed / 2)), { type: 'REVEAL_STREET' });
    }

    if (hand.phase === 'complete') {
      if (!hand.result) return schedule(120, { type: 'SETTLE' });
      return;
    }

    if (hand.phase === 'awaiting-hero') return;

    const actor = currentActor(hand, replay);
    if (actor === null) {
      return schedule(120, { type: 'SETTLE' });
    }
    if (actor === hand.table.heroSeatId && !state.config.autoPlayHero) return;

    timer = setTimeout(() => {
      const seed = mixSeed(hand.handSeed, hand.actions.length, actor);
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
    }, speed);
    return () => clearTimeout(timer);
  }, [active, state, dispatch, caches]);
}
