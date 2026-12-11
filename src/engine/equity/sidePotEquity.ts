import { COMBO_CARDS, COMBO_COUNT, type Card } from '../cards';
import { evaluate7 } from '../evaluator';
import { Rng } from '../rng';
import { buildBeliefSampler, sampleBeliefCombo, UsedCards, type BeliefSampler } from '../sampling';

export type SidePotErrorCode =
  | 'INVALID_PLAYER_COUNT'
  | 'INVALID_BOARD'
  | 'DUPLICATE_CARD'
  | 'INVALID_PLAYER'
  | 'INVALID_BELIEF'
  | 'INVALID_LAYER'
  | 'NO_VALID_COMBOS';

export class SidePotEquityError extends Error {
  readonly code: SidePotErrorCode;

  constructor(code: SidePotErrorCode, message: string) {
    super(message);
    this.name = 'SidePotEquityError';
    this.code = code;
  }
}

export interface SidePotPlayerSpec {
  id: number;
  label: string;
  belief?: Float32Array;
  fixedHand?: readonly [Card, Card];
}

export interface SidePotLayerSpec {
  amount: number;
  eligiblePlayerIds: number[];
}

export interface SidePotEquityConfig {
  players: SidePotPlayerSpec[];
  board: readonly Card[];
  deadCards?: readonly Card[];
  potLayers: SidePotLayerSpec[];
  trials: number;
  seed: number;
}

export interface SidePotPlayerEquity {
  id: number;
  label: string;
  equity: number;
  chipsEv: number;
  win: number;
  tie: number;
  ci95: number;
  byLayer: number[];
}

export interface SidePotEquityResult {
  method: 'monte-carlo';
  trials: number;
  totalPot: number;
  seed: number;
  elapsedMs: number;
  players: SidePotPlayerEquity[];
  warnings: string[];
}

interface PreparedPlayer {
  id: number;
  label: string;
  belief: Float32Array | null;
  sampler: BeliefSampler | null;
  fixed: readonly [Card, Card] | null;
}

interface PreparedConfig {
  players: PreparedPlayer[];
  board: Card[];
  deadCards: Card[];
  layers: SidePotLayerSpec[];
  layerEligible: number[][]; // player indices
  totalPot: number;
  trials: number;
  seed: number;
}

const isCard = (card: number): boolean => Number.isInteger(card) && card >= 0 && card <= 51;

