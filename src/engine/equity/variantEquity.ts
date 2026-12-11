import { comboCardsOf } from '../variant/combinadics';
import type { Card } from '../cards';
import { evaluate5 } from '../evaluator';
import { evaluateOmahaHigh, evaluateOmahaLow, LOW_NONE } from '../evaluatorOmaha';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { buildSparseSampler, sampleSparse } from '../variant/sparseRange';
import type { SparseBelief, SparseSampler, VariantId } from '../variant/types';

export class VariantEquityError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'INVALID_PLAYERS'
      | 'INVALID_BOARD'
      | 'DUPLICATE_CARD'
      | 'INVALID_BELIEF'
      | 'INVALID_LAYER'
      | 'NO_VALID_COMBOS',
  ) {
    super(message);
    this.name = 'VariantEquityError';
  }
}

export interface VariantEquityPlayerSpec {
  id: number;
  label: string;
  belief?: SparseBelief;
  fixedHand?: readonly Card[];
  folded?: boolean;
}

export interface VariantEquityLayerSpec {
  amount: number;
  eligiblePlayerIds: number[];
}

export interface VariantEquityConfig {
  variant: VariantId;
  players: VariantEquityPlayerSpec[];
  board: readonly Card[];
  deadCards?: readonly Card[];
  potLayers: readonly VariantEquityLayerSpec[];
  trials: number;
  seed: number;
}

export interface VariantPlayerEquity {
  id: number;
  label: string;
  equity: number;
  chipsEv: number;
  win: number;
  tie: number;
  ci95: number;
  highEquity: number;
  lowEquity: number;
  scoop: number;
  quartered: number;
  byLayer: number[];
}

export interface VariantEquityResult {
  variant: VariantId;
  players: VariantPlayerEquity[];
  totalPot: number;
  trials: number;
  seed: number;
  hiLo: boolean;
  notes: string[];
}

interface Prepared {
  variant: VariantId;
  holeSize: 4 | 5;
  board: readonly Card[];
  deadCards: readonly Card[];
  players: Array<VariantEquityPlayerSpec & { index: number }>;
  live: number[];
  layers: VariantEquityLayerSpec[];
  layerEligible: number[][];
  totalPot: number;
  trials: number;
  seed: number;
  hiLo: boolean;
}

function validate(config: VariantEquityConfig): Prepared {
  if (config.players.length < 2 || config.players.length > 10) {
    throw new VariantEquityError('Exactly 2 to 10 players are supported', 'INVALID_PLAYERS');
  }
  const holeSize = config.variant === 'omaha-hilo' ? 4 : 5;
  if (config.variant === 'omaha-hilo') {
    if (![0, 3, 4, 5].includes(config.board.length)) {
      throw new VariantEquityError('Omaha board must have 0, 3, 4, or 5 cards', 'INVALID_BOARD');
    }
  } else if (config.board.length !== 0) {
    throw new VariantEquityError('5-card draw has no community board', 'INVALID_BOARD');
  }
  if (config.trials <= 0) {
    throw new VariantEquityError('Trials must be positive', 'INVALID_PLAYERS');
  }

  const ids = new Set<number>();
  const used = new Set<Card>();
  const addCard = (card: Card, where: string): void => {
    if (!Number.isInteger(card) || card < 0 || card > 51) {
      throw new VariantEquityError(`Invalid card in ${where}`, 'DUPLICATE_CARD');
    }
    if (used.has(card))
      throw new VariantEquityError(`Duplicate card in ${where}`, 'DUPLICATE_CARD');
    used.add(card);
  };
  for (const card of config.board) addCard(card, 'the board');
  for (const card of config.deadCards ?? []) addCard(card, 'the dead cards');

  const live: number[] = [];
  config.players.forEach((player, index) => {
    if (ids.has(player.id))
      throw new VariantEquityError(`Duplicate player id ${player.id}`, 'INVALID_PLAYERS');
    ids.add(player.id);
    if (player.folded) return;
    live.push(index);
    const hasBelief = !!player.belief;
    const hasFixed = !!player.fixedHand;
    if (hasBelief === hasFixed) {
      throw new VariantEquityError(
        `Player ${player.id} needs exactly one of a belief or a fixed hand`,
        'INVALID_BELIEF',
      );
    }
    if (player.belief && player.belief.holeSize !== holeSize) {
      throw new VariantEquityError(
        `Player ${player.id} belief has ${player.belief.holeSize} cards; expected ${holeSize}`,
        'INVALID_BELIEF',
      );
    }
    if (player.fixedHand) {
      if (player.fixedHand.length !== holeSize) {
        throw new VariantEquityError(
          `Player ${player.id} fixed hand needs ${holeSize} cards`,
          'INVALID_BELIEF',
        );
      }
      for (const card of player.fixedHand) addCard(card, `player ${player.id}'s hand`);
    }
  });
  if (live.length < 2) {
    throw new VariantEquityError('At least two live players are required', 'INVALID_PLAYERS');
  }
  const cardsNeeded =
    config.variant === 'omaha-hilo' ? live.length * 4 + config.board.length : live.length * 5;
  if (cardsNeeded > 52) {
    throw new VariantEquityError('Too many cards for the deck', 'INVALID_PLAYERS');
  }

  const eligibleById = new Map(config.players.map((player, index) => [player.id, index]));
  const layerEligible: number[][] = [];
  let totalPot = 0;
  for (const layer of config.potLayers) {
    if (!Number.isInteger(layer.amount) || layer.amount <= 0) {
      throw new VariantEquityError('Pot layers need a positive amount', 'INVALID_LAYER');
    }
    totalPot += layer.amount;
    const eligible: number[] = [];
    for (const id of layer.eligiblePlayerIds) {
      const index = eligibleById.get(id);
      if (index === undefined) {
        throw new VariantEquityError(`Unknown player id ${id} in a pot layer`, 'INVALID_LAYER');
      }
      if (config.players[index].folded) {
        throw new VariantEquityError(
          `Folded player ${id} cannot be eligible for a layer`,
          'INVALID_LAYER',
        );
      }
      eligible.push(index);
    }
    if (eligible.length === 0) {
      throw new VariantEquityError(
        'A pot layer needs at least one eligible player',
        'INVALID_LAYER',
      );
    }
    layerEligible.push(eligible);
  }
  if (totalPot <= 0) throw new VariantEquityError('The pot must be positive', 'INVALID_LAYER');

  return {
    variant: config.variant,
    holeSize,
    board: config.board.slice(),
    deadCards: (config.deadCards ?? []).slice(),
    players: config.players.map((player, index) => ({ ...player, index })),
    live,
    layers: config.potLayers.slice(),
    layerEligible,
    totalPot,
    trials: config.trials,
    seed: config.seed,
    hiLo: config.variant === 'omaha-hilo',
  };
}

