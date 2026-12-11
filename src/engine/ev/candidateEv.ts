import { BUCKET, type Bucket } from '../belief/buckets';
import { BoardFeatureCache, type ComboFeatureTable } from '../belief/features';
import { defaultProfile, type PolicyProfile } from '../belief/policy';
import { COMBO_CARDS, COMBO_COUNT, comboIndexOf, type Card } from '../cards';
import type { PotBreakdown, PotLayer } from '../hand/types';
import { Rng } from '../rng';
import { buildBeliefSampler, sampleBeliefCombo, UsedCards, type BeliefSampler } from '../sampling';
import { evaluate7 } from '../evaluator';
import { projectLayers, shareOfLayers, totalLayerAmount } from './potProjection';

export type EvErrorCode =
  | 'INVALID_PLAYER_COUNT'
  | 'INVALID_BOARD'
  | 'DUPLICATE_CARD'
  | 'INVALID_PLAYER'
  | 'INVALID_BELIEF'
  | 'INVALID_LAYER'
  | 'INVALID_CANDIDATE'
  | 'NO_VALID_COMBOS';

export class EvError extends Error {
  readonly code: EvErrorCode;

  constructor(code: EvErrorCode, message: string) {
    super(message);
    this.name = 'EvError';
    this.code = code;
  }
}

export interface EvPlayerState {
  id: number;
  label: string;
  profileId: string;
  belief?: Float32Array;
  fixedHand?: readonly [Card, Card];
  stack: number;
  totalCommitted: number;
  committedStreet: number;
  allIn: boolean;
  folded: boolean;
}

export interface EvPotLayer {
  amount: number;
  eligiblePlayerIds: number[];
}

export type CandidateKind = 'fold' | 'check' | 'call' | 'bet' | 'raise';

export interface HeroCandidate {
  kind: CandidateKind;
  /** Raise-to amount for bet/raise. */
  amount?: number;
  label?: string;
}

export interface CandidateEvConfig {
  heroId: number;
  players: EvPlayerState[];
  board: readonly Card[];
  deadCards?: readonly Card[];
  currentPotLayers: EvPotLayer[];
  currentBet: number;
  profiles: ReadonlyMap<string, PolicyProfile>;
  candidates: HeroCandidate[];
  trials: number;
  seed: number;
}

export interface OutcomeBreakdown {
  outcome: 'all-fold' | 'called';
  probability: number;
  averagePayoff: number;
}

export interface CandidateEv {
  candidate: HeroCandidate;
  ev: number;
  ci95: number;
  foldEquity: number;
  foldEv: number;
  calledEv: number;
  callProbability: number;
  requiredEquity?: number;
  /** Chips added by the hero for a call candidate. */
  callAmount?: number;
  showdownShare?: number;
  breakdown: OutcomeBreakdown[];
  assumptions: string[];
}

export interface CandidateEvReport {
  totalPot: number;
  trials: number;
  seed: number;
  elapsedMs: number;
  candidates: CandidateEv[];
  warnings: string[];
}

interface PreparedPlayer extends EvPlayerState {
  index: number;
  sampler: BeliefSampler | null;
  fixed: readonly [Card, Card] | null;
  profile: PolicyProfile;
}

interface PreparedCandidate {
  candidate: HeroCandidate;
  kind: CandidateKind;
  heroAdded: number;
  callAmount: number | null;
  responders: number[];
  forced: number[];
  callAdds: Map<number, number>;
  label: string;
  projectionCache: Map<number, PotBreakdown>;
}

interface PreparedConfig {
  players: PreparedPlayer[];
  heroIndex: number;
  liveIndices: number[];
  board: Card[];
  deadCards: Card[];
  baseContributions: number[];
  baseFolded: boolean[];
  currentLayers: PotLayer[];
  currentPot: number;
  currentBet: number;
  candidates: PreparedCandidate[];
  trials: number;
  seed: number;
  profiles: ReadonlyMap<string, PolicyProfile>;
}

