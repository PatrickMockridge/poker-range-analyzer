import type { Card } from '../cards';
import { categoryOf } from '../evaluator';
import { evaluate5 } from '../evaluator';
import { CATEGORY } from '../evaluator';
import { evaluateOmahaHigh, evaluateOmahaLow, LOW_NONE } from '../evaluatorOmaha';
import { buildPotLayers } from '../hand/pots';
import type { PotLayer } from '../hand/types';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { comboCardsOf } from '../variant/combinadics';
import { buildSparseSampler, sampleSparse } from '../variant/sparseRange';
import type { SparseBelief, SparseSampler, VariantId } from '../variant/types';
import { BUCKET, type Bucket } from '../belief/buckets';
import { DEFAULT_PROFILES, defaultProfile, type PolicyProfile } from '../belief/policy';
import { projectLayers, type ProjectionAddition } from './potProjection';

export class VariantEvError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'INVALID_PLAYERS'
      | 'INVALID_BOARD'
      | 'INVALID_BELIEF'
      | 'INVALID_CANDIDATE'
      | 'INVALID_LAYER'
      | 'NO_VALID_COMBOS',
  ) {
    super(message);
    this.name = 'VariantEvError';
  }
}

export type VariantCandidateKind = 'fold' | 'check' | 'call' | 'bet' | 'raise';

export interface VariantEvPlayerSpec {
  id: number;
  label: string;
  profileId: string;
  belief?: SparseBelief;
  fixedHand?: readonly Card[];
  stack: number;
  totalCommitted: number;
  committedStreet: number;
  allIn: boolean;
  folded: boolean;
}

export interface VariantHeroCandidate {
  id: string;
  label: string;
  kind: VariantCandidateKind;
  /** Chips added by hero for fold/check/call/bet; ignored for raise. */
  amount: number;
  /** Total street commitment after a raise. */
  raiseTo?: number;
}

export interface VariantEvConfig {
  variant: VariantId;
  heroId: number;
  players: VariantEvPlayerSpec[];
  board: readonly Card[];
  deadCards?: readonly Card[];
  currentBet: number;
  candidates: VariantHeroCandidate[];
  trials: number;
  seed: number;
  profiles?: ReadonlyMap<string, PolicyProfile>;
}

export interface VariantCandidateResult {
  id: string;
  label: string;
  kind: VariantCandidateKind;
  ev: number;
  ci95: number;
  foldEquity: number;
  foldEv: number;
  calledEv: number;
  callProbability: number;
  requiredEquity?: number;
  heroHighShare: number;
  heroLowShare: number;
}

export interface VariantEvReport {
  variant: VariantId;
  heroId: number;
  candidates: VariantCandidateResult[];
  trials: number;
  seed: number;
  hiLo: boolean;
  notes: string[];
}

interface Prepared {
  variant: VariantId;
  holeSize: 4 | 5;
  heroIndex: number;
  players: Array<VariantEvPlayerSpec & { index: number }>;
  live: number[];
  board: readonly Card[];
  deadCards: readonly Card[];
  currentBet: number;
  candidates: VariantHeroCandidate[];
  trials: number;
  seed: number;
  hiLo: boolean;
  profiles: ReadonlyMap<string, PolicyProfile>;
  baseContributions: number[];
  baseFolded: boolean[];
  currentLayers: PotLayer[];
  currentReturns: number[];
  potBefore: number;
  heroCall: number;
  heroCommittedStreet: number;
  heroStack: number;
}

