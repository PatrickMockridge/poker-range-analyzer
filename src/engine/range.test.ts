import { describe, expect, it } from 'vitest';
import { CLASS_COUNT, COMBO_COUNT, classComboCount, classIdFromRanks } from './cards';
import {
  classIdToGridCell,
  classLabel,
  cloneRange,
  fullRange,
  gridCellToClassId,
  nonzeroClassCount,
  nonzeroCombos,
  weightedComboCount,
} from './range';

describe('grid mapping', () => {
  it('round-trips all 169 cells', () => {
    const seen = new Set<number>();
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 13; col++) {
        const id = gridCellToClassId(row, col);
        expect(id).toBeGreaterThanOrEqual(0);
        expect(id).toBeLessThan(CLASS_COUNT);
        expect(seen.has(id)).toBe(false);
        seen.add(id);
        expect(classIdToGridCell(id)).toEqual({ row, col });
      }
    }
    expect(seen.size).toBe(169);
  });

  it('places pairs on the diagonal and suited/offsuit on either side', () => {
    expect(gridCellToClassId(0, 0)).toBe(classIdFromRanks(12, 12, false)); // AA
    expect(gridCellToClassId(0, 1)).toBe(classIdFromRanks(12, 11, true)); // AKs
    expect(gridCellToClassId(1, 0)).toBe(classIdFromRanks(12, 11, false)); // AKo
    expect(classIdToGridCell(classIdFromRanks(12, 11, true))).toEqual({ row: 0, col: 1 });
    expect(classIdToGridCell(classIdFromRanks(12, 11, false))).toEqual({ row: 1, col: 0 });
  });
});

describe('class labels and combo counts', () => {
  it('labels pairs, suited, and offsuit hands', () => {
    expect(classLabel(classIdFromRanks(12, 12, false))).toBe('AA');
    expect(classLabel(classIdFromRanks(12, 11, true))).toBe('AKs');
    expect(classLabel(classIdFromRanks(12, 11, false))).toBe('AKo');
  });

  it('counts combos per class type', () => {
    expect(classComboCount(classIdFromRanks(12, 12, false))).toBe(6);
    expect(classComboCount(classIdFromRanks(12, 11, true))).toBe(4);
    expect(classComboCount(classIdFromRanks(12, 11, false))).toBe(12);
  });
});

describe('range summaries', () => {
  it('counts all 1326 combos for a full range and zero for an empty one', () => {
    expect(weightedComboCount(fullRange())).toBe(COMBO_COUNT);
    expect(weightedComboCount(new Uint8Array(CLASS_COUNT))).toBe(0);
  });

  it('scales combo counts by weight', () => {
    const halfAces = new Uint8Array(CLASS_COUNT);
    halfAces[classIdFromRanks(12, 12, false)] = 50;
    expect(weightedComboCount(halfAces)).toBe(3);
    expect(nonzeroClassCount(halfAces)).toBe(1);
  });

  it('clones without aliasing', () => {
    const a = fullRange();
    const b = cloneRange(a);
    b[0] = 0;
    expect(a[0]).toBe(100);
    expect(b[0]).toBe(0);
  });
});

describe('nonzeroCombos', () => {
  it('returns exactly the combos whose class weight is nonzero', () => {
    const full = nonzeroCombos(fullRange());
    expect(full.length).toBe(COMBO_COUNT);

    const aces = new Uint8Array(CLASS_COUNT);
    aces[classIdFromRanks(12, 12, false)] = 100;
    expect(nonzeroCombos(aces).length).toBe(6);

    expect(nonzeroCombos(new Uint8Array(CLASS_COUNT)).length).toBe(0);
  });
});