interface CandidateStats {
  sumPayoff: number;
  sumPayoffSq: number;
  allFoldCount: number;
  foldProbSum: number;
  calledPayoffSum: number;
  calledCount: number;
  calledShareSum: number;
}

const isCard = (card: number): boolean => Number.isInteger(card) && card >= 0 && card <= 51;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function prepareCandidate(
  candidate: HeroCandidate,
  hero: PreparedPlayer,
  currentBet: number,
  opponents: PreparedPlayer[],
): PreparedCandidate {
  const label = candidate.label ?? defaultCandidateLabel(candidate);
  const base: PreparedCandidate = {
    candidate,
    kind: candidate.kind,
    heroAdded: 0,
    callAmount: null,
    responders: [],
    forced: [],
    callAdds: new Map(),
    label,
    projectionCache: new Map(),
  };

  if (candidate.kind === 'fold' || candidate.kind === 'check') {
    return base;
  }
  if (candidate.kind === 'call') {
    const toCall = currentBet - hero.committedStreet;
    if (toCall <= 0) {
      throw new EvError('INVALID_CANDIDATE', 'There is no bet to call');
    }
    const add = Math.min(toCall, hero.stack);
    if (add <= 0) throw new EvError('INVALID_CANDIDATE', 'No chips remain to call');
    base.heroAdded = add;
    base.callAmount = add;
    return base;
  }

  if (candidate.amount === undefined || !Number.isInteger(candidate.amount)) {
    throw new EvError('INVALID_CANDIDATE', `${candidate.kind} requires a raise-to amount`);
  }
  const raiseTo = candidate.amount;
  if (raiseTo <= currentBet) {
    throw new EvError('INVALID_CANDIDATE', 'Raise-to must exceed the current bet');
  }
  const heroAdded = raiseTo - hero.committedStreet;
  if (heroAdded <= 0 || heroAdded > hero.stack) {
    throw new EvError('INVALID_CANDIDATE', 'Raise exceeds the hero stack');
  }
  base.heroAdded = heroAdded;
  for (const opponent of opponents) {
    const add = clamp(raiseTo - opponent.committedStreet, 0, opponent.stack);
    base.callAdds.set(opponent.index, add);
    if (opponent.allIn || opponent.stack <= 0) base.forced.push(opponent.index);
    else base.responders.push(opponent.index);
  }
  return base;
}

function defaultCandidateLabel(candidate: HeroCandidate): string {
  switch (candidate.kind) {
    case 'fold':
      return 'Fold';
    case 'check':
      return 'Check';
    case 'call':
      return 'Call';
    case 'bet':
      return `Bet ${candidate.amount ?? ''}`.trim();
    case 'raise':
      return `Raise to ${candidate.amount ?? ''}`.trim();
  }
}

