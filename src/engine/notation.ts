import { CLASS_COUNT, RANK_CHARS, classIdFromRanks } from './cards';
import { classLabel, cloneRange, emptyRange, type RangeWeights } from './range';

export interface ParseError {
  token: number;
  offset: number;
  text: string;
  message: string;
}

export interface ParseOptions {
  /** Replace (default) starts empty; merge starts from `base` or the current weights. */
  mode?: 'replace' | 'merge';
  base?: RangeWeights;
}

export interface ParseResult {
  weights: RangeWeights;
  errors: ParseError[];
  warnings: string[];
}

interface ExactHand {
  hi: number;
  lo: number;
  pair: boolean;
  suited: boolean;
}

function parseRank(ch: string): number {
  return RANK_CHARS.indexOf(ch.toUpperCase());
}

function parseExactHand(text: string): ExactHand | null {
  const up = text.toUpperCase();
  if (up.length === 2) {
    const r1 = parseRank(up[0]);
    const r2 = parseRank(up[1]);
    if (r1 < 0 || r2 < 0 || r1 !== r2) return null;
    return { hi: r1, lo: r1, pair: true, suited: false };
  }
  if (up.length === 3) {
    const r1 = parseRank(up[0]);
    const r2 = parseRank(up[1]);
    const s = up[2];
    if (r1 < 0 || r2 < 0 || r1 === r2) return null;
    if (s !== 'S' && s !== 'O') return null;
    return {
      hi: Math.max(r1, r2),
      lo: Math.min(r1, r2),
      pair: false,
      suited: s === 'S',
    };
  }
  return null;
}

const TOKEN_RE = /[^,\s]+/g;

export function parseRange(text: string, options: ParseOptions = {}): ParseResult {
  const weights =
    options.mode === 'merge' && options.base ? cloneRange(options.base) : emptyRange();
  const errors: ParseError[] = [];
  const warnings: string[] = [];

  let tokenIndex = 0;
  let match: RegExpExecArray | null;
  TOKEN_RE.lastIndex = 0;
  while ((match = TOKEN_RE.exec(text)) !== null) {
    const raw = match[0];
    const offset = match.index;
    const index = tokenIndex++;
    const addError = (message: string): void => {
      errors.push({ token: index, offset, text: raw, message });
    };

    // Weight suffix.
    let weight = 100;
    const colon = raw.indexOf(':');
    let body = raw;
    if (colon >= 0) {
      if (raw.indexOf(':', colon + 1) >= 0) {
        addError('Only one weight suffix is allowed');
        continue;
      }
      const weightText = raw.slice(colon + 1);
      body = raw.slice(0, colon);
      if (!/^\d{1,3}$/.test(weightText)) {
        addError(`Invalid weight "${weightText}"`);
        continue;
      }
      weight = Number(weightText);
      if (weight > 100) {
        addError('Weight must be between 0 and 100');
        continue;
      }
    }

    if (body.length === 0) {
      addError('Empty hand');
      continue;
    }

    const hasPlus = body.endsWith('+');
    const hasInterval = body.includes('-');

    if (hasPlus && hasInterval) {
      addError('A token cannot combine "+" and a range "-"');
      continue;
    }

    if (hasInterval) {
      const parts = body.split('-');
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        addError('Invalid interval; expected e.g. A5s-A2s');
        continue;
      }
      const first = parseExactHand(parts[0]);
      const second = parseExactHand(parts[1]);
      if (!first || !second) {
        addError(`Invalid interval endpoint in "${body}"`);
        continue;
      }
      if (first.pair !== second.pair) {
        addError('Interval endpoints must both be pairs or both be non-pairs');
        continue;
      }
      if (first.pair) {
        if (second.hi > first.hi) {
          addError('Interval must run from higher to lower (e.g. 55-22)');
          continue;
        }
        for (let r = first.hi; r >= second.hi; r--) {
          weights[classIdFromRanks(r, r, false)] = weight;
        }
      } else {
        if (first.hi !== second.hi || first.suited !== second.suited) {
          addError('Interval endpoints must share the same high card and suitedness');
          continue;
        }
        if (second.lo > first.lo) {
          addError('Interval must run from higher to lower (e.g. A5s-A2s)');
          continue;
        }
        for (let lo = first.lo; lo >= second.lo; lo--) {
          weights[classIdFromRanks(first.hi, lo, first.suited)] = weight;
        }
      }
      continue;
    }

    if (hasPlus) {
      const exact = parseExactHand(body.slice(0, -1));
      if (!exact) {
        addError(`Invalid hand before "+": "${body}"`);
        continue;
      }
      if (exact.pair) {
        for (let r = exact.hi; r <= 12; r++) weights[classIdFromRanks(r, r, false)] = weight;
      } else {
        for (let lo = exact.lo; lo < exact.hi; lo++) {
          weights[classIdFromRanks(exact.hi, lo, exact.suited)] = weight;
        }
      }
      continue;
    }

    const exact = parseExactHand(body);
    if (!exact) {
      addError(`Invalid hand "${body}" (pairs need two ranks, non-pairs need s or o, e.g. AKs)`);
      continue;
    }
    weights[classIdFromRanks(exact.hi, exact.lo, exact.suited)] = weight;
  }

  if (tokenIndex === 0 && text.trim().length === 0) {
    warnings.push('Empty range');
  }

  return { weights, errors, warnings };
}

export function formatRange(range: RangeWeights): string {
  const parts: string[] = [];
  for (let id = 0; id < CLASS_COUNT; id++) {
    const w = range[id];
    if (w === 0) continue;
    const label = classLabel(id);
    parts.push(w === 100 ? label : `${label}:${w}`);
  }
  return parts.join(',');
}