function validate(config: VariantEvConfig): Prepared {
  if (config.players.length < 2 || config.players.length > 10) {
    throw new VariantEvError('Exactly 2 to 10 players are supported', 'INVALID_PLAYERS');
  }
  const holeSize = config.variant === 'omaha-hilo' ? 4 : 5;
  if (config.variant === 'omaha-hilo') {
    if (![0, 3, 4, 5].includes(config.board.length)) {
      throw new VariantEvError('Omaha board must have 0, 3, 4, or 5 cards', 'INVALID_BOARD');
    }
  } else if (config.board.length !== 0) {
    throw new VariantEvError('5-card draw has no community board', 'INVALID_BOARD');
  }
  if (config.trials <= 0) throw new VariantEvError('Trials must be positive', 'INVALID_PLAYERS');
  if (!Number.isInteger(config.currentBet) || config.currentBet < 0) {
    throw new VariantEvError('Current bet must be a non-negative integer', 'INVALID_PLAYERS');
  }

  const used = new Set<Card>();
  const addCard = (card: Card, where: string): void => {
    if (!Number.isInteger(card) || card < 0 || card > 51) {
      throw new VariantEvError(`Invalid card in ${where}`, 'INVALID_BELIEF');
    }
    if (used.has(card)) throw new VariantEvError(`Duplicate card in ${where}`, 'INVALID_BELIEF');
    used.add(card);
  };
  for (const card of config.board) addCard(card, 'the board');
  for (const card of config.deadCards ?? []) addCard(card, 'the dead cards');

  const ids = new Map<number, number>();
  const live: number[] = [];
  config.players.forEach((player, index) => {
    if (ids.has(player.id))
      throw new VariantEvError(`Duplicate player id ${player.id}`, 'INVALID_PLAYERS');
    ids.set(player.id, index);
    if (player.folded) return;
    live.push(index);
    const hasBelief = !!player.belief;
    const hasFixed = !!player.fixedHand;
    if (hasBelief === hasFixed) {
      throw new VariantEvError(
        `Player ${player.id} needs exactly one of a belief or a fixed hand`,
        'INVALID_BELIEF',
      );
    }
    if (player.belief && player.belief.holeSize !== holeSize) {
      throw new VariantEvError(
        `Player ${player.id} belief has ${player.belief.holeSize} cards; expected ${holeSize}`,
        'INVALID_BELIEF',
      );
    }
    if (player.fixedHand) {
      if (player.fixedHand.length !== holeSize) {
        throw new VariantEvError(
          `Player ${player.id} fixed hand needs ${holeSize} cards`,
          'INVALID_BELIEF',
        );
      }
      for (const card of player.fixedHand) addCard(card, `player ${player.id}'s hand`);
    }
    if (!Number.isInteger(player.stack) || player.stack < 0) {
      throw new VariantEvError(
        `Player ${player.id} stack must be a non-negative integer`,
        'INVALID_PLAYERS',
      );
    }
    if (!Number.isInteger(player.totalCommitted) || player.totalCommitted < 0) {
      throw new VariantEvError(
        `Player ${player.id} committed chips must be non-negative`,
        'INVALID_PLAYERS',
      );
    }
  });
  const heroIndex = ids.get(config.heroId);
  if (heroIndex === undefined)
    throw new VariantEvError('Hero is not in the player list', 'INVALID_PLAYERS');
  const hero = config.players[heroIndex];
  if (hero.folded) throw new VariantEvError('Hero cannot be folded', 'INVALID_PLAYERS');
  if (live.length < 2)
    throw new VariantEvError('At least two live players are required', 'INVALID_PLAYERS');
  if (config.candidates.length === 0) {
    throw new VariantEvError('At least one candidate is required', 'INVALID_CANDIDATE');
  }

  const baseContributions = config.players.map((player) => player.totalCommitted);
  const baseFolded = config.players.map((player) => player.folded);
  const current = buildPotLayers(baseContributions, baseFolded);
  const grossPot = baseContributions.reduce((sum, chips) => sum + chips, 0);
  if (grossPot <= 0) throw new VariantEvError('The pot must be positive', 'INVALID_LAYER');
  const heroCall = Math.max(0, Math.min(config.currentBet - hero.committedStreet, hero.stack));

  return {
    variant: config.variant,
    holeSize,
    heroIndex,
    players: config.players.map((player, index) => ({ ...player, index })),
    live,
    board: config.board.slice(),
    deadCards: (config.deadCards ?? []).slice(),
    currentBet: config.currentBet,
    candidates: config.candidates.slice(),
    trials: config.trials,
    seed: config.seed,
    hiLo: config.variant === 'omaha-hilo',
    profiles: config.profiles ?? DEFAULT_PROFILES,
    baseContributions,
    baseFolded,
    currentLayers: current.layers,
    currentReturns: current.returns,
    potBefore: grossPot,
    heroCall,
    heroCommittedStreet: hero.committedStreet,
    heroStack: hero.stack,
  };
}

