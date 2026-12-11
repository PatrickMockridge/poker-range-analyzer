import { COMBO_CARDS, CLASS_COUNT, type Card } from './cards';
import { evaluate7 } from './evaluator';
import { Rng } from './rng';
import type { RangeWeights } from './range';
import { UsedCards, buildSampler, sampleCombo, type ComboSampler } from './sampling';

export type EquityErrorCode =
  | 'INVALID_PLAYER_COUNT'
  | 'INVALID_BOARD'
  | 'DUPLICATE_CARD'
  | 'INVALID_RANGE_LENGTH'
  | 'INVALID_WEIGHT'
  | 'INVALID_FIXED_HAND'
  | 'TOO_MANY_CARDS'
  | 'RANGE_FULLY_BLOCKED'
  | 'NO_VALID_COMBOS';

export class EquityError extends Error {
  readonly code: EquityErrorCode;
  readonly playerIndex?: number;

  constructor(code: EquityErrorCode, message: string, playerIndex?: number) {
    super(message);
    this.name = 'EquityError';
    this.code = code;
    this.playerIndex = playerIndex;
  }
}

export class CancelledError extends Error {
  constructor() {
    super('Job cancelled');
    this.name = 'CancelledError';
  }
}

export interface PlayerSpec {
  label: string;
  weights: RangeWeights;
  fixedHand?: readonly [Card, Card];
}

export interface EquityConfig {
  players: PlayerSpec[];
  board: readonly Card[];
  /** Monte Carlo target. Ignored for exact enumeration. */
  trials: number;
  seed: number;
  /** Maximum estimated trials for exact heads-up enumeration. */
  exactBudget?: number;
}

export interface PlayerEquity {
  label: string;
  equity: number;
  win: number;
  tie: number;
  ci95: number;
}

export interface EquityResult {
  method: 'exact' | 'monte-carlo';
  trials: number;
  elapsedMs: number;
  seed: number;
  players: PlayerEquity[];
  warnings: string[];
}

export interface RunHooks {
  onProgress?: (done: number, total: number) => void;
  isCancelled?: () => boolean;
}

interface PreparedPlayer {
  label: string;
  fixed: readonly [Card, Card] | null;
  sampler: ComboSampler | null;
}

interface PreparedConfig {
  board: Card[];
  players: PreparedPlayer[];
  trials: number;
  seed: number;
  exactBudget: number;
  /** Board plus every fixed hole card. */
  baseUsed: UsedCards;
}

const DEFAULT_EXACT_BUDGET = 2_000_000;

function overlap(a: readonly [Card, Card], b: readonly [Card, Card]): boolean {
  return a[0] === b[0] || a[0] === b[1] || a[1] === b[0] || a[1] === b[1];
}

function validateAndPrepare(config: EquityConfig): PreparedConfig {
  const { players, board } = config;
  if (!Array.isArray(players) || players.length < 2 || players.length > 10) {
    throw new EquityError('INVALID_PLAYER_COUNT', 'Exactly 2 to 10 players are supported');
  }
  if (board.length !== 0 && board.length !== 3 && board.length !== 4 && board.length !== 5) {
    throw new EquityError('INVALID_BOARD', 'The board must have 0, 3, 4, or 5 cards');
  }
  if (2 * players.length + board.length > 52) {
    throw new EquityError('TOO_MANY_CARDS', 'Not enough cards remain for these players');
  }

  const baseUsed = new UsedCards();
  for (const card of board) {
    if (!Number.isInteger(card) || card < 0 || card > 51) {
      throw new EquityError('INVALID_BOARD', `Invalid board card: ${card}`);
    }
    if (baseUsed.has(card))
      throw new EquityError('DUPLICATE_CARD', 'The board has duplicate cards');
    baseUsed.add(card);
  }

  const prepared: PreparedPlayer[] = [];
  const fixedHands: Array<readonly [Card, Card]> = [];

  for (let i = 0; i < players.length; i++) {
    const player = players[i];
    if (!player.weights || player.weights.length !== CLASS_COUNT) {
      throw new EquityError(
        'INVALID_RANGE_LENGTH',
        'Every range must contain 169 class weights',
        i,
      );
    }
    for (let id = 0; id < CLASS_COUNT; id++) {
      if (player.weights[id] > 100) {
        throw new EquityError('INVALID_WEIGHT', 'Range weights must be between 0 and 100', i);
      }
    }

    if (player.fixedHand) {
      const [a, b] = player.fixedHand;
      if (
        !Number.isInteger(a) ||
        !Number.isInteger(b) ||
        a < 0 ||
        a > 51 ||
        b < 0 ||
        b > 51 ||
        a === b
      ) {
        throw new EquityError('INVALID_FIXED_HAND', 'Fixed hands need two distinct cards', i);
      }
      if (baseUsed.has(a) || baseUsed.has(b)) {
        throw new EquityError(
          'DUPLICATE_CARD',
          'A fixed hand overlaps the board or another hand',
          i,
        );
      }
      for (const other of fixedHands) {
        if (overlap(other, [a, b])) {
          throw new EquityError('DUPLICATE_CARD', 'Two fixed hands share a card', i);
        }
      }
      fixedHands.push([a, b]);
      baseUsed.add(a);
      baseUsed.add(b);
      prepared.push({ label: player.label, fixed: [a, b], sampler: null });
    } else {
      const sampler = buildSampler(player.weights);
      let valid = false;
      for (let k = 0; k < sampler.comboIds.length; k++) {
        if (baseUsed.allows(sampler.comboIds[k])) {
          valid = true;
          break;
        }
      }
      if (!valid) {
        throw new EquityError(
          'RANGE_FULLY_BLOCKED',
          `Seat ${i + 1} (${player.label}) has no combos left after card removal`,
          i,
        );
      }
      prepared.push({ label: player.label, fixed: null, sampler });
    }
  }

  return {
    board: board.slice(),
    players: prepared,
    trials: Math.max(1, Math.floor(config.trials)),
    seed: config.seed >>> 0,
    exactBudget: config.exactBudget ?? DEFAULT_EXACT_BUDGET,
    baseUsed,
  };
}

