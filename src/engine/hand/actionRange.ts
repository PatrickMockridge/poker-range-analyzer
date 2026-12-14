import type { ActionRangeState, RangeSource } from './types';

/**
 * Derive the display source label from an action's single range value.
 *
 * @spec L-ONE
 */
export function rangeSourceOf(range: ActionRangeState): RangeSource {
  if (range.kind === 'chart') return 'preset';
  return range.kind;
}