function bestHighWinners(
  eligible: readonly number[],
  scores: ReadonlyArray<{ high: number; low: number }>,
): number[] {
  let best = 0;
  const winners: number[] = [];
  for (const index of eligible) {
    const score = scores[index].high;
    if (score > best) {
      best = score;
      winners.length = 0;
      winners.push(index);
    } else if (score === best && score > 0) {
      winners.push(index);
    }
  }
  return best > 0 ? winners : [];
}

function bestLowWinners(
  eligible: readonly number[],
  scores: ReadonlyArray<{ high: number; low: number }>,
): number[] {
  let best = LOW_NONE;
  const winners: number[] = [];
  for (const index of eligible) {
    const score = scores[index].low;
    if (score > best) {
      best = score;
      winners.length = 0;
      winners.push(index);
    } else if (score === best && score > LOW_NONE) {
      winners.push(index);
    }
  }
  return best > LOW_NONE ? winners : [];
}

function heroLayerShare(
  layers: readonly PotLayer[],
  scores: ReadonlyArray<{ high: number; low: number }>,
  heroIndex: number,
  hiLo: boolean,
): { total: number; high: number; low: number } {
  let total = 0;
  let high = 0;
  let low = 0;
  for (const layer of layers) {
    const highWinners = bestHighWinners(layer.eligibleSeatIds, scores);
    const lowWinners = hiLo ? bestLowWinners(layer.eligibleSeatIds, scores) : [];
    if (highWinners.length === 0) continue;
    if (lowWinners.length === 0) {
      if (highWinners.includes(heroIndex)) {
        const share = layer.amount / highWinners.length;
        high += share;
        total += share;
      }
    } else {
      if (highWinners.includes(heroIndex)) {
        const share = layer.amount / 2 / highWinners.length;
        high += share;
        total += share;
      }
      if (lowWinners.includes(heroIndex)) {
        const share = layer.amount / 2 / lowWinners.length;
        low += share;
        total += share;
      }
    }
  }
  return { total, high, low };
}

/**
 * Postdraw response bucket used by the EV model. For five-card draw a pair is
 * Medium regardless of rank; the Composition tab uses a finer made-hand
 * classification (see `drawFeatureOf`).
 */
export function responseBucket(variant: VariantId, score: { high: number; low: number }): Bucket {
  if (variant === 'five-card-draw') {
    const category = categoryOf(score.high);
    if (category >= CATEGORY.TWO_PAIR) return BUCKET.VALUE;
    if (category === CATEGORY.PAIR) return BUCKET.MEDIUM;
    return BUCKET.AIR;
  }
  const category = categoryOf(score.high);
  if (category >= CATEGORY.TWO_PAIR) return BUCKET.VALUE;
  if (score.low > LOW_NONE) return BUCKET.MEDIUM;
  if (category === CATEGORY.PAIR) return BUCKET.MEDIUM;
  return BUCKET.AIR;
}

export class VariantEvEngine {
  private readonly prepared: Prepared;
  private readonly rng: Rng;
  private readonly samplers = new Map<number, SparseSampler>();
  private readonly used = new UsedCards();
  private readonly fullBoard: Int8Array;
  private readonly holes: Int8Array[];
  private readonly scores: Array<{ high: number; low: number }>;
  private accepted = 0;
  private failed = 0;
  private readonly sumPayoff: Float64Array;
  private readonly sumPayoffSq: Float64Array;
  private readonly sumHigh: Float64Array;
  private readonly sumLow: Float64Array;
  private readonly foldCount: Uint32Array;
  private readonly callCount: Uint32Array;
  private readonly sumFoldPayoff: Float64Array;
  private readonly sumCalledPayoff: Float64Array;