function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let result = 1;
  for (let i = 0; i < k; i++) result = (result * (n - i)) / (i + 1);
  return Math.round(result);
}

// ---------------------------------------------------------------------------
// Monte Carlo
// ---------------------------------------------------------------------------

export class MonteCarloEngine {
  readonly method = 'monte-carlo' as const;
  readonly target: number;
  readonly labels: string[];

  accepted = 0;
  failedTrials = 0;

  private readonly prepared: PreparedConfig;
  private readonly rng: Rng;
  private readonly used = new UsedCards();
  private readonly playerCount: number;
  private readonly boardLen: number;
  private readonly fullBoard: Int8Array;
  private readonly holes: Int8Array;
  private readonly scores: Float64Array;
  private readonly tied: Uint8Array;
  private readonly sumShare: Float64Array;
  private readonly sumShareSq: Float64Array;
  private readonly winCount: Uint32Array;
  private readonly tieCount: Uint32Array;
  private readonly startedAt = Date.now();

  constructor(config: EquityConfig) {
    this.prepared = validateAndPrepare(config);
    this.target = this.prepared.trials;
    this.playerCount = this.prepared.players.length;
    this.boardLen = this.prepared.board.length;
    this.labels = this.prepared.players.map((p) => p.label);
    this.rng = new Rng(this.prepared.seed);

    this.fullBoard = new Int8Array(5);
    this.fullBoard.set(this.prepared.board, 0);
    this.holes = new Int8Array(this.playerCount * 2);
    this.scores = new Float64Array(this.playerCount);
    this.tied = new Uint8Array(this.playerCount);
    this.sumShare = new Float64Array(this.playerCount);
    this.sumShareSq = new Float64Array(this.playerCount);
    this.winCount = new Uint32Array(this.playerCount);
    this.tieCount = new Uint32Array(this.playerCount);

    for (let i = 0; i < this.playerCount; i++) {
      const fixed = this.prepared.players[i].fixed;
      if (fixed) {
        this.holes[i * 2] = fixed[0];
        this.holes[i * 2 + 1] = fixed[1];
      }
    }
  }

  get done(): boolean {
    return this.accepted >= this.target;
  }

  /** Run up to `maxAttempts` trials (accepted or rejected). */
  step(maxAttempts: number): void {
    const maxFailed = this.target * 20 + 10_000;
    for (let attempt = 0; attempt < maxAttempts && !this.done; attempt++) {
      if (this.runTrial()) this.accepted++;
      else {
        this.failedTrials++;
        if (this.failedTrials > maxFailed) {
          throw new EquityError(
            'NO_VALID_COMBOS',
            'Too many rejected trials; the ranges overlap too heavily to be dealt',
          );
        }
      }
    }
  }