function validate(config: SidePotEquityConfig): PreparedConfig {
  if (!Array.isArray(config.players) || config.players.length < 2 || config.players.length > 10) {
    throw new SidePotEquityError('INVALID_PLAYER_COUNT', 'Exactly 2 to 10 players are supported');
  }
  if (
    config.board.length !== 0 &&
    config.board.length !== 3 &&
    config.board.length !== 4 &&
    config.board.length !== 5
  ) {
    throw new SidePotEquityError('INVALID_BOARD', 'Board must have 0, 3, 4, or 5 cards');
  }

  const usedByBoard = new UsedCards();
  const cardSeen = new Set<Card>();
  const addCard = (card: Card, context: string): void => {
    if (!isCard(card)) throw new SidePotEquityError('INVALID_BOARD', `Invalid card in ${context}`);
    if (cardSeen.has(card))
      throw new SidePotEquityError('DUPLICATE_CARD', `Duplicate card in ${context}`);
    cardSeen.add(card);
  };
  for (const card of config.board) {
    addCard(card, 'the board');
    usedByBoard.add(card);
  }
  const deadCards = [...(config.deadCards ?? [])];
  for (const card of deadCards) addCard(card, 'dead cards');

  const ids = new Set<number>();
  const fixedHands: Array<readonly [Card, Card]> = [];
  for (const player of config.players) {
    if (ids.has(player.id)) throw new SidePotEquityError('INVALID_PLAYER', 'Duplicate player id');
    ids.add(player.id);
    const hasBelief = !!player.belief;
    const hasFixed = !!player.fixedHand;
    if (hasBelief === hasFixed) {
      throw new SidePotEquityError(
        'INVALID_PLAYER',
        `Player ${player.label} needs exactly one of belief or fixedHand`,
      );
    }
    if (player.belief) {
      if (player.belief.length !== COMBO_COUNT) {
        throw new SidePotEquityError(
          'INVALID_BELIEF',
          `Belief for ${player.label} must have 1326 combos`,
        );
      }
      let mass = 0;
      for (let i = 0; i < COMBO_COUNT; i++) mass += player.belief[i];
      if (mass <= 0) {
        throw new SidePotEquityError('INVALID_BELIEF', `Belief for ${player.label} is empty`);
      }
    }
    if (player.fixedHand) {
      const [a, b] = player.fixedHand;
      if (a === b || !isCard(a) || !isCard(b)) {
        throw new SidePotEquityError('INVALID_PLAYER', `Fixed hand for ${player.label} is invalid`);
      }
      addCard(a, `${player.label}'s hand`);
      addCard(b, `${player.label}'s hand`);
      fixedHands.push([a, b]);
    }
  }

  const baseUsed = new UsedCards();
  for (const card of config.board) baseUsed.add(card);
  for (const card of deadCards) baseUsed.add(card);
  for (const hand of fixedHands) {
    baseUsed.add(hand[0]);
    baseUsed.add(hand[1]);
  }

  const prepared: PreparedPlayer[] = config.players.map((player) => {
    if (player.fixedHand) {
      return {
        id: player.id,
        label: player.label,
        belief: null,
        sampler: null,
        fixed: [player.fixedHand[0], player.fixedHand[1]],
      };
    }
    const sampler = buildBeliefSampler(player.belief!);
    let valid = false;
    for (let i = 0; i < sampler.comboIds.length; i++) {
      if (baseUsed.allows(sampler.comboIds[i])) {
        valid = true;
        break;
      }
    }
    if (!valid) {
      throw new SidePotEquityError('NO_VALID_COMBOS', `No valid combos remain for ${player.label}`);
    }
    return {
      id: player.id,
      label: player.label,
      belief: player.belief!,
      sampler,
      fixed: null,
    };
  });

  if (!Array.isArray(config.potLayers) || config.potLayers.length === 0) {
    throw new SidePotEquityError('INVALID_LAYER', 'At least one pot layer is required');
  }
  const indexById = new Map(prepared.map((player, index) => [player.id, index]));
  const layerEligible: number[][] = [];
  let totalPot = 0;
  for (const layer of config.potLayers) {
    if (!Number.isFinite(layer.amount) || layer.amount <= 0) {
      throw new SidePotEquityError('INVALID_LAYER', 'Layer amounts must be positive');
    }
    if (!Array.isArray(layer.eligiblePlayerIds) || layer.eligiblePlayerIds.length === 0) {
      throw new SidePotEquityError(
        'INVALID_LAYER',
        'Each layer needs at least one eligible player',
      );
    }
    const eligible: number[] = [];
    for (const id of layer.eligiblePlayerIds) {
      const index = indexById.get(id);
      if (index === undefined) {
        throw new SidePotEquityError('INVALID_LAYER', `Layer references unknown player id ${id}`);
      }
      if (!eligible.includes(index)) eligible.push(index);
    }
    layerEligible.push(eligible);
    totalPot += layer.amount;
  }

  return {
    players: prepared,
    board: config.board.slice(),
    deadCards,
    layers: config.potLayers.map((layer) => ({
      amount: layer.amount,
      eligiblePlayerIds: [...layer.eligiblePlayerIds],
    })),
    layerEligible,
    totalPot,
    trials: Math.max(1, Math.floor(config.trials)),
    seed: config.seed >>> 0,
  };
}

export class SidePotEquityEngine {
  readonly target: number;
  readonly totalPot: number;
  readonly playerIds: number[];
  accepted = 0;
  failedTrials = 0;

  private readonly prepared: PreparedConfig;
  private readonly rng: Rng;
  private readonly used = new UsedCards();
  private readonly playerCount: number;
  private readonly layerCount: number;
  private readonly boardLen: number;
  private readonly fullBoard: Int8Array;
  private readonly holes: Int8Array;
  private readonly scores: Float64Array;
  private readonly tied: Uint8Array;
  private readonly winnings: Float64Array;
  private readonly layerWinnings: Float64Array;
  private readonly sumLayerChips: Float64Array;
  private readonly sumShare: Float64Array;
  private readonly sumShareSq: Float64Array;
  private readonly sumChips: Float64Array;
  private readonly winCount: Uint32Array;
  private readonly tieCount: Uint32Array;
  private readonly startedAt = Date.now();

