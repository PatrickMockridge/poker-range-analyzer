import {
  CLASS_COUNT,
  COMBO_CLASS,
  COMBO_COUNT,
  RANKS_DESC,
  RANK_CHARS,
  classComboCount,
  classIdFromRanks,
  getClassRanks,
} from './cards';

/** 169 class weights, each 0..100. Indexed by class id. */
export type RangeWeights = Uint8Array;

export function emptyRange(): RangeWeights {
  return new Uint8Array(CLASS_COUNT);
}

export function fullRange(): RangeWeights {
  return new Uint8Array(CLASS_COUNT).fill(100);
}

export function cloneRange(range: RangeWeights): RangeWeights {
  return new Uint8Array(range);
}

export function setClass(range: RangeWeights, id: number, weight: number): void {
  range[id] = Math.max(0, Math.min(100, Math.round(weight)));
}

export function getClass(range: RangeWeights, id: number): number {
  return range[id];
}

/** Map a 13x13 grid cell (row, col) to a class id. Ranks descend A..2. */
export function gridCellToClassId(row: number, col: number): number {
  const rowRank = RANKS_DESC[row];
  const colRank = RANKS_DESC[col];
  if (row === col) return classIdFromRanks(rowRank, rowRank, false);
  if (row < col) return classIdFromRanks(rowRank, colRank, true);
  return classIdFromRanks(colRank, rowRank, false);
}

export function classIdToGridCell(id: number): { row: number; col: number } {
  const { hi, lo, suited, pair } = getClassRanks(id);
  if (pair) return { row: 12 - hi, col: 12 - hi };
  if (suited) return { row: 12 - hi, col: 12 - lo };
  return { row: 12 - lo, col: 12 - hi };
}

export function classLabel(id: number): string {
  const { hi, lo, suited, pair } = getClassRanks(id);
  if (pair) return RANK_CHARS[hi] + RANK_CHARS[hi];
  return RANK_CHARS[hi] + RANK_CHARS[lo] + (suited ? 's' : 'o');
}

/** The range weight for a specific combo (two concrete cards). */
export function comboWeight(range: RangeWeights, comboId: number): number {
  return range[COMBO_CLASS[comboId]];
}

/** Sum of weights * combos, expressed in "combos" (e.g. 1326 = full range). */
export function weightedComboCount(range: RangeWeights): number {
  let total = 0;
  for (let id = 0; id < CLASS_COUNT; id++) {
    const w = range[id];
    if (w !== 0) total += (w / 100) * classComboCount(id);
  }
  return total;
}

export function nonzeroClassCount(range: RangeWeights): number {
  let n = 0;
  for (let id = 0; id < CLASS_COUNT; id++) if (range[id] !== 0) n++;
  return n;
}

export function rangeEquals(a: RangeWeights, b: RangeWeights): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** All combo ids with nonzero weight, optionally filtered by a keep predicate. */
export function nonzeroCombos(range: RangeWeights): Uint16Array {
  const out = new Uint16Array(COMBO_COUNT);
  let n = 0;
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    if (range[COMBO_CLASS[combo]] !== 0) out[n++] = combo;
  }
  return out.subarray(0, n);
}
