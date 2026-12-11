import { RANK_CHARS, rankOf, suitOf, type Card } from '../cards';
import { comboRank } from './combinadics';

/**
 * A variant range class is a rank multiset plus a suit-shape partition.
 * Examples: AAKQ|2,2 (double-suited AAKQ), AA*** -> various five-card classes.
 * The shape is the sorted descending list of suit counts, e.g. 3,1 or 2,2,1.
 */
export interface VariantClass {
  key: string;
  ranks: number[];
  shape: number[];
  holeSize: number;
}

export function shapeOfCards(cards: readonly Card[]): number[] {
  const suitCounts = [0, 0, 0, 0];
  for (const card of cards) suitCounts[suitOf(card)]++;
  return suitCounts.filter((count) => count > 0).sort((a, b) => b - a);
}

export function shapeKey(shape: readonly number[]): string {
  return shape.join(',');
}

export function rankKeyOfRanks(ranks: readonly number[]): string {
  return ranks
    .slice()
    .sort((a, b) => b - a)
    .map((rank) => RANK_CHARS[rank])
    .join('');
}

export function classKeyOfCards(cards: readonly Card[]): string {
  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  return `${rankKeyOfRanks(ranks)}|${shapeKey(shapeOfCards(cards))}`;
}

export function classKeyOfRanks(ranks: readonly number[], shape: readonly number[]): string {
  return `${rankKeyOfRanks(ranks)}|${shapeKey(shape)}`;
}

export function parseClassKey(key: string): VariantClass {
  const [rankText, shapeText] = key.split('|');
  if (!rankText || !shapeText) throw new Error(`Invalid class key: ${key}`);
  const ranks: number[] = [];
  for (const char of rankText) {
    const rank = RANK_CHARS.indexOf(char.toUpperCase());
    if (rank < 0) throw new Error(`Invalid rank in class key: ${key}`);
    ranks.push(rank);
  }
  const shape = shapeText.split(',').map((part) => {
    const value = Number(part);
    if (!Number.isInteger(value) || value <= 0)
      throw new Error(`Invalid shape in class key: ${key}`);
    return value;
  });
  if (shape.reduce((sum, value) => sum + value, 0) !== ranks.length) {
    throw new Error(`Shape does not match rank count: ${key}`);
  }
  return { key, ranks, shape, holeSize: ranks.length };
}

interface SuitAssignment {
  suits: number[];
  shape: number[];
}

function forEachAssignment(
  ranks: readonly number[],
  callback: (assignment: SuitAssignment) => void,
): void {
  const suits = new Array<number>(ranks.length).fill(0);
  const shape = [0, 0, 0, 0];
  const visit = (index: number): void => {
    if (index === ranks.length) {
      const compact = shape.filter((count) => count > 0).sort((a, b) => b - a);
      callback({ suits: suits.slice(), shape: compact });
      return;
    }
    for (let suit = 0; suit < 4; suit++) {
      suits[index] = suit;
      shape[suit]++;
      visit(index + 1);
      shape[suit]--;
    }
  };
  visit(0);
}

function validAssignment(ranks: readonly number[], suits: readonly number[]): boolean {
  const seen = new Set<number>();
  for (let i = 0; i < ranks.length; i++) {
    const card = ranks[i] * 4 + suits[i];
    if (seen.has(card)) return false;
    seen.add(card);
  }
  return true;
}

const shapesByRanks = new Map<string, string[]>();

/** All suit shapes reachable by a rank multiset, as canonical shape keys. */
export function shapesForRanks(ranks: readonly number[]): string[] {
  const key = rankKeyOfRanks(ranks);
  const cached = shapesByRanks.get(key);
  if (cached) return cached;
  const shapes = new Set<string>();
  forEachAssignment(ranks, ({ suits, shape }) => {
    if (validAssignment(ranks, suits)) shapes.add(shapeKey(shape));
  });
  const list = [...shapes].sort();
  shapesByRanks.set(key, list);
  return list;
}

const expansionCache = new Map<string, Uint32Array>();

/** All combinadic combo ids belonging to a class. */
export function expandClass(key: string): Uint32Array {
  const cached = expansionCache.get(key);
  if (cached) return cached;
  const parsed = parseClassKey(key);
  const target = shapeKey(parsed.shape);
  const ids = new Set<number>();
  forEachAssignment(parsed.ranks, ({ suits, shape }) => {
    if (shapeKey(shape) !== target) return;
    if (!validAssignment(parsed.ranks, suits)) return;
    const cards = parsed.ranks.map((rank, index) => rank * 4 + suits[index]);
    ids.add(comboRank(cards));
  });
  const out = Uint32Array.from([...ids].sort((a, b) => a - b));
  expansionCache.set(key, out);
  return out;
}

const patternExpansionCache = new Map<string, Uint32Array>();