function validate(config: CandidateEvConfig): PreparedConfig {
  if (!Array.isArray(config.players) || config.players.length < 2 || config.players.length > 10) {
    throw new EvError('INVALID_PLAYER_COUNT', 'Exactly 2 to 10 players are supported');
  }
  if (
    config.board.length !== 0 &&
    config.board.length !== 3 &&
    config.board.length !== 4 &&
    config.board.length !== 5
  ) {
    throw new EvError('INVALID_BOARD', 'Board must have 0, 3, 4, or 5 cards');
  }

  const cardSeen = new Set<Card>();
  const addCard = (card: Card, context: string): void => {
    if (!isCard(card)) throw new EvError('INVALID_BOARD', `Invalid card in ${context}`);
    if (cardSeen.has(card)) throw new EvError('DUPLICATE_CARD', `Duplicate card in ${context}`);
    cardSeen.add(card);
  };
  for (const card of config.board) addCard(card, 'the board');
  const deadCards = [...(config.deadCards ?? [])];
  for (const card of deadCards) addCard(card, 'dead cards');

  const ids = new Set<number>();
  for (const player of config.players) {
    if (ids.has(player.id)) throw new EvError('INVALID_PLAYER', 'Duplicate player id');
    ids.add(player.id);
    if (
      !Number.isFinite(player.stack) ||
      !Number.isFinite(player.totalCommitted) ||
      !Number.isFinite(player.committedStreet) ||
      player.stack < 0 ||
      player.totalCommitted < 0 ||
      player.committedStreet < 0
    ) {
      throw new EvError('INVALID_PLAYER', `Invalid stack or contribution for ${player.label}`);
    }
    if (player.fixedHand) {
      const [a, b] = player.fixedHand;
      if (a === b || !isCard(a) || !isCard(b)) {
        throw new EvError('INVALID_PLAYER', `Invalid fixed hand for ${player.label}`);
      }
      addCard(a, `${player.label}'s hand`);
      addCard(b, `${player.label}'s hand`);
    }
  }

  const heroIndex = config.players.findIndex((player) => player.id === config.heroId);
  if (heroIndex < 0) throw new EvError('INVALID_PLAYER', 'Hero is not in the player list');
  const heroState = config.players[heroIndex];
  if (heroState.folded) throw new EvError('INVALID_PLAYER', 'Hero cannot be folded');

  const baseUsed = new UsedCards();
  for (const card of config.board) baseUsed.add(card);
  for (const card of deadCards) baseUsed.add(card);

  const prepared: PreparedPlayer[] = config.players.map((player, index) => {
    const profile = config.profiles.get(player.profileId) ?? defaultProfile();
    if (player.folded) {
      return { ...player, index, sampler: null, fixed: null, profile };
    }
    const hasBelief = !!player.belief;
    const hasFixed = !!player.fixedHand;
    if (hasBelief === hasFixed) {
      throw new EvError(
        'INVALID_PLAYER',
        `${player.label} needs exactly one of belief or fixedHand`,
      );
    }
    if (player.fixedHand) {
      const fixed: readonly [Card, Card] = [player.fixedHand[0], player.fixedHand[1]];
      return { ...player, index, sampler: null, fixed, profile };
    }
    const belief = player.belief!;
    if (belief.length !== COMBO_COUNT) {
      throw new EvError('INVALID_BELIEF', `Belief for ${player.label} must have 1326 combos`);
    }
    let mass = 0;
    for (let i = 0; i < COMBO_COUNT; i++) mass += belief[i];
    if (mass <= 0) throw new EvError('INVALID_BELIEF', `Belief for ${player.label} is empty`);
    const sampler = buildBeliefSampler(belief);
    let valid = false;
    for (let i = 0; i < sampler.comboIds.length; i++) {
      if (baseUsed.allows(sampler.comboIds[i])) {
        valid = true;
        break;
      }
    }
    if (!valid) {
      throw new EvError('NO_VALID_COMBOS', `No valid combos remain for ${player.label}`);
    }
    return { ...player, index, sampler, fixed: null, profile };
  });

  for (const player of prepared) {
    const fixed = player.fixed;
    if (fixed) {
      baseUsed.add(fixed[0]);
      baseUsed.add(fixed[1]);
    }
  }
  for (const player of prepared) {
    if (player.folded || player.fixed || !player.sampler) continue;
    let valid = false;
    for (let i = 0; i < player.sampler.comboIds.length; i++) {
      if (baseUsed.allows(player.sampler.comboIds[i])) {
        valid = true;
        break;
      }
    }
    if (!valid) {
      throw new EvError('NO_VALID_COMBOS', `No valid combos remain for ${player.label}`);
    }
  }

  const indexById = new Map(prepared.map((player, index) => [player.id, index]));
  const currentLayers: PotLayer[] = [];
  let currentPot = 0;
  for (const layer of config.currentPotLayers) {
    if (!Number.isFinite(layer.amount) || layer.amount <= 0) {
      throw new EvError('INVALID_LAYER', 'Pot layer amounts must be positive');
    }
    const eligible: number[] = [];
    for (const id of layer.eligiblePlayerIds) {
      const index = indexById.get(id);
      if (index === undefined) throw new EvError('INVALID_LAYER', `Unknown eligible id ${id}`);
      if (prepared[index].folded) {
        throw new EvError('INVALID_LAYER', `Folded player ${id} cannot be eligible`);
      }
      if (!eligible.includes(index)) eligible.push(index);
    }
    if (eligible.length === 0) {
      throw new EvError('INVALID_LAYER', 'Each layer needs an eligible live player');
    }
    currentLayers.push({ amount: layer.amount, eligibleSeatIds: eligible });
    currentPot += layer.amount;
  }

  if (!Array.isArray(config.candidates) || config.candidates.length === 0) {
    throw new EvError('INVALID_CANDIDATE', 'At least one candidate is required');
  }
  const liveOpponents = prepared.filter((player) => !player.folded && player.index !== heroIndex);
  const candidates = config.candidates.map((candidate) =>
    prepareCandidate(candidate, prepared[heroIndex], config.currentBet, liveOpponents),
  );

  return {
    players: prepared,
    heroIndex,
    liveIndices: prepared.filter((player) => !player.folded).map((player) => player.index),
    board: config.board.slice(),
    deadCards,
    baseContributions: prepared.map((player) => player.totalCommitted),
    baseFolded: prepared.map((player) => player.folded),
    currentLayers,
    currentPot,
    currentBet: config.currentBet,
    candidates,
    trials: Math.max(1, Math.floor(config.trials)),
    seed: config.seed >>> 0,
    profiles: config.profiles,
  };
}