function bestHigh(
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

function bestLow(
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

export class VariantEquityEngine {
  private readonly prepared: Prepared;
  private readonly rng: Rng;
  private readonly samplers = new Map<number, SparseSampler>();
  private readonly used = new UsedCards();
  private readonly fullBoard: Int8Array;
  private readonly holes: Int8Array[];
  private readonly scores: Array<{ high: number; low: number }>;
  private readonly winnings: Float64Array;
  private readonly highWinnings: Float64Array;
  private readonly lowWinnings: Float64Array;
  private readonly layerWinnings: Float64Array;
  private readonly sumShare: Float64Array;
  private readonly sumShareSq: Float64Array;
  private readonly sumChips: Float64Array;
  private readonly sumHigh: Float64Array;
  private readonly sumLow: Float64Array;
  private readonly winCount: Uint32Array;
  private readonly tieCount: Uint32Array;
  private readonly scoopCount: Uint32Array;
  private readonly quarterCount: Uint32Array;
  private accepted = 0;
  private failed = 0;
  private readonly startedAt = Date.now();

  constructor(config: VariantEquityConfig) {
    this.prepared = validate(config);
    this.rng = new Rng(config.seed);
    this.fullBoard = new Int8Array(5);
    this.fullBoard.set(this.prepared.board, 0);
    this.holes = this.prepared.players.map(() => new Int8Array(this.prepared.holeSize));
    const n = this.prepared.players.length;
    this.scores = this.prepared.players.map(() => ({ high: 0, low: 0 }));
    this.winnings = new Float64Array(n);
    this.highWinnings = new Float64Array(n);
    this.lowWinnings = new Float64Array(n);
    this.layerWinnings = new Float64Array(n * this.prepared.layers.length);
    this.sumShare = new Float64Array(n);
    this.sumShareSq = new Float64Array(n);
    this.sumChips = new Float64Array(n);
    this.sumHigh = new Float64Array(n);
    this.sumLow = new Float64Array(n);
    this.winCount = new Uint32Array(n);
    this.tieCount = new Uint32Array(n);
    this.scoopCount = new Uint32Array(n);
    this.quarterCount = new Uint32Array(n);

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

  step(maxAttempts = 2000): void {
    const maxFailed = this.prepared.trials * 20 + 10_000;
    for (let attempt = 0; attempt < maxAttempts && !this.done; attempt++) {
      if (this.runTrial()) this.accepted++;
      else {
        this.failed++;
        if (this.failed > maxFailed) {
          throw new VariantEquityError(
            'Too many rejected trials; the ranges overlap too heavily',
            'NO_VALID_COMBOS',
          );
        }
      }
    }
  }

  private runTrial(): boolean {
    const { used, rng, prepared, holes, fullBoard } = this;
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
        holes[index][i] = cards[i];
        used.add(cards[i]);
      }
    }

    if (prepared.variant === 'omaha-hilo') {
      for (let i = prepared.board.length; i < 5; i++) {
        let card = rng.nextInt(52);
        while (used.has(card)) card = rng.nextInt(52);
        used.add(card);
        fullBoard[i] = card;
      }
      const board = Array.from(fullBoard.subarray(0, 5));
      for (const index of prepared.live) {
        const hole = Array.from(holes[index]);
        this.scores[index] = {
          high: evaluateOmahaHigh(hole, board),
          low: evaluateOmahaLow(hole, board),
        };
      }
    } else {
      for (const index of prepared.live) {
        const hole = Array.from(holes[index]);
        this.scores[index] = {
          high: evaluate5(hole[0], hole[1], hole[2], hole[3], hole[4]),
          low: 0,
        };
      }
    }

    this.winnings.fill(0);
    this.highWinnings.fill(0);
    this.lowWinnings.fill(0);
    this.layerWinnings.fill(0);

    for (let layer = 0; layer < prepared.layers.length; layer++) {
      const eligible = prepared.layerEligible[layer];
      const amount = prepared.layers[layer].amount;
      const highWinners = bestHigh(eligible, this.scores);
      const lowWinners = prepared.hiLo ? bestLow(eligible, this.scores) : [];
      if (highWinners.length === 0) continue;
      if (lowWinners.length === 0) {
        const share = amount / highWinners.length;
        for (const index of highWinners) {
          this.winnings[index] += share;
          this.highWinnings[index] += share;
          this.layerWinnings[index * prepared.layers.length + layer] += share;
        }
      } else {
        const highShare = amount / 2 / highWinners.length;
        const lowShare = amount / 2 / lowWinners.length;
        for (const index of highWinners) {
          this.winnings[index] += highShare;
          this.highWinnings[index] += highShare;
          this.layerWinnings[index * prepared.layers.length + layer] += highShare;
        }
        for (const index of lowWinners) {
          this.winnings[index] += lowShare;
          this.lowWinnings[index] += lowShare;
          this.layerWinnings[index * prepared.layers.length + layer] += lowShare;
        }
      }
    }

    for (const index of prepared.live) {
      const share = this.winnings[index] / prepared.totalPot;
      this.sumShare[index] += share;
      this.sumShareSq[index] += share * share;
      this.sumChips[index] += this.winnings[index];
      this.sumHigh[index] += this.highWinnings[index] / prepared.totalPot;
      this.sumLow[index] += this.lowWinnings[index] / prepared.totalPot;
      if (share >= 1 - 1e-12) this.winCount[index]++;
      else if (share > 0) this.tieCount[index]++;
      if (share >= 1 - 1e-12) this.scoopCount[index]++;
      if (Math.abs(share - 0.25) < 1e-9) this.quarterCount[index]++;
    }
    return true;
  }

  snapshot(): VariantPlayerEquity[] {
    const n = this.accepted || 1;
    return this.prepared.players.map((player, index) => {
      const equity = this.sumShare[index] / n;
      const variance = Math.max(0, this.sumShareSq[index] / n - equity * equity);
      const byLayer: number[] = [];
      for (let layer = 0; layer < this.prepared.layers.length; layer++) {
        byLayer.push(this.layerWinnings[index * this.prepared.layers.length + layer] / n);
      }
      return {
        id: player.id,
        label: player.label,
        equity,
        chipsEv: this.sumChips[index] / n,
        win: this.winCount[index] / n,
        tie: this.tieCount[index] / n,
        ci95: 1.96 * Math.sqrt(variance / n),
        highEquity: this.sumHigh[index] / n,
        lowEquity: this.sumLow[index] / n,
        scoop: this.scoopCount[index] / n,
        quartered: this.quarterCount[index] / n,
        byLayer,
      };
    });
  }

  result(): VariantEquityResult {
    const players = this.snapshot();
    const notes: string[] = [];
    if (this.prepared.hiLo) {
      notes.push('Hi-lo equities include high and low halves and quartering.');
    }
    if (this.startedAt > 0) {
      notes.push('Monte Carlo estimate; the 95% interval is shown per player.');
    }
    return {
      variant: this.prepared.variant,
      players,
      totalPot: this.prepared.totalPot,
      trials: this.accepted,
      seed: this.prepared.seed,
      hiLo: this.prepared.hiLo,
      notes,
    };
  }
}

export function runVariantEquity(config: VariantEquityConfig): VariantEquityResult {
  const engine = new VariantEquityEngine(config);
  while (!engine.done) engine.step(5000);
  return engine.result();
}
