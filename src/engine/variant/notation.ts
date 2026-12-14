import { RANK_CHARS, formatCard, parseCard, type Card } from '../cards';
import { comboCardsOf, comboRank } from './combinadics';
import { canonicalRankPattern, canonicalShapeKey, expandPattern, parseClassKey } from './classes';
import { expandVariantRange } from './sparseRange';
import {
  MAX_ACTIVE_COMBOS,
  type VariantId,
  type VariantRange,
  type VariantRangeEntry,
} from './types';

export interface VariantParseError {
  token: string;
  message: string;
}

export interface VariantParseOptions {
  mode?: 'replace' | 'merge';
  base?: VariantRange;
  maxCombos?: number;
  /**
   * Skip per-token expansion checks. Only for bundled, already-audited charts; user input must
   * keep the full validation path.
   */
  trusted?: boolean;
}

export interface VariantParseResult {
  range: VariantRange;
  errors: VariantParseError[];
  warnings: string[];
}

const OMAHA_SUIT_TAGS: Record<string, number[]> = {
  '4': [4],
  '31': [3, 1],
  '22': [2, 2],
  ds: [2, 2],
  '211': [2, 1, 1],
  '1111': [1, 1, 1, 1],
  rainbow: [1, 1, 1, 1],
  rb: [1, 1, 1, 1],
};

const DRAW_SUIT_TAGS: Record<string, number[]> = {
  '5': [5],
  flush: [5],
  '41': [4, 1],
  '4flush': [4, 1],
  '32': [3, 2],
  '311': [3, 1, 1],
  '221': [2, 2, 1],
  '2111': [2, 1, 1, 1],
  rainbow: [2, 1, 1, 1],
  rb: [2, 1, 1, 1],
};

function suitTagFor(variant: VariantId, tag: string): number[] | null {
  const normalized = tag.toLowerCase();
  if (variant === 'omaha-hilo') return OMAHA_SUIT_TAGS[normalized] ?? null;
  if (variant === 'five-card-draw') return DRAW_SUIT_TAGS[normalized] ?? null;
  return null;
}

/** Stable key for a pattern entry: canonical ranks and optional canonical shape. */
export function patternEntryKey(pattern: string, shape?: string): string {
  return `${canonicalRankPattern(pattern)}|${shape === undefined ? '*' : canonicalShapeKey(shape)}`;
}

/** Numeric notation tag for a shape, accepted by both variant grammars. */
export function suitTagOfShape(shape: string): string {
  return canonicalShapeKey(shape).split(',').join('');
}

function parseExactCards(text: string, holeSize: number): Card[] | null {
  if (/[*\/:]/.test(text)) return null;
  const cards: Card[] = [];
  let index = 0;
  while (index < text.length) {
    const three = text.slice(index, index + 3);
    if (/^10[cdhs]$/i.test(three)) {
      cards.push(parseCard(three));
      index += 3;
      continue;
    }
    const two = text.slice(index, index + 2);
    if (!/^[2-9TJQKA][cdhs]$/i.test(two)) return null;
    cards.push(parseCard(two));
    index += 2;
  }
  if (cards.length !== holeSize) return null;
  if (new Set(cards).size !== cards.length) return null;
  return cards;
}

function rankValue(char: string): number {
  const rank = RANK_CHARS.indexOf(char.toUpperCase());
  if (rank < 0) throw new Error(`Unknown rank '${char}'`);
  return rank;
}

/** Rank patterns a token denotes, including pair intervals like 99-22**. */
function rankPatternsOf(token: string, holeSize: number): string[] {
  const interval = /^([2-9TJQKA])\1-([2-9TJQKA])\2(\*+)$/i.exec(token);
  if (interval) {
    const wildcards = interval[3].length;
    if (wildcards !== holeSize - 2) {
      throw new Error(
        `Pair interval needs ${holeSize - 2} wildcard(s), e.g. 99-22${'*'.repeat(holeSize - 2)}`,
      );
    }
    const a = rankValue(interval[1]);
    const b = rankValue(interval[2]);
    const low = Math.min(a, b);
    const high = Math.max(a, b);
    const patterns: string[] = [];
    for (let rank = low; rank <= high; rank++) {
      const char = RANK_CHARS[rank];
      patterns.push(`${char}${char}${'*'.repeat(wildcards)}`);
    }
    return patterns;
  }

  if (token.length !== holeSize) {
    throw new Error(`Expected ${holeSize} rank slots, got ${token.length}`);
  }
  for (const char of token) {
    if (char !== '*' && RANK_CHARS.indexOf(char.toUpperCase()) < 0) {
      throw new Error(`Unknown rank '${char}'`);
    }
  }
  return [token.toUpperCase()];
}

/**
 * Parse variant range notation. Grammar:
 *
 *   token       := pattern [ "/" suitTag ] [ ":" weight ]
 *   pattern     := rank chars and '*' (exactly holeSize slots) | pair interval
 *   pair        := "99-22" followed by holeSize-2 wildcards
 *   suitTag     := Omaha: 4 | 31 | 22/ds | 211 | 1111/rainbow
 *                  draw:  5/flush | 41/4flush | 32 | 311 | 221 | 2111/rainbow
 *
 * A token may also be a comma-free exact hand of holeSize cards (e.g. AsKsQsJs).
 */
