import { COMBO_COUNT, comboIndexOf, type Card } from '../cards';
import { visibleBoard } from '../hand/replay';
import { rangeSourceOf } from '../hand/actionRange';
import type {
  ActionContext,
  ActionRecord,
  HandState,
  RangeSource,
  Replay,
  Street,
} from '../hand/types';
import { deriveChartPrior } from '../range/priorModel';
import { UsedCards } from '../sampling';
import { BUCKET, type Bucket } from './buckets';
import {
  blendPosterior,
  classShares,
  classWeightsToComboWeights,
  filterDead,
  totalMass,
} from './comboRange';
import {
  BoardFeatureCache,
  buildBlockerTable,
  DRAW_FLAG,
  type ComboFeatureTable,
} from './features';
import {
  actionLikelihood,
  DEFAULT_PROFILES,
  defaultProfile,
  sizeBucketOfAction,
  type ObservedChoice,
  type PolicyContext,
  type PolicyProfile,
} from './policy';

export interface Composition {
  value: number;
  medium: number;
  draw: number;
  /** Alias of draw: the bucket that supplies semi-bluffs. */
  semiBluff: number;
  air: number;
  /** Share of mass that maps to a valid combo (normally 1). */
  mass: number;
  equivalentCombos: number;
}

export interface ClassDelta {
  classId: number;
  delta: number;
}

export interface BeliefNode {
  seatId: number;
  actionId: number | null;
  street: Street;
  source: RangeSource | 'starting';
  prior: Float32Array;
  posterior: Float32Array;
  likelihood: Float32Array | null;
  compositionBefore: Composition;
  compositionAfter: Composition;
  kept: ClassDelta[];
  dropped: ClassDelta[];
  warnings: string[];
}

export interface SeatBeliefTimeline {
  seatId: number;
  label: string;
  nodes: BeliefNode[];
  current: Float32Array;
  folded: boolean;
}

export interface ConditioningResult {
  seats: SeatBeliefTimeline[];
  warnings: string[];
}

export interface ConditioningOptions {
  hand: HandState;
  replay: Replay;
  profiles?: ReadonlyMap<string, PolicyProfile>;
  featureCache?: BoardFeatureCache;
  trust?: number;
}

const ZERO_COMPOSITION: Composition = {
  value: 0,
  medium: 0,
  draw: 0,
  semiBluff: 0,
  air: 0,
  mass: 0,
  equivalentCombos: 0,
};

export function compositionOf(weights: Float32Array, features: ComboFeatureTable): Composition {
  const buckets = [0, 0, 0, 0];
  let total = 0;
  for (let combo = 0; combo < COMBO_COUNT; combo++) {
    if (!features.valid[combo]) continue;
    const weight = weights[combo];
    if (weight <= 0) continue;
    total += weight;
    buckets[features.bucket[combo]] += weight;
  }
  if (total <= 0) return { ...ZERO_COMPOSITION };
  const value = buckets[BUCKET.VALUE] / total;
  const medium = buckets[BUCKET.MEDIUM] / total;
  const draw = buckets[BUCKET.DRAW] / total;
  const air = buckets[BUCKET.AIR] / total;
  return {
    value,
    medium,
    draw,
    semiBluff: draw,
    air,
    mass: 1,
    equivalentCombos: total / 100,
  };
}

function deadFor(hand: HandState, board: readonly Card[]): UsedCards {
  const used = new UsedCards();
  for (const card of board) used.add(card);
  for (const seat of hand.seats) {
    if (seat.fixedHand) {
      used.add(seat.fixedHand[0]);
      used.add(seat.fixedHand[1]);
    }
  }
  return used;
}

function drawQuality(flags: number): number {
  if (flags & (DRAW_FLAG.FLUSH | DRAW_FLAG.OESD)) return 1;
  if (flags & DRAW_FLAG.DOUBLE_GUTSHOT) return 0.75;
  if (flags & DRAW_FLAG.GUTSHOT) return 0.5;
  return 0;
}