  constructor(config: VariantEvConfig) {
    this.prepared = validate(config);
    this.rng = new Rng(config.seed);
    this.fullBoard = new Int8Array(5);
    this.fullBoard.set(this.prepared.board, 0);
    this.holes = this.prepared.players.map(() => new Int8Array(this.prepared.holeSize));
    this.scores = this.prepared.players.map(() => ({ high: 0, low: 0 }));
    const m = this.prepared.candidates.length;
    this.sumPayoff = new Float64Array(m);
    this.sumPayoffSq = new Float64Array(m);
    this.sumHigh = new Float64Array(m);
    this.sumLow = new Float64Array(m);
    this.foldCount = new Uint32Array(m);
    this.callCount = new Uint32Array(m);
    this.sumFoldPayoff = new Float64Array(m);
    this.sumCalledPayoff = new Float64Array(m);

    for (const index of this.prepared.live) {
      const player = this.prepared.players[index];
      if (player.fixedHand) {
        for (let i = 0; i < player.fixedHand.length; i++) {
          this.holes[index][i] = player.fixedHand[i];
        }
      } else if (player.belief) {
        this.samplers.set(index, buildSparseSampler(player.belief));
      }
    }
  }

  get done(): boolean {
    return this.accepted >= this.prepared.trials;
  }

  get attempts(): number {
    return this.accepted;
  }

  step(maxAttempts = 500): void {
    const maxFailed = this.prepared.trials * 20 + 10_000;
    for (let attempt = 0; attempt < maxAttempts && !this.done; attempt++) {
      if (this.runTrial()) this.accepted++;
      else {
        this.failed++;
        if (this.failed > maxFailed) {
          throw new VariantEvError(
            'Too many rejected trials; the ranges overlap too heavily',
            'NO_VALID_COMBOS',
          );
        }
      }
    }
  }

  private runTrial(): boolean {
    const { prepared, used, rng } = this;
    used.clear();
    for (const card of prepared.deadCards) used.add(card);
    for (const card of prepared.board) used.add(card);
    for (const index of prepared.live) {
      const fixed = prepared.players[index].fixedHand;
      if (fixed) for (const card of fixed) used.add(card);
    }
    for (const index of prepared.live) {
      const player = prepared.players[index];
      if (player.fixedHand) continue;
      const sampler = this.samplers.get(index);
      if (!sampler) return false;
      const combo = sampleSparse(rng, sampler, used);
      if (combo < 0) return false;
      const cards = comboCardsOf(combo, prepared.holeSize);
      for (let i = 0; i < prepared.holeSize; i++) {
        this.holes[index][i] = cards[i];
        used.add(cards[i]);
      }
    }

    if (prepared.variant === 'omaha-hilo') {
      for (let i = prepared.board.length; i < 5; i++) {
        let card = rng.nextInt(52);
        while (used.has(card)) card = rng.nextInt(52);
        used.add(card);
        this.fullBoard[i] = card;
      }
      const board = Array.from(this.fullBoard.subarray(0, 5));
      for (const index of prepared.live) {
        const hole = Array.from(this.holes[index]);
        this.scores[index] = {
          high: evaluateOmahaHigh(hole, board),
          low: evaluateOmahaLow(hole, board),
        };
      }
    } else {
      for (const index of prepared.live) {
        const hole = Array.from(this.holes[index]);
        this.scores[index] = {
          high: evaluate5(hole[0], hole[1], hole[2], hole[3], hole[4]),
          low: 0,
        };
      }
    }

    for (let c = 0; c < prepared.candidates.length; c++) {
      const payoff = this.evaluateCandidate(prepared.candidates[c]);
      this.sumPayoff[c] += payoff.payoff;
      this.sumPayoffSq[c] += payoff.payoff * payoff.payoff;
      this.sumHigh[c] += payoff.high;
      this.sumLow[c] += payoff.low;
      if (payoff.allFold) {
        this.foldCount[c]++;
        this.sumFoldPayoff[c] += payoff.payoff;
      } else {
        this.callCount[c]++;
        this.sumCalledPayoff[c] += payoff.payoff;
      }
    }
    return true;
  }

