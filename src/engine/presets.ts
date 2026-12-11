import { parseRange } from './notation';
import type { RangeWeights } from './range';

export type Position = 'UTG' | 'UTG1' | 'UTG2' | 'MP' | 'MP1' | 'HJ' | 'CO' | 'BTN' | 'SB' | 'BB';
export type PresetAction = 'open' | 'defend' | '3bet';

export interface Preset {
  id: string;
  position: Position;
  action: PresetAction;
  /** For defend/3-bet charts, the position being faced. */
  vs?: Position;
  label: string;
  notation: string;
}

/**
 * Solver-inspired 10-handed baseline charts, not GTO outputs. The table has ten
 * seats: UTG, UTG+1, UTG+2, MP, MP+1, HJ, CO, BTN, SB, BB. Charts are assignable
 * to any seat in the app; each is labeled with the position it is written for.
 */
export const PRESETS: readonly Preset[] = [
  {
    id: 'UTG_open',
    position: 'UTG',
    action: 'open',
    label: 'UTG open',
    notation: '77+, ATs+, KTs+, QTs+, JTs, T9s, 98s, 87s, A5s-A2s, AQo+',
  },
  {
    id: 'UTG1_open',
    position: 'UTG1',
    action: 'open',
    label: 'UTG+1 open',
    notation: '66+, A9s+, KTs+, QTs+, JTs, T9s, 98s, 87s, 76s, A5s-A2s, AJo+, KQo',
  },
  {
    id: 'UTG2_open',
    position: 'UTG2',
    action: 'open',
    label: 'UTG+2 open',
    notation: '55+, A8s+, K9s+, Q9s+, J9s+, T8s+, 97s+, 86s+, 75s+, 65s, ATo+, KJo+, QJo',
  },
  {
    id: 'MP_open',
    position: 'MP',
    action: 'open',
    label: 'MP open',
    notation:
      '44+, A7s+, K8s+, Q9s+, J9s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, A9o+, KTo+, QTo+, JTo',
  },
  {
    id: 'MP1_open',
    position: 'MP1',
    action: 'open',
    label: 'MP+1 open',
    notation:
      '33+, A5s+, K7s+, Q8s+, J8s+, T7s+, 96s+, 85s+, 74s+, 64s+, 54s, A9o+, KTo+, QTo+, JTo',
  },
  {
    id: 'HJ_open',
    position: 'HJ',
    action: 'open',
    label: 'HJ open',
    notation:
      '22+, A4s+, K6s+, Q8s+, J8s+, T7s+, 96s+, 85s+, 75s+, 64s+, 54s, A8o+, KTo+, QTo+, JTo',
  },
  {
    id: 'CO_open',
    position: 'CO',
    action: 'open',
    label: 'CO open',
    notation:
      '22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 96s+, 85s+, 75s+, 64s+, 53s+, 43s, A4o+, K9o+, Q9o+, J9o+, T9o',
  },
  {
    id: 'BTN_open',
    position: 'BTN',
    action: 'open',
    label: 'BTN open',
    notation:
      '22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 95s+, 84s+, 74s+, 63s+, 53s+, 43s, A2o+, K7o+, Q8o+, J8o+, T8o+, 98o',
  },
  {
    id: 'SB_open',
    position: 'SB',
    action: 'open',
    label: 'SB open',
    notation:
      '22+, A2s+, K2s+, Q3s+, J5s+, T6s+, 95s+, 85s+, 74s+, 64s+, 54s, A2o+, K8o+, Q9o+, J9o+, T9o',
  },
  {
    id: 'BB_defend_vs_BTN',
    position: 'BB',
    action: 'defend',
    vs: 'BTN',
    label: 'BB defend vs BTN',
    notation:
      '22+, A2s+, K5s+, Q7s+, J8s+, T7s+, 96s+, 85s+, 75s+, 64s+, 53s+, A2o+, K9o+, Q9o+, J9o+, T8o+, 98o, 87o',
  },
  {
    id: 'BB_3bet_vs_BTN',
    position: 'BB',
    action: '3bet',
    vs: 'BTN',
    label: 'BB 3-bet vs BTN',
    notation: 'TT+, AJs+, KQs, A5s-A2s, KJs:50, QJs:50, AKo, AQo:50, KQo:50',
  },
  {
    id: 'SB_3bet_vs_BTN',
    position: 'SB',
    action: '3bet',
    vs: 'BTN',
    label: 'SB 3-bet vs BTN',
    notation: 'TT+, AQs+, AKo, A5s-A2s, KQs, KJs:50, QJs:50',
  },
  {
    id: 'BB_defend_vs_SB',
    position: 'BB',
    action: 'defend',
    vs: 'SB',
    label: 'BB defend vs SB',
    notation:
      '22+, A2s+, K2s+, Q2s+, J3s+, T4s+, 95s+, 85s+, 74s+, 64s+, 54s, A2o+, K2o+, Q4o+, J6o+, T7o+, 97o+, 86o+, 76o, 65o',
  },
  {
    id: 'BB_3bet_vs_SB',
    position: 'BB',
    action: '3bet',
    vs: 'SB',
    label: 'BB 3-bet vs SB',
    notation: '55+, A9s+, KTs+, QTs+, JTs, ATo+, KJo+, KQo, A5s-A2s:50',
  },
];

export const PRESETS_BY_ID: ReadonlyMap<string, Preset> = new Map(
  PRESETS.map((preset) => [preset.id, preset]),
);

/** Parse a preset's notation into weights, throwing if the chart is invalid. */
export function presetRange(id: string): RangeWeights {
  const preset = PRESETS_BY_ID.get(id);
  if (!preset) throw new Error(`Unknown preset: ${id}`);
  const { weights, errors } = parseRange(preset.notation);
  if (errors.length > 0) {
    throw new Error(`Preset ${id} has invalid notation: ${errors[0].message}`);
  }
  return weights;
}
