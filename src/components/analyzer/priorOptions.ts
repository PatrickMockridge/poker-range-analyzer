import type { Position } from '../../engine/hand/types';
import type { PriorAction } from '../../engine/range/priorModel';
import type { PriorSpec } from '../../state/prior';

export const PRIOR_KINDS = ['computed', 'chart', 'manual'] as const;

export const ROLE_OPTIONS: Array<{
  value: string;
  action: PriorAction;
  vs?: Position;
  label: string;
}> = [
  { value: 'open', action: 'open', label: 'Open' },
  { value: 'defend:BTN', action: 'defend', vs: 'BTN', label: 'Defend vs BTN' },
  { value: 'defend:SB', action: 'defend', vs: 'SB', label: 'Defend vs SB' },
  { value: '3bet:BTN', action: '3bet', vs: 'BTN', label: '3-bet vs BTN' },
  { value: '3bet:SB', action: '3bet', vs: 'SB', label: '3-bet vs SB' },
];

export function roleValue(prior: PriorSpec): string {
  if (prior.kind !== 'computed') return 'open';
  return prior.vs ? `${prior.action}:${prior.vs}` : prior.action;
}

export function roleLabel(prior: PriorSpec): string {
  if (prior.kind !== 'computed') return '';
  const option = ROLE_OPTIONS.find((entry) => entry.value === roleValue(prior));
  return option?.label ?? prior.action;
}

export function positionLabel(position: Position): string {
  if (position === 'UTG1') return 'UTG+1';
  if (position === 'MP1') return 'MP+1';
  return position;
}