  constructor(config: SidePotEquityConfig) {
    this.prepared = validate(config);
    this.target = this.prepared.trials;
    this.totalPot = this.prepared.totalPot;
    this.playerIds = this.prepared.players.map((player) => player.id);
    this.playerCount = this.prepared.players.length;
    this.layerCount = this.prepared.layers.length;
    this.boardLen = this.prepared.board.length;
    this.rng = new Rng(this.prepared.seed);

    this.fullBoard = new Int8Array(5);
    this.fullBoard.set(this.prepared.board, 0);
    this.holes = new Int8Array(this.playerCount * 2);
    this.scores = new Float64Array(this.playerCount);
    this.tied = new Uint8Array(this.playerCount);
    this.winnings = new Float64Array(this.playerCount);
    this.layerWinnings = new Float64Array(this.playerCount * this.layerCount);
    this.sumLayerChips = new Float64Array(this.playerCount * this.layerCount);
    this.sumShare = new Float64Array(this.playerCount);
    this.sumShareSq = new Float64Array(this.playerCount);
    this.sumChips = new Float64Array(this.playerCount);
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

  step(maxAttempts: number): void {
    const maxFailed = this.target * 20 + 10_000;
    for (let attempt = 0; attempt < maxAttempts && !this.done; attempt++) {
      if (this.runTrial()) this.accepted++;
      else {
        this.failedTrials++;
        if (this.failedTrials > maxFailed) {
          throw new SidePotEquityError(
            'NO_VALID_COMBOS',
            'Too many rejected trials; the ranges overlap too heavily',
          );
        }
      }
    }
  }

  private runTrial(): boolean {
    const { used, rng, holes, fullBoard, prepared } = this;
    used.clear();
    for (const card of prepared.deadCards) used.add(card);
    for (const card of prepared.board) used.add(card);

    for (let i = 0; i < this.playerCount; i++) {
      const player = prepared.players[i];
      if (player.fixed) {
        used.add(player.fixed[0]);
        used.add(player.fixed[1]);
        continue;
      }
      const combo = sampleBeliefCombo(rng, player.sampler!, used);
      if (combo < 0) return false;
      const [a, b] = COMBO_CARDS[combo];
      holes[i * 2] = a;
      holes[i * 2 + 1] = b;
      used.add(a);
      used.add(b);
    }

    for (let i = this.boardLen; i < 5; i++) {
      let card = rng.nextInt(52);
      while (used.has(card)) card = rng.nextInt(52);
      used.add(card);
      fullBoard[i] = card;
    }

    for (let i = 0; i < this.playerCount; i++) {
      this.scores[i] = evaluate7(
        fullBoard[0],
        fullBoard[1],
        fullBoard[2],
        fullBoard[3],
        fullBoard[4],
        holes[i * 2],
        holes[i * 2 + 1],
      );
    }

    this.winnings.fill(0);
    this.layerWinnings.fill(0);
    for (let layer = 0; layer < this.layerCount; layer++) {
      const eligible = prepared.layerEligible[layer];
      let best = -1;
      let tiedCount = 0;
      for (let e = 0; e < eligible.length; e++) {
        const index = eligible[e];
        const score = this.scores[index];
        if (score > best) {
          best = score;
          tiedCount = 1;
          this.tied[0] = index;
        } else if (score === best) {
          this.tied[tiedCount++] = index;
        }
      }
      const share = prepared.layers[layer].amount / tiedCount;
      for (let t = 0; t < tiedCount; t++) {
        const index = this.tied[t];
        this.winnings[index] += share;
        this.layerWinnings[index * this.layerCount + layer] += share;
      }
    }

    for (let i = 0; i < this.playerCount; i++) {
      const share = this.winnings[i] / this.totalPot;
      this.sumShare[i] += share;
      this.sumShareSq[i] += share * share;
      this.sumChips[i] += this.winnings[i];
      for (let layer = 0; layer < this.layerCount; layer++) {
        this.sumLayerChips[i * this.layerCount + layer] +=
          this.layerWinnings[i * this.layerCount + layer];
      }
      if (share >= 1 - 1e-12) this.winCount[i]++;
      else if (share > 0) this.tieCount[i]++;
    }
    return true;
  }

  snapshot(): SidePotPlayerEquity[] {
    const n = this.accepted || 1;
    return this.prepared.players.map((player, index) => {
      const equity = this.sumShare[index] / n;
      const variance = Math.max(0, this.sumShareSq[index] / n - equity * equity);
      const byLayer: number[] = [];
      for (let layer = 0; layer < this.layerCount; layer++) {
        byLayer.push(this.sumLayerChips[index * this.layerCount + layer] / n);
      }
      return {
        id: player.id,
        label: player.label,
        equity,
        chipsEv: this.sumChips[index] / n,
        win: this.winCount[index] / n,
        tie: this.tieCount[index] / n,
        ci95: this.accepted > 0 ? 1.96 * Math.sqrt(variance / n) : 0,
        byLayer,
      };
    });
  }

  result(): SidePotEquityResult {
    const players = this.snapshot();
    const sum = players.reduce((acc, player) => acc + player.equity, 0);
    const warnings: string[] = [];
    if (this.accepted > 0 && Math.abs(sum - 1) > 1e-6) {
      warnings.push(`Equities sum to ${sum.toFixed(9)} instead of 1`);
    }
    return {
      method: 'monte-carlo',
      trials: this.accepted,
      totalPot: this.totalPot,
      seed: this.prepared.seed,
      elapsedMs: Date.now() - this.startedAt,
      players,
      warnings,
    };
  }
}

export function runSidePotEquity(config: SidePotEquityConfig): SidePotEquityResult {
  const engine = new SidePotEquityEngine(config);
  while (!engine.done) engine.step(Math.max(1000, engine.target - engine.accepted));
  return engine.result();
}