export function observedChoiceOf(action: ActionRecord, context: ActionContext): ObservedChoice {
  if (action.kind === 'check') return { kind: 'check' };
  if (action.kind === 'fold') return { kind: 'fold' };
  if (action.kind === 'call') return { kind: 'call' };
  if (action.kind === 'bet') {
    const potFraction = context.potBefore > 0 ? action.amount / context.potBefore : null;
    return {
      kind: 'bet',
      size: sizeBucketOfAction(potFraction, action.amount === context.stackBefore),
    };
  }
  const raiseTo = action.raiseTo ?? 0;
  const chips = raiseTo - context.committedStreetBefore;
  const potFraction =
    context.potBefore > 0 ? (raiseTo - context.currentBetBefore) / context.potBefore : null;
  return {
    kind: 'raise',
    size: sizeBucketOfAction(potFraction, chips === context.stackBefore),
  };
}

function classDeltas(
  prior: Float32Array,
  posterior: Float32Array,
): { kept: ClassDelta[]; dropped: ClassDelta[] } {
  const before = classShares(prior);
  const after = classShares(posterior);
  const deltas: ClassDelta[] = [];
  for (let classId = 0; classId < before.length; classId++) {
    const delta = after[classId] - before[classId];
    if (Math.abs(delta) > 1e-6) deltas.push({ classId, delta });
  }
  const kept = deltas
    .filter((entry) => entry.delta > 0)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 5);
  const dropped = deltas
    .filter((entry) => entry.delta < 0)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 5);
  return { kept, dropped };
}