export class CandidateEvEngine {
  readonly target: number;
  readonly totalPot: number;
  accepted = 0;
  failedTrials = 0;

  private readonly prepared: PreparedConfig;
  private readonly rng: Rng;
  private readonly used = new UsedCards();
  private readonly playerCount: number;
  private readonly boardLen: number;
  private readonly fullBoard: Int8Array;
  private readonly holes: Int8Array;
  private readonly sampledCombo: Int16Array;
  private readonly scores: Float64Array;
  private readonly currentFeatures: ComboFeatureTable;
  private readonly stats: CandidateStats[];
  private readonly startedAt = Date.now();

  constructor(config: CandidateEvConfig) {
    this.prepared = validate(config);
    this.target = this.prepared.trials;
    this.totalPot = this.prepared.currentPot;
    this.playerCount = this.prepared.players.length;
    this.boardLen = this.prepared.board.length;
    this.rng = new Rng(this.prepared.seed);
    this.fullBoard = new Int8Array(5);
    this.fullBoard.set(this.prepared.board, 0);
    this.holes = new Int8Array(this.playerCount * 2);
    this.sampledCombo = new Int16Array(this.playerCount).fill(-1);
    this.scores = new Float64Array(this.playerCount);
    this.currentFeatures = new BoardFeatureCache().get(this.prepared.board);
    this.stats = this.prepared.candidates.map(() => ({
      sumPayoff: 0,
      sumPayoffSq: 0,
      allFoldCount: 0,
      foldProbSum: 0,
      calledPayoffSum: 0,
      calledCount: 0,
      calledShareSum: 0,
    }));

    for (const player of this.prepared.players) {
      if (player.fixed) {
        this.holes[player.index * 2] = player.fixed[0];
        this.holes[player.index * 2 + 1] = player.fixed[1];
        this.sampledCombo[player.index] = comboIndexOf(player.fixed[0], player.fixed[1]);
      }
    }
  }

  get done(): boolean {
    return this.accepted >= this.target;
  }

  step(maxAttempts: number): void {
    const maxFailed = this.target * 20 + 10_000;
    for (let attempt = 0; attempt < maxAttempts && !this.done; attempt++) {
      if (this.runTrial()) this.accepted++;
      else {
        this.failedTrials++;
        if (this.failedTrials > maxFailed) {
          throw new EvError('NO_VALID_COMBOS', 'Too many rejected trials; ranges overlap heavily');
        }
      }
    }
  }