/** Canonical rank pattern: fixed ranks descending, wildcards last. */
export function canonicalRankPattern(pattern: string): string {
  const fixed: number[] = [];
  let wildcards = 0;
  for (const char of pattern) {
    if (char === '*') {
      wildcards++;
      continue;
    }
    const rank = RANK_CHARS.indexOf(char.toUpperCase());
    if (rank < 0) throw new Error(`Invalid rank in pattern: ${pattern}`);
    fixed.push(rank);
  }
  fixed.sort((a, b) => b - a);
  return `${fixed.map((rank) => RANK_CHARS[rank]).join('')}${'*'.repeat(wildcards)}`;
}

/** Canonical shape key: positive integer parts sorted descending. */
export function canonicalShapeKey(shape: string | readonly number[]): string {
  const parts =
    typeof shape === 'string'
      ? shape.split(',').map((part) => Number(part.trim()))
      : shape.map((part) => Number(part));
  if (parts.length === 0) throw new Error(`Invalid shape: ${String(shape)}`);
  for (const part of parts) {
    if (!Number.isInteger(part) || part <= 0) throw new Error(`Invalid shape: ${String(shape)}`);
  }
  return shapeKey(parts.slice().sort((a, b) => b - a));
}

/**
 * Every combinadic combo id matching a rank pattern and optional suit shape.
 * Cached because conditioning and previews walk the same patterns repeatedly.
 */
export function expandPattern(pattern: string, shape?: string): Uint32Array {
  const canonical = canonicalRankPattern(pattern);
  const shapeKeyName = shape === undefined ? undefined : canonicalShapeKey(shape);
  const cacheKey = `${canonical}|${shapeKeyName ?? '*'}`;
  const cached = patternExpansionCache.get(cacheKey);
  if (cached) return cached;

  if (
    shapeKeyName !== undefined &&
    shapeKeyName.split(',').reduce((sum, part) => sum + Number(part), 0) !== canonical.length
  ) {
    throw new Error(`Shape ${shapeKeyName} does not fit pattern ${canonical}`);
  }

  const ids = new Set<number>();
  for (const ranks of rankMultisetsForPattern(canonical)) {
    const shapes = shapeKeyName ? [shapeKeyName] : shapesForRanks(ranks);
    for (const rankShape of shapes) {
      const classKey = classKeyOfRanks(
        ranks,
        rankShape.split(',').map((part) => Number(part)),
      );
      for (const id of expandClass(classKey)) ids.add(id);
    }
  }

  const out = Uint32Array.from([...ids].sort((a, b) => a - b));
  patternExpansionCache.set(cacheKey, out);
  return out;
}

export const SHAPE_LABELS: Record<number, Record<string, string>> = {
  4: {
    '4': 'four-flush',
    '3,1': 'three-flush',
    '2,2': 'double-suited',
    '2,1,1': 'single-suited',
    '1,1,1,1': 'rainbow',
  },
  5: {
    '5': 'flush',
    '4,1': 'four-flush',
    '3,2': 'three-flush',
    '3,1,1': 'three-flush',
    '2,2,1': 'two-suited',
    '2,1,1,1': 'rainbow',
  },
};

export function classLabel(key: string): string {
  const parsed = parseClassKey(key);
  const ranks = rankKeyOfRanks(parsed.ranks);
  const shape = shapeKey(parsed.shape);
  const label = SHAPE_LABELS[parsed.holeSize]?.[shape];
  return label ? `${ranks} · ${label}` : `${ranks} · ${shape.replaceAll(',', '+')}`;
}

export function shapeLabel(holeSize: number, shape: string): string {
  const key = canonicalShapeKey(shape);
  return SHAPE_LABELS[holeSize]?.[key] ?? key.replaceAll(',', '+');
}

export function classHumanShape(key: string): string {
  const parsed = parseClassKey(key);
  return shapeLabel(parsed.holeSize, shapeKey(parsed.shape));
}

/**
 * Expand a rank pattern with wildcards into canonical rank multisets.
 * Pattern characters are ranks or '*', e.g. "AA**" or "AKQJ".
 */
export function rankMultisetsForPattern(pattern: string): number[][] {
  if (pattern.length < 1 || pattern.length > 5) {
    throw new Error(`Unsupported rank pattern: ${pattern}`);
  }
  const fixed: number[] = [];
  let wildcards = 0;
  for (const char of pattern) {
    if (char === '*') {
      wildcards++;
    } else {
      const rank = RANK_CHARS.indexOf(char.toUpperCase());
      if (rank < 0) throw new Error(`Invalid rank in pattern: ${pattern}`);
      fixed.push(rank);
    }
  }

  const results = new Map<string, number[]>();
  const wildcardRanks = new Array<number>(wildcards).fill(0);
  const visit = (index: number, maxRank: number): void => {
    if (index === wildcards) {
      const ranks = [...fixed, ...wildcardRanks].sort((a, b) => b - a);
      results.set(rankKeyOfRanks(ranks), ranks);
      return;
    }
    for (let rank = maxRank; rank >= 0; rank--) {
      wildcardRanks[index] = rank;
      visit(index + 1, rank);
    }
  };
  visit(0, 12);
  return [...results.values()];
}
