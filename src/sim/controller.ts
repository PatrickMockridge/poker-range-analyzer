import type { LegalAction, Replay } from '../engine/hand/types';
import { currentActor, deriveReplay, legalActionsAtNode } from './machine';
import type { SimAction, SimChoice, SimHand, SimSession } from './types';

/**
 * Deterministic mix used for per-decision seeds.
 *
 * Design: seeds depend only on the hand seed, action count, and seat, so replaying the same
 * transcript is reproducible (`S-DET`).
 *
 * @spec S-DET
 */
export function mixSeed(a: number, b: number, c: number): number {
  let hash = (a ^ Math.imul(b + 1, 0x9e3779b1) ^ Math.imul(c + 1, 0x85ebca6b)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0xc2b2ae35) >>> 0;
  return (hash ^ (hash >>> 13)) >>> 0;
}

/**
 * Legal fallback used if a policy decision throws.
 *
 * Design: preference order is check, call, draw, fold, minimum bet, minimum raise. The fallback
 * never invents an illegal size (`S-REDUCE`).
 *
 * @spec S-CTRL
 */
export function fallbackChoice(hand: SimHand, replay: Replay, actor: number): SimChoice | null {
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

/**
 * One planned controller step.
 *
 * Design: the planner is pure and returns a description; the hook executes it. `dispatch` steps
 * are direct reducer actions (reveal, settle), `decide` steps carry the public inputs needed to
 * compute an NPC choice when the timer fires, `error` reifies a replay failure, and `wait` means
 * no timer (`S-CTRL`).
 */
export type SimPlan =
  | { kind: 'dispatch'; delayMs: number; action: SimAction }
  | {
      kind: 'decide';
      delayMs: number;
      hand: SimHand;
      replay: Replay;
      actor: number;
      seed: number;
    }
  | { kind: 'error'; message: string }
  | { kind: 'wait' };

/**
 * Plan the next automatic simulator step.
 *
 * Design: phases are handled in the same order as the UI loop: replay errors, all-in runout
 * reveal/settle, complete-without-result settle, hero wait, then NPC or auto-played hero
 * decision. The function reads state only and performs no I/O.
 *
 * @spec S-CTRL, S-DET
 */
export function planSimStep(state: SimSession): SimPlan {
  const hand = state.hand;
  if (!hand || state.error) return { kind: 'wait' };

  const { replay, errors } = deriveReplay(hand);
  if (errors.length > 0) return { kind: 'error', message: errors[0].message };

  const speed = Math.max(120, state.config.speedMs);

  if (hand.phase === 'all-in-runout') {
    return hand.revealedBoardCount >= 5
      ? { kind: 'dispatch', delayMs: Math.min(300, speed), action: { type: 'SETTLE' } }
      : {
          kind: 'dispatch',
          delayMs: Math.max(180, Math.round(speed / 2)),
          action: { type: 'REVEAL_STREET' },
        };
  }

  if (hand.phase === 'complete') {
    return hand.result
      ? { kind: 'wait' }
      : { kind: 'dispatch', delayMs: 120, action: { type: 'SETTLE' } };
  }

  if (hand.phase === 'awaiting-hero') return { kind: 'wait' };

  const actor = currentActor(hand, replay);
  if (actor === null) {
    return { kind: 'dispatch', delayMs: 120, action: { type: 'SETTLE' } };
  }
  if (actor === hand.table.heroSeatId && !state.config.autoPlayHero) return { kind: 'wait' };

  return {
    kind: 'decide',
    delayMs: speed,
    hand,
    replay,
    actor,
    seed: mixSeed(hand.handSeed, hand.actions.length, actor),
  };
}