  private runTrial(): boolean {
    const { used, rng, holes, fullBoard, prepared } = this;
    used.clear();
    for (const card of prepared.deadCards) used.add(card);
    for (const card of prepared.board) used.add(card);
    for (const player of prepared.players) {
      if (player.fixed) {
        used.add(player.fixed[0]);
        used.add(player.fixed[1]);
      }
    }

    for (const index of prepared.liveIndices) {
      const player = prepared.players[index];
      if (player.fixed) continue;
      const combo = sampleBeliefCombo(rng, player.sampler!, used);
      if (combo < 0) return false;
      const [a, b] = COMBO_CARDS[combo];
      holes[index * 2] = a;
      holes[index * 2 + 1] = b;
      this.sampledCombo[index] = combo;
      used.add(a);
      used.add(b);
    }

    for (let i = this.boardLen; i < 5; i++) {
      let card = rng.nextInt(52);
      while (used.has(card)) card = rng.nextInt(52);
      used.add(card);
      fullBoard[i] = card;
    }

    for (const index of prepared.liveIndices) {
      this.scores[index] = evaluate7(
        fullBoard[0],
        fullBoard[1],
        fullBoard[2],
        fullBoard[3],
        fullBoard[4],
        holes[index * 2],
        holes[index * 2 + 1],
      );
    }

    for (let candidateIndex = 0; candidateIndex < prepared.candidates.length; candidateIndex++) {
      const candidate = prepared.candidates[candidateIndex];
      const stats = this.stats[candidateIndex];
      let payoff = 0;
      let heroShare = 0;
      let finalPot = this.totalPot;

      if (candidate.kind === 'fold') {
        payoff = 0;
      } else if (candidate.kind === 'check') {
        heroShare = shareOfLayers(prepared.currentLayers, this.scores, prepared.heroIndex);
        payoff = heroShare;
      } else if (candidate.kind === 'call') {
        const projection = this.projection(candidate, 0, this.prepared.heroIndex);
        heroShare = shareOfLayers(projection.layers, this.scores, prepared.heroIndex);
        finalPot = totalLayerAmount(projection.layers);
        payoff = heroShare + projection.returns[prepared.heroIndex] - candidate.heroAdded;
        stats.calledShareSum += finalPot > 0 ? heroShare / finalPot : 0;
      } else {
        let mask = 0;
        let foldProduct = 1;
        for (let r = 0; r < candidate.responders.length; r++) {
          const responder = prepared.players[candidate.responders[r]];
          const combo = this.sampledCombo[responder.index];
          const bucket = combo >= 0 ? this.currentFeatures.bucket[combo] : BUCKET.AIR;
          const facing = responder.profile.facingFreq[bucket as Bucket];
          const total = facing.fold + facing.call;
          const pFold = total > 0 ? facing.fold / total : 0.5;
          foldProduct *= pFold;
          if (this.rng.next() >= pFold) mask |= 1 << r;
        }

        const allFold = candidate.forced.length === 0 && mask === 0;
        const foldProbability =
          candidate.forced.length > 0 ? 0 : candidate.responders.length === 0 ? 1 : foldProduct;
        const projection = this.projection(candidate, mask, prepared.heroIndex);
        heroShare = shareOfLayers(projection.layers, this.scores, prepared.heroIndex);
        finalPot = totalLayerAmount(projection.layers);
        payoff = heroShare + projection.returns[prepared.heroIndex] - candidate.heroAdded;
        stats.foldProbSum += foldProbability;
        if (allFold) stats.allFoldCount++;
        else {
          stats.calledCount++;
          stats.calledPayoffSum += payoff;
          stats.calledShareSum += finalPot > 0 ? heroShare / finalPot : 0;
        }
      }

      stats.sumPayoff += payoff;
      stats.sumPayoffSq += payoff * payoff;
    }
    return true;
  }