export function parseVariantRange(
  text: string,
  variant: VariantId,
  holeSize: number,
  options: VariantParseOptions = {},
): VariantParseResult {
  const errors: VariantParseError[] = [];
  const warnings: string[] = [];
  const maxCombos = options.maxCombos ?? MAX_ACTIVE_COMBOS;
  const baseEntries = options.mode === 'merge' && options.base ? options.base.entries.slice() : [];
  const entries: VariantRangeEntry[] = baseEntries;
  const patternIndex = new Map<string, number>();
  entries.forEach((entry, index) => {
    if (entry.kind === 'pattern') {
      patternIndex.set(patternEntryKey(entry.pattern, entry.shape), index);
    }
  });
  let comboBudget = 0;
  if (baseEntries.length > 0) {
    try {
      comboBudget = expandVariantRange({ variant, entries: baseEntries }, holeSize).comboIds.length;
    } catch {
      comboBudget = maxCombos;
    }
  }

  const tokens = text.split(/[,\s]+/).filter(Boolean);
  for (const rawToken of tokens) {
    let token = rawToken.trim();
    if (!token) continue;

    let weight = 100;
    const colon = token.lastIndexOf(':');
    if (colon >= 0) {
      const weightText = token.slice(colon + 1);
      if (!/^\d+$/.test(weightText)) {
        errors.push({ token: rawToken, message: `Invalid weight '${weightText}'` });
        continue;
      }
      weight = Number(weightText);
      if (weight < 0 || weight > 100) {
        errors.push({ token: rawToken, message: 'Weight must be between 0 and 100' });
        continue;
      }
      token = token.slice(0, colon);
    }

    const exact = parseExactCards(token, holeSize);
    if (exact) {
      entries.push({ kind: 'combo', comboId: comboRank(exact), weight });
      continue;
    }

    let suitTag: number[] | null = null;
    let patternText = token;
    const slash = token.lastIndexOf('/');
    if (slash >= 0) {
      patternText = token.slice(0, slash);
      const tag = token.slice(slash + 1);
      if (!tag) {
        errors.push({ token: rawToken, message: 'Empty suit tag' });
        continue;
      }
      suitTag = suitTagFor(variant, tag);
      if (!suitTag) {
        errors.push({ token: rawToken, message: `Unknown suit tag '${tag}'` });
        continue;
      }
      if (suitTag.reduce((sum, value) => sum + value, 0) !== holeSize) {
        errors.push({
          token: rawToken,
          message: `Suit tag '${tag}' does not fit ${holeSize} cards`,
        });
        continue;
      }
    }

    let patterns: string[];
    try {
      patterns = rankPatternsOf(patternText, holeSize);
    } catch (error) {
      errors.push({ token: rawToken, message: (error as Error).message });
      continue;
    }

    const shape = suitTag ? canonicalShapeKey(suitTag) : undefined;
    const prepared: Array<{ pattern: string; shape?: string; size: number }> = [];
    const seen = new Set<string>();
    let tokenCombos = 0;
    let aborted = false;
    for (const rawPattern of patterns) {
      let pattern: string;
      try {
        pattern = canonicalRankPattern(rawPattern);
      } catch (error) {
        errors.push({ token: rawToken, message: (error as Error).message });
        aborted = true;
        break;
      }
      const key = patternEntryKey(pattern, shape);
      if (seen.has(key)) continue;
      seen.add(key);
      const size = options.trusted ? 0 : expandPattern(pattern, shape).length;
      if (!options.trusted && size === 0) {
        errors.push({
          token: rawToken,
          message: `Pattern '${pattern}' matches no hands${shape ? ' with that suit shape' : ''}`,
        });
        aborted = true;
        break;
      }
      if (!options.trusted && comboBudget + tokenCombos + size > maxCombos) {
        errors.push({
          token: rawToken,
          message: `Token expands past the ${maxCombos}-combo limit; narrow it. The cap is below a full Omaha (270,725) or draw (2,598,960) range.`,
        });
        aborted = true;
        break;
      }
      prepared.push({ pattern, shape, size });
      tokenCombos += size;
    }
    if (aborted) continue;

    for (const item of prepared) {
      const key = patternEntryKey(item.pattern, item.shape);
      const index = patternIndex.get(key);
      const entry: VariantRangeEntry = item.shape
        ? { kind: 'pattern', pattern: item.pattern, shape: item.shape, weight }
        : { kind: 'pattern', pattern: item.pattern, weight };
      if (index === undefined) {
        patternIndex.set(key, entries.length);
        entries.push(entry);
      } else {
        entries[index] = entry;
      }
    }
    comboBudget += tokenCombos;
  }

  return { range: { variant, entries }, errors, warnings };
}

function shapeTagOf(shape: readonly number[]): string {
  return shape.join('');
}

/** Format a variant range as pattern/class tokens and exact-card pins. */
export function formatVariantRange(range: VariantRange): string {
  const holeSize = holeSizeForVariant(range.variant);
  return range.entries
    .map((entry) => {
      if (entry.kind === 'combo') {
        const cards = comboCardsOf(entry.comboId, holeSize);
        return `${cards.map(formatCard).join('')}:${Math.round(entry.weight)}`;
      }
      if (entry.kind === 'pattern') {
        const pattern = canonicalRankPattern(entry.pattern);
        const shape = entry.shape ? `/${suitTagOfShape(entry.shape)}` : '';
        return `${pattern}${shape}:${Math.round(entry.weight)}`;
      }
      const parsed = parseClassKey(entry.classKey);
      const ranks = parsed.ranks
        .slice()
        .sort((a, b) => b - a)
        .map((rank) => RANK_CHARS[rank])
        .join('');
      return `${ranks}/${shapeTagOf(parsed.shape)}:${Math.round(entry.weight)}`;
    })
    .join(', ');
}

function holeSizeForVariant(variant: VariantId): number {
  if (variant === 'omaha-hilo') return 4;
  if (variant === 'five-card-draw') return 5;
  return 2;
}