  private runTrial(): boolean {
    const { used, rng, holes, fullBoard, prepared, playerCount, boardLen } = this;
    used.clear();
    for (let i = 0; i < boardLen; i++) used.add(prepared.board[i]);

    for (let i = 0; i < playerCount; i++) {
      const player = prepared.players[i];
      if (player.fixed) {
        used.add(player.fixed[0]);
        used.add(player.fixed[1]);
        continue;
      }
      const combo = sampleCombo(rng, player.sampler!, used);
      if (combo < 0) return false;
      const [a, b] = COMBO_CARDS[combo];
      holes[i * 2] = a;
      holes[i * 2 + 1] = b;
      used.add(a);
      used.add(b);
    }

    for (let i = boardLen; i < 5; i++) {
      let card = rng.nextInt(52);
      while (used.has(card)) card = rng.nextInt(52);
      used.add(card);
      fullBoard[i] = card;
    }

    let best = -1;
    let tiedCount = 0;
    for (let i = 0; i < playerCount; i++) {
      const score = evaluate7(
        fullBoard[0],
        fullBoard[1],
        fullBoard[2],
        fullBoard[3],
        fullBoard[4],
        holes[i * 2],
        holes[i * 2 + 1],
      );
      this.scores[i] = score;
      if (score > best) {
        best = score;
        tiedCount = 1;
        this.tied[0] = i;
      } else if (score === best) {
        this.tied[tiedCount++] = i;
      }
    }

    const share = 1 / tiedCount;
    for (let j = 0; j < tiedCount; j++) {
      const i = this.tied[j];
      this.sumShare[i] += share;
      this.sumShareSq[i] += share * share;
      if (tiedCount === 1) this.winCount[i]++;
      else this.tieCount[i]++;
    }
    return true;
  }

  snapshot(): PlayerEquity[] {
    const n = this.accepted || 1;
    return this.prepared.players.map((player, i) => {
      const equity = this.sumShare[i] / n;
      const variance = Math.max(0, this.sumShareSq[i] / n - equity * equity);
      return {
        label: player.label,
        equity,
        win: this.winCount[i] / n,
        tie: this.tieCount[i] / n,
        ci95: this.accepted > 0 ? 1.96 * Math.sqrt(variance / n) : 0,
      };
    });
  }

  result(): EquityResult {
    const players = this.snapshot();
    const sum = players.reduce((acc, p) => acc + p.equity, 0);
    const warnings: string[] = [];
    if (this.accepted > 0 && Math.abs(sum - 1) > 1e-6) {
      warnings.push(`Equities sum to ${sum.toFixed(9)} instead of 1`);
    }
    return {
      method: 'monte-carlo',
      trials: this.accepted,
      elapsedMs: Date.now() - this.startedAt,
      seed: this.prepared.seed,
      players,
      warnings,
    };
  }
}

// ---------------------------------------------------------------------------
// Exact heads-up enumeration
// ---------------------------------------------------------------------------

interface ExactOption {
  a: Card;
  b: Card;
  weight: number;
}

function buildExactOptions(
  player: PreparedPlayer,
  board: readonly Card[],
  otherFixed: readonly [Card, Card] | null,
): ExactOption[] {
  if (player.fixed) return [{ a: player.fixed[0], b: player.fixed[1], weight: 1 }];
  const used = new UsedCards();
  for (const card of board) used.add(card);
  if (otherFixed) {
    used.add(otherFixed[0]);
    used.add(otherFixed[1]);
  }
  const out: ExactOption[] = [];
  const sampler = player.sampler!;
  for (let i = 0; i < sampler.comboIds.length; i++) {
    const combo = sampler.comboIds[i];
    if (!used.allows(combo)) continue;
    const [a, b] = COMBO_CARDS[combo];
    out.push({ a, b, weight: sampler.weights[i] });
  }
  return out;
}

function exactEstimate(prepared: PreparedConfig): number {
  const [p0, p1] = prepared.players;
  const a = buildExactOptions(p0, prepared.board, p1.fixed);
  const b = buildExactOptions(p1, prepared.board, p0.fixed);
  const runoutSize = 5 - prepared.board.length;
  const remaining = 52 - prepared.board.length - 4;
  return a.length * b.length * choose(remaining, runoutSize);
}

export function isExactEligible(config: EquityConfig): boolean {
  const prepared = validateAndPrepare(config);
  if (prepared.players.length !== 2 || prepared.board.length < 3) return false;
  return exactEstimate(prepared) <= prepared.exactBudget;
}