  private projection(candidate: PreparedCandidate, mask: number, heroIndex: number): PotBreakdown {
    const cached = candidate.projectionCache.get(mask);
    if (cached) return cached;
    const additions: Array<{ index: number; amount: number; folded?: boolean }> = [
      { index: heroIndex, amount: candidate.heroAdded },
    ];
    if (candidate.kind !== 'call' && candidate.kind !== 'fold' && candidate.kind !== 'check') {
      for (let r = 0; r < candidate.responders.length; r++) {
        const opponentIndex = candidate.responders[r];
        const calls = (mask & (1 << r)) !== 0;
        additions.push({
          index: opponentIndex,
          amount: calls ? (candidate.callAdds.get(opponentIndex) ?? 0) : 0,
          folded: !calls,
        });
      }
      for (const forced of candidate.forced) {
        additions.push({
          index: forced,
          amount: candidate.callAdds.get(forced) ?? 0,
        });
      }
    }
    const projection = projectLayers(
      this.prepared.baseContributions,
      this.prepared.baseFolded,
      additions,
    );
    candidate.projectionCache.set(mask, projection);
    return projection;
  }

  result(): CandidateEvReport {
    const n = this.accepted || 1;
    const grossPot = this.prepared.baseContributions.reduce((sum, chips) => sum + chips, 0);
    const candidates: CandidateEv[] = this.prepared.candidates.map((prepared, index) => {
      const stats = this.stats[index];
      const ev = stats.sumPayoff / n;
      const variance = Math.max(0, stats.sumPayoffSq / n - ev * ev);
      const allFoldProbability = stats.allFoldCount / n;
      const foldEquity = stats.foldProbSum / n;
      const calledEv = stats.calledCount > 0 ? stats.calledPayoffSum / stats.calledCount : 0;
      const isAggressive = prepared.kind === 'bet' || prepared.kind === 'raise';
      const breakdown: OutcomeBreakdown[] = isAggressive
        ? [
            {
              outcome: 'all-fold',
              probability: allFoldProbability,
              averagePayoff: this.totalPot,
            },
            {
              outcome: 'called',
              probability: 1 - allFoldProbability,
              averagePayoff: calledEv,
            },
          ]
        : [];
      return {
        candidate: prepared.candidate,
        ev,
        ci95: this.accepted > 0 ? 1.96 * Math.sqrt(variance / n) : 0,
        foldEquity,
        foldEv: foldEquity * this.totalPot,
        calledEv,
        callProbability: isAggressive ? 1 - allFoldProbability : 0,
        requiredEquity:
          prepared.kind === 'call' && prepared.callAmount !== null
            ? prepared.callAmount / Math.max(1, grossPot + prepared.callAmount)
            : undefined,
        callAmount: prepared.kind === 'call' ? (prepared.callAmount ?? undefined) : undefined,
        showdownShare: stats.calledCount > 0 ? stats.calledShareSum / stats.calledCount : undefined,
        breakdown,
        assumptions: [
          'No future betting',
          'Opponents may only fold or call against a bet/raise',
          'Fold probability comes from the profile bucket, not the bet size',
          'Posterior ranges and profiles are assumptions, not GTO',
        ],
      };
    });

    return {
      totalPot: this.totalPot,
      trials: this.accepted,
      seed: this.prepared.seed,
      elapsedMs: Date.now() - this.startedAt,
      candidates,
      warnings: [
        'EV is a one-street showdown estimate; re-raises and future streets are excluded',
        'Bet size changes the pot math, but opponent fold probability is bucket-based in this version',
      ],
    };
  }
}

export function runCandidateEv(config: CandidateEvConfig): CandidateEvReport {
  const engine = new CandidateEvEngine(config);
  while (!engine.done) engine.step(Math.max(1000, engine.target - engine.accepted));
  return engine.result();
}