  evaluateCandidate(candidate: VariantHeroCandidate): {
    payoff: number;
    high: number;
    low: number;
    allFold: boolean;
  } {
    const { prepared, rng } = this;
    const heroIndex = prepared.heroIndex;
    if (candidate.kind === 'fold') return { payoff: 0, high: 0, low: 0, allFold: false };
    if (candidate.kind === 'check') {
      const share = heroLayerShare(prepared.currentLayers, this.scores, heroIndex, prepared.hiLo);
      return { payoff: share.total, high: share.high, low: share.low, allFold: false };
    }

    const heroAdded =
      candidate.kind === 'raise'
        ? Math.max(0, (candidate.raiseTo ?? 0) - prepared.heroCommittedStreet)
        : candidate.amount;
    const additions: ProjectionAddition[] = [{ index: heroIndex, amount: heroAdded }];

    if (candidate.kind === 'call') {
      const projection = projectLayers(prepared.baseContributions, prepared.baseFolded, additions);
      const share = heroLayerShare(projection.layers, this.scores, heroIndex, prepared.hiLo);
      return {
        payoff: share.total + projection.returns[heroIndex] - heroAdded,
        high: share.high,
        low: share.low,
        allFold: false,
      };
    }

    const responders: number[] = [];
    for (const index of prepared.live) {
      if (index === heroIndex) continue;
      const player = prepared.players[index];
      if (player.folded) continue;
      if (player.allIn || player.stack <= 0) continue;
      responders.push(index);
    }
    let allFold = responders.length > 0;
    const target = candidate.kind === 'raise' ? (candidate.raiseTo ?? 0) : candidate.amount;
    for (const index of responders) {
      const player = prepared.players[index];
      const callAdd = Math.max(0, Math.min(target - player.committedStreet, player.stack));
      const bucket = responseBucket(prepared.variant, this.scores[index]);
      const profile = prepared.profiles.get(player.profileId) ?? defaultProfile();
      const facing = profile.facingFreq[bucket];
      const total = facing.fold + facing.call;
      const pFold = total > 0 ? Math.max(0, Math.min(1, facing.fold / total)) : 0.5;
      if (rng.next() < pFold) {
        additions.push({ index, amount: 0, folded: true });
      } else {
        allFold = false;
        additions.push({ index, amount: callAdd });
      }
    }
    const projection = projectLayers(prepared.baseContributions, prepared.baseFolded, additions);
    const share = heroLayerShare(projection.layers, this.scores, heroIndex, prepared.hiLo);
    const payoff = share.total + projection.returns[heroIndex] - heroAdded;
    return { payoff, high: share.high, low: share.low, allFold };
  }

  snapshot(): VariantCandidateResult[] {
    const n = this.accepted || 1;
    return this.prepared.candidates.map((candidate, c) => {
      const ev = this.sumPayoff[c] / n;
      const variance = Math.max(0, this.sumPayoffSq[c] / n - ev * ev);
      const folds = this.foldCount[c];
      const calls = this.callCount[c];
      return {
        id: candidate.id,
        label: candidate.label,
        kind: candidate.kind,
        ev,
        ci95: 1.96 * Math.sqrt(variance / n),
        foldEquity: folds / n,
        foldEv: folds > 0 ? this.sumFoldPayoff[c] / folds : 0,
        calledEv: calls > 0 ? this.sumCalledPayoff[c] / calls : 0,
        callProbability: calls / n,
        requiredEquity:
          candidate.kind === 'call' && this.prepared.heroCall > 0
            ? this.prepared.heroCall / (this.prepared.potBefore + this.prepared.heroCall)
            : undefined,
        heroHighShare: this.sumHigh[c] / n,
        heroLowShare: this.sumLow[c] / n,
      };
    });
  }

  result(): VariantEvReport {
    const notes: string[] = [
      'One-street EV: no future betting and no re-raises; opponents fold or call.',
    ];
    if (this.prepared.hiLo) notes.push('Showdown shares include Omaha high and low halves.');
    if (this.prepared.variant === 'five-card-draw') {
      notes.push('Post-draw EV only; pre-draw decisions need the draw and a second betting round.');
    }
    return {
      variant: this.prepared.variant,
      heroId: this.prepared.players[this.prepared.heroIndex].id,
      candidates: this.snapshot(),
      trials: this.accepted,
      seed: this.prepared.seed,
      hiLo: this.prepared.hiLo,
      notes,
    };
  }
}

export function runVariantCandidateEv(config: VariantEvConfig): VariantEvReport {
  const engine = new VariantEvEngine(config);
  while (!engine.done) engine.step(2000);
  return engine.result();
}