export function conditionHand(options: ConditioningOptions): ConditioningResult {
  const { hand, replay } = options;
  const profiles = options.profiles ?? DEFAULT_PROFILES;
  const featureCache = options.featureCache ?? new BoardFeatureCache();
  const trust = options.trust ?? 0.8;
  const warnings: string[] = [];

  const deadPreflop = deadFor(hand, visibleBoard(hand.board, 'preflop'));
  const current: Float32Array[] = hand.seats.map((seat) => {
    if (seat.fixedHand) {
      const weights = new Float32Array(COMBO_COUNT);
      weights[comboIndexOf(seat.fixedHand[0], seat.fixedHand[1])] = 100;
      return weights;
    }
    return classWeightsToComboWeights(seat.startingRange, deadPreflop);
  });

  const preflopFeatures = featureCache.get([]);
  const timelines: SeatBeliefTimeline[] = hand.seats.map((seat, seatId) => {
    const initial = current[seatId];
    const composition = compositionOf(initial, preflopFeatures);
    return {
      seatId,
      label: seat.label,
      folded: false,
      current: initial,
      nodes: [
        {
          seatId,
          actionId: null,
          street: 'preflop',
          source: 'starting',
          prior: initial,
          posterior: initial,
          likelihood: null,
          compositionBefore: composition,
          compositionAfter: composition,
          kept: [],
          dropped: [],
          warnings: seat.fixedHand ? ['Known hand; actions do not change it'] : [],
        },
      ],
    };
  });

  const contexts = new Map(replay.actionContexts.map((context) => [context.actionId, context]));
  const folded = new Set<number>();
  let currentStreet: Street = 'preflop';

  for (const action of hand.actions) {
    const seat = hand.seats[action.seatId];
    const timeline = timelines[action.seatId];
    if (!seat || !timeline) continue;
    const context = contexts.get(action.id);
    if (!context) continue;

    const features = featureCache.get(visibleBoard(hand.board, action.street));
    if (action.street !== currentStreet) {
      currentStreet = action.street;
      const dead = deadFor(hand, visibleBoard(hand.board, action.street));
      for (let seatId = 0; seatId < hand.seats.length; seatId++) {
        if (hand.seats[seatId].fixedHand) continue;
        current[seatId] = filterDead(current[seatId], dead);
      }
    }

    const prior = current[action.seatId];
    let posterior = prior;
    let likelihood: Float32Array | null = null;
    const nodeWarnings: string[] = [];
    let source: RangeSource | 'starting' = rangeSourceOf(action.range);

    if (seat.fixedHand) {
      source = 'carry';
      nodeWarnings.push('Known hand; the observed action does not change it');
    } else if (action.range.kind === 'chart') {
      try {
        const derived = deriveChartPrior(
          {
            variant: 'holdem',
            position: 'BTN',
            action: 'open',
            stackBb: seat.stack / Math.max(1, hand.bigBlind),
          },
          action.range.presetId,
        );
        if (!('weights' in derived)) throw new Error('Unknown preset');
        posterior = classWeightsToComboWeights(
          derived.weights,
          deadFor(hand, visibleBoard(hand.board, action.street)),
        );
      } catch {
        source = 'carry';
        nodeWarnings.push('Unknown preset; range carried');
      }
    } else if (action.range.kind === 'manual' && action.range.value.kind === 'holdem') {
      const manual = action.range.value.combos;
      if (manual.length === COMBO_COUNT) {
        posterior = filterDead(manual, deadFor(hand, visibleBoard(hand.board, action.street)));
      } else {
        source = 'carry';
        nodeWarnings.push('Manual range has the wrong length; range carried');
      }
    } else if (action.range.kind === 'manual') {
      source = 'carry';
      nodeWarnings.push("Variant manual range in a Hold'em hand; range carried");
    } else if (action.range.kind === 'model') {
      const profile = profiles.get(seat.profileId) ?? defaultProfile();
      const choice = observedChoiceOf(action, context);
      const opponentBeliefs: Float32Array[] = [];
      for (let seatId = 0; seatId < hand.seats.length; seatId++) {
        if (seatId === action.seatId || folded.has(seatId)) continue;
        if (totalMass(current[seatId]) > 0) opponentBeliefs.push(current[seatId]);
      }
      const blockers = buildBlockerTable(opponentBeliefs, features);
      const lik = new Float32Array(COMBO_COUNT);
      const potFraction =
        context.potBefore > 0
          ? action.kind === 'bet'
            ? action.amount / context.potBefore
            : action.kind === 'raise'
              ? ((action.raiseTo ?? 0) - context.currentBetBefore) / context.potBefore
              : null
          : null;
      const policyContextBase: Omit<PolicyContext, 'blockerScore' | 'drawQuality'> = {
        street: action.street,
        facing: context.facing,
        sizeBucket: 'size' in choice ? choice.size : null,
        potFraction,
        liveOpponents: opponentBeliefs.length,
        inPosition: false,
      };
      for (let combo = 0; combo < COMBO_COUNT; combo++) {
        if (prior[combo] <= 0 || !features.valid[combo]) continue;
        const bucket = features.bucket[combo] as Bucket;
        lik[combo] = actionLikelihood(profile, bucket, choice, {
          ...policyContextBase,
          blockerScore: blockers.vsOpponent[combo],
          drawQuality: drawQuality(features.drawFlags[combo]),
        });
      }
      const blend = blendPosterior(prior, lik, trust);
      posterior = blend.weights;
      likelihood = lik;
      if (blend.warning) nodeWarnings.push(blend.warning);
    } else {
      source = 'carry';
    }

    if (totalMass(prior) <= 0) nodeWarnings.push('Prior range is empty at this node');
    if (totalMass(posterior) <= 0) {
      nodeWarnings.push('Posterior range is empty; carrying the prior instead');
      posterior = prior;
    }

    const compositionBefore = compositionOf(prior, features);
    const compositionAfter = compositionOf(posterior, features);
    const { kept, dropped } = classDeltas(prior, posterior);
    timeline.nodes.push({
      seatId: action.seatId,
      actionId: action.id,
      street: action.street,
      source,
      prior,
      posterior,
      likelihood,
      compositionBefore,
      compositionAfter,
      kept,
      dropped,
      warnings: nodeWarnings,
    });
    current[action.seatId] = posterior;

    if (action.kind === 'fold') {
      folded.add(action.seatId);
      timeline.folded = true;
    }
  }

  // The current street's board is public even for seats that have not acted on
  // it yet, so always expose board-filtered current beliefs. Equity and EV
  // sampling would reject these combos anyway; filtering keeps displays honest.
  const finalDead = deadFor(hand, visibleBoard(hand.board, replay.street));
  for (let seatId = 0; seatId < timelines.length; seatId++) {
    if (!hand.seats[seatId].fixedHand) {
      current[seatId] = filterDead(current[seatId], finalDead);
    }
    timelines[seatId].current = current[seatId];
  }

  return { seats: timelines, warnings };
}