function runExactPrepared(prepared: PreparedConfig, hooks?: RunHooks): EquityResult {
  const startedAt = Date.now();
  const [p0, p1] = prepared.players;
  const optionsA = buildExactOptions(p0, prepared.board, p1.fixed);
  const optionsB = buildExactOptions(p1, prepared.board, p0.fixed);
  if (optionsA.length === 0 || optionsB.length === 0) {
    throw new EquityError('NO_VALID_COMBOS', 'No card-disjoint combo pair is possible');
  }
  const runoutSize = 5 - prepared.board.length;
  const total =
    optionsA.length * optionsB.length * choose(52 - prepared.board.length - 4, runoutSize);

  const fullBoard = new Int8Array(5);
  fullBoard.set(prepared.board, 0);
  const boardLen = prepared.board.length;
  const usedPair = new UsedCards();
  const unseen = new Int8Array(52);

  let denom = 0;
  let numA = 0;
  let numB = 0;
  let winA = 0;
  let tieA = 0;
  let winB = 0;
  let tieB = 0;
  let evaluated = 0;

  const evaluatePair = (oa: ExactOption, ob: ExactOption, w: number): void => {
    const sa = evaluate7(
      fullBoard[0],
      fullBoard[1],
      fullBoard[2],
      fullBoard[3],
      fullBoard[4],
      oa.a,
      oa.b,
    );
    const sb = evaluate7(
      fullBoard[0],
      fullBoard[1],
      fullBoard[2],
      fullBoard[3],
      fullBoard[4],
      ob.a,
      ob.b,
    );
    denom += w;
    if (sa > sb) {
      numA += w;
      winA += w;
    } else if (sb > sa) {
      numB += w;
      winB += w;
    } else {
      numA += w / 2;
      numB += w / 2;
      tieA += w;
      tieB += w;
    }
    evaluated++;
    if ((evaluated & 0x3fff) === 0) {
      if (hooks?.isCancelled?.()) throw new CancelledError();
      hooks?.onProgress?.(evaluated, total);
    }
  };

  outer: for (const oa of optionsA) {
    for (const ob of optionsB) {
      if (oa.a === ob.a || oa.a === ob.b || oa.b === ob.a || oa.b === ob.b) continue;
      usedPair.clear();
      for (let i = 0; i < boardLen; i++) usedPair.add(prepared.board[i]);
      usedPair.add(oa.a);
      usedPair.add(oa.b);
      usedPair.add(ob.a);
      usedPair.add(ob.b);
      let unseenCount = 0;
      for (let card = 0; card < 52; card++) {
        if (!usedPair.has(card)) unseen[unseenCount++] = card;
      }
      const w = oa.weight * ob.weight;

      if (runoutSize === 0) {
        evaluatePair(oa, ob, w);
      } else if (runoutSize === 1) {
        for (let i = 0; i < unseenCount; i++) {
          fullBoard[boardLen] = unseen[i];
          evaluatePair(oa, ob, w);
        }
      } else {
        for (let i = 0; i < unseenCount; i++) {
          fullBoard[boardLen] = unseen[i];
          for (let j = i + 1; j < unseenCount; j++) {
            fullBoard[boardLen + 1] = unseen[j];
            evaluatePair(oa, ob, w);
          }
        }
      }
      if (hooks?.isCancelled?.()) break outer;
    }
  }

  if (denom === 0) throw new EquityError('NO_VALID_COMBOS', 'No valid combo pair was dealt');

  return {
    method: 'exact',
    trials: evaluated,
    elapsedMs: Date.now() - startedAt,
    seed: prepared.seed,
    players: [
      { label: p0.label, equity: numA / denom, win: winA / denom, tie: tieA / denom, ci95: 0 },
      { label: p1.label, equity: numB / denom, win: winB / denom, tie: tieB / denom, ci95: 0 },
    ],
    warnings: [],
  };
}

export function runExact(config: EquityConfig, hooks?: RunHooks): EquityResult {
  return runExactPrepared(validateAndPrepare(config), hooks);
}

/** Synchronous full run: exact when eligible, otherwise Monte Carlo. */
export function runEquity(config: EquityConfig): EquityResult {
  const prepared = validateAndPrepare(config);
  if (prepared.players.length === 2 && prepared.board.length >= 3) {
    if (exactEstimate(prepared) <= prepared.exactBudget) {
      return runExactPrepared(prepared, undefined);
    }
  }
  const engine = new MonteCarloEngine(config);
  while (!engine.done) engine.step(Math.max(1000, engine.target - engine.accepted));
  return engine.result();
}
