import { type Card, rankOf, suitOf } from './cards';
import { runEquity, type PlayerSpec } from './equity';
import { CATEGORY, categoryOf, evaluateBest } from './evaluator';
import { straightHigh } from './evaluatorTables';
import { describeHand } from './handLabels';
import { emptyRange } from './range';

export type DrawTag = 'flush' | 'straight' | 'overcard' | 'improvement';
export type StraightDrawKind = 'none' | 'gutshot' | 'oesd' | 'double-gutshot' | 'complete';

export interface MadeHand {
  score: number;
  category: number;
  label: string;
}

export interface OutCardInfo {
  card: Card;
  tags: DrawTag[];
  label: string;
}

export interface DrawReport {
  madeHand: MadeHand | null;
  flushDraw: boolean;
  flushOuts: number;
  backdoorFlushDraw: boolean;
  straightDraw: StraightDrawKind;
  straightOuts: number;
  backdoorStraightDraw: boolean;
  /** Hero cards that are overcards (rank above every board card, unpaired). */
  overcards: Card[];
  overcardOuts: number;
  outCards: OutCardInfo[];
  totalDistinctOuts: number;
  notes: string[];
}

export function analyzeMadeHand(hero: readonly Card[], board: readonly Card[]): MadeHand | null {
  if (board.length === 0) return null;
  const score = evaluateBest([...hero, ...board]);
  return { score, category: categoryOf(score), label: describeHand(score) };
}

const WINDOW_HIGHS = [12, 11, 10, 9, 8, 7, 6, 5, 4];

function straightWindow(high: number): number {
  // Bitmask of the five ranks that make up a straight whose high card is `high`.
  if (high === 3) return (1 << 12) | 0b1111; // wheel: A,2,3,4,5
  return 0b11111 << (high - 4);
}

function windowIncludesHero(high: number, heroMask: number): boolean {
  return (straightWindow(high) & heroMask) !== 0;
}

function hasBackdoorStraight(mask: number, heroMask: number): boolean {
  for (const high of WINDOW_HIGHS) {
    const window = straightWindow(high);
    if ((window & heroMask) === 0) continue;
    let bits = window & mask;
    let count = 0;
    while (bits !== 0) {
      bits &= bits - 1;
      count++;
    }
    if (count >= 3) return true;
  }
  const wheel = straightWindow(3);
  if ((wheel & heroMask) !== 0) {
    let bits = wheel & mask;
    let count = 0;
    while (bits !== 0) {
      bits &= bits - 1;
      count++;
    }
    if (count >= 3) return true;
  }
  return false;
}

export interface DrawShape {
  flushDraw: boolean;
  flushOuts: number;
  flushSuit: number;
  backdoorFlushDraw: boolean;
  straightDraw: StraightDrawKind;
  straightOuts: number;
  completingRanks: number[];
  backdoorStraightDraw: boolean;
  overcards: Card[];
  overcardOuts: number;
}

