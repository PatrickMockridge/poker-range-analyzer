import type { VariantSpec } from '../variant/registry';
import { variantSpec } from '../variant/registry';
import type { BettingStructure } from '../variant/types';
import type { HandState, Street } from './types';

export interface BettingRules {
  structure: BettingStructure;
  smallBet: number;
  bigBet: number;
  raiseCap: number;
  bigBlind: number;
}

export function bettingRulesOf(hand: HandState): BettingRules {
  const spec = variantSpec(hand.variant);
  const structure = hand.betting ?? spec.defaultStructure;
  return {
    structure,
    smallBet: hand.fixedLimit?.smallBet ?? hand.bigBlind,
    bigBet: hand.fixedLimit?.bigBet ?? hand.bigBlind * 2,
    raiseCap: hand.fixedLimit?.raiseCap ?? 4,
    bigBlind: hand.bigBlind,
  };
}

/** Fixed-limit bet size for a street: small on the first round/flop, big after. */
export function betUnitForStreet(spec: VariantSpec, street: Street, rules: BettingRules): number {
  if (spec.id === 'five-card-draw') {
    if (street === 'predraw') return rules.smallBet;
    if (street === 'postdraw') return rules.bigBet;
    return rules.smallBet;
  }
  if (street === 'preflop' || street === 'flop') return rules.smallBet;
  return rules.bigBet;
}

/**
 * Pot-limit maximum total street commitment after a raise.
 * Standard formula: current bet + pot before the action + the call.
 */
export function potLimitMaxRaiseTo(
  currentBet: number,
  potBefore: number,
  committedStreet: number,
): number {
  const toCall = Math.max(0, currentBet - committedStreet);
  return currentBet + potBefore + toCall;
}

export function potLimitMaxBet(stack: number, potBefore: number): number {
  return Math.min(stack, Math.max(0, potBefore));
}

export function raiseCapReached(rules: BettingRules, betsThisStreet: number): boolean {
  return rules.structure === 'fixed-limit' && betsThisStreet >= rules.raiseCap;
}

export function isFixedLimit(rules: BettingRules): boolean {
  return rules.structure === 'fixed-limit';
}

export function isPotLimit(rules: BettingRules): boolean {
  return rules.structure === 'pot-limit';
}