/** Lightweight draw classification without enumerating out cards. */
export function classifyDrawShape(hero: readonly Card[], board: readonly Card[]): DrawShape {
  const shape: DrawShape = {
    flushDraw: false,
    flushOuts: 0,
    flushSuit: -1,
    backdoorFlushDraw: false,
    straightDraw: 'none',
    straightOuts: 0,
    completingRanks: [],
    backdoorStraightDraw: false,
    overcards: [],
    overcardOuts: 0,
  };
  if (board.length === 0 || board.length >= 5) return shape;

  const heroMask = (1 << rankOf(hero[0])) | (1 << rankOf(hero[1]));
  const heroSuits = [suitOf(hero[0]), suitOf(hero[1])];

  let rankMask = 0;
  const rankCounts = new Array<number>(13).fill(0);
  const suitCounts = [0, 0, 0, 0];
  for (const card of [...hero, ...board]) {
    rankMask |= 1 << rankOf(card);
    rankCounts[rankOf(card)]++;
    suitCounts[suitOf(card)]++;
  }

  for (let s = 0; s < 4; s++) {
    if (suitCounts[s] === 4 && (heroSuits[0] === s || heroSuits[1] === s)) {
      shape.flushDraw = true;
      shape.flushSuit = s;
    } else if (
      board.length === 3 &&
      suitCounts[s] === 3 &&
      (heroSuits[0] === s || heroSuits[1] === s)
    ) {
      shape.backdoorFlushDraw = true;
    }
  }
  shape.flushOuts = shape.flushDraw ? 13 - suitCounts[shape.flushSuit] : 0;

  if (straightHigh(rankMask) >= 0) {
    shape.straightDraw = 'complete';
  } else {
    for (let r = 0; r < 13; r++) {
      if ((rankMask & (1 << r)) !== 0) continue;
      const high = straightHigh(rankMask | (1 << r));
      if (high < 0 || !windowIncludesHero(high, heroMask)) continue;
      shape.completingRanks.push(r);
    }
    if (shape.completingRanks.length === 1) shape.straightDraw = 'gutshot';
    else if (shape.completingRanks.length >= 2) {
      const diff = Math.abs(
        shape.completingRanks[0] - shape.completingRanks[shape.completingRanks.length - 1],
      );
      shape.straightDraw = diff === 5 ? 'oesd' : 'double-gutshot';
    }
    for (const r of shape.completingRanks) shape.straightOuts += Math.max(0, 4 - rankCounts[r]);
    if (board.length === 3 && shape.straightDraw === 'none') {
      shape.backdoorStraightDraw = hasBackdoorStraight(rankMask, heroMask);
    }
  }

  const maxBoardRank = Math.max(...board.map(rankOf));
  const boardRanks = new Set(board.map(rankOf));
  shape.overcards =
    rankOf(hero[0]) !== rankOf(hero[1])
      ? hero.filter((card) => rankOf(card) > maxBoardRank && !boardRanks.has(rankOf(card)))
      : [];
  shape.overcardOuts = shape.overcards.length * 3;

  return shape;
}

function emptyReport(madeHand: MadeHand | null, note: string): DrawReport {
  return {
    madeHand,
    flushDraw: false,
    flushOuts: 0,
    backdoorFlushDraw: false,
    straightDraw: 'none',
    straightOuts: 0,
    backdoorStraightDraw: false,
    overcards: [],
    overcardOuts: 0,
    outCards: [],
    totalDistinctOuts: 0,
    notes: [note],
  };
}

export function detectDraws(hero: readonly Card[], board: readonly Card[]): DrawReport {
  const madeHand = analyzeMadeHand(hero, board);
  if (board.length === 0) return emptyReport(null, 'Add a board to analyze draws');
  if (board.length >= 5) {
    return emptyReport(madeHand, 'No future cards remain on the river');
  }

  const notes: string[] = ['Outs are one-card improvements; villain ranges are not considered'];
  const shape = classifyDrawShape(hero, board);

  const currentCategory = madeHand?.category ?? -1;
  const known = new Set<Card>([...hero, ...board]);
  const completingSet = new Set(shape.completingRanks);
  const overcardRanks = new Set(shape.overcards.map(rankOf));
  const tagMap = new Map<Card, { tags: DrawTag[]; label: string }>();

  for (let card = 0; card < 52; card++) {
    if (known.has(card)) continue;
    const tags: DrawTag[] = [];
    const nextScore = evaluateBest([...hero, ...board, card]);
    const nextCategory = categoryOf(nextScore);
    const pairsHero = rankOf(card) === rankOf(hero[0]) || rankOf(card) === rankOf(hero[1]);
    const completesDraw =
      nextCategory === CATEGORY.STRAIGHT ||
      nextCategory === CATEGORY.FLUSH ||
      nextCategory === CATEGORY.STRAIGHT_FLUSH;
    if (currentCategory >= 0 && nextCategory > currentCategory && (pairsHero || completesDraw)) {
      tags.push('improvement');
    }
    if (shape.flushDraw && suitOf(card) === shape.flushSuit) tags.push('flush');
    if (completingSet.has(rankOf(card))) tags.push('straight');
    if (overcardRanks.has(rankOf(card))) tags.push('overcard');
    if (tags.length > 0) tagMap.set(card, { tags, label: describeHand(nextScore) });
  }

  const outCards: OutCardInfo[] = [...tagMap.entries()].map(([card, value]) => ({
    card,
    tags: value.tags,
    label: value.label,
  }));

  if (shape.backdoorFlushDraw)
    notes.push('Backdoor flush draw: needs runner-runner, not counted as outs');
  if (shape.backdoorStraightDraw) {
    notes.push('Backdoor straight draw: needs runner-runner, not counted as outs');
  }
  if (shape.overcards.length > 0) {
    notes.push('Overcards are weak outs; they may not beat made pairs');
  }

  return {
    madeHand,
    flushDraw: shape.flushDraw,
    flushOuts: shape.flushOuts,
    backdoorFlushDraw: shape.backdoorFlushDraw,
    straightDraw: shape.straightDraw,
    straightOuts: shape.straightOuts,
    backdoorStraightDraw: shape.backdoorStraightDraw,
    overcards: shape.overcards,
    overcardOuts: shape.overcardOuts,
    outCards,
    totalDistinctOuts: outCards.length,
    notes,
  };
}

export interface FieldOut {
  card: Card;
  equity: number;
  delta: number;
  tags: DrawTag[];
  label: string;
}

export interface OutsVsFieldReport {
  baseline: number;
  outs: FieldOut[];
  trialsPerCandidate: number;
  method: 'sampled';
  notes: string[];
}

export interface OutsVsFieldOptions {
  seed: number;
  /** Minimum hero-equity gain (percentage points as a fraction) to count as an out. */
  threshold?: number;
  maxEvaluations?: number;
}

/**
 * Estimate which next cards improve hero's equity against the full villain
 * field. Sampled (not exact); budgeted to a fixed number of evaluations.
 */
export function analyzeOutsVsField(
  hero: readonly [Card, Card],
  board: readonly Card[],
  villains: readonly PlayerSpec[],
  options: OutsVsFieldOptions,
): OutsVsFieldReport {
  const notes = ['Sampled against the villain field; results are estimates'];
  const players: PlayerSpec[] = [
    { label: 'Hero', weights: emptyRange(), fixedHand: hero },
    ...villains,
  ];
  const trials = Math.max(60, 400);
  const threshold = options.threshold ?? 0.02;

  const baselineResult = runEquity({ players, board, trials, seed: options.seed, exactBudget: 0 });
  const baseline = baselineResult.players[0].equity;

  const known = new Set<Card>([...hero, ...board]);
  const candidates: Card[] = [];
  for (let card = 0; card < 52; card++) if (!known.has(card)) candidates.push(card);
  if (board.length >= 5 || candidates.length === 0) {
    return { baseline, outs: [], trialsPerCandidate: 0, method: 'sampled', notes };
  }

  const drawReport = detectDraws(hero, board);
  const tagLookup = new Map<Card, DrawTag[]>();
  for (const out of drawReport.outCards) tagLookup.set(out.card, out.tags);

  const maxEvaluations = options.maxEvaluations ?? 2_000_000;
  const trialsPerCandidate = Math.max(
    100,
    Math.min(800, Math.floor(maxEvaluations / Math.max(1, candidates.length * players.length))),
  );

  const outs: FieldOut[] = [];
  for (const card of candidates) {
    const adjustedBoard = [...board, card];
    const seed = (options.seed ^ Math.imul(card + 1, 0x9e3779b1)) >>> 0;
    const result = runEquity({
      players,
      board: adjustedBoard,
      trials: trialsPerCandidate,
      seed,
      exactBudget: 0,
    });
    const equity = result.players[0].equity;
    const delta = equity - baseline;
    if (delta >= threshold) {
      outs.push({
        card,
        equity,
        delta,
        tags: tagLookup.get(card) ?? [],
        label: describeHand(evaluateBest([...hero, ...board, card])),
      });
    }
  }
  outs.sort((a, b) => b.delta - a.delta);

  return {
    baseline,
    outs,
    trialsPerCandidate,
    method: 'sampled',
    notes,
  };
}
