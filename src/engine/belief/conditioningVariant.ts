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
import { UsedCards } from '../sampling';
import { comboCardsOf, comboRank } from '../variant/combinadics';
import { deriveChartPrior } from '../range/priorModel';
import {
  blendSparse,
  cloneSparse,
  expandVariantRange,
  filterSparseDead,
  sparseMass,
} from '../variant/sparseRange';
import type { SparseBelief } from '../variant/types';
import { observedChoiceOf } from './conditioning';
import { OmahaFeatureCache } from './omahaFeatures';
import {
  omahaCompositionOf,
  variantClassDeltas,
  type OmahaComposition,
  type VariantClassDelta,
} from './omahaComposition';
import { actionLikelihood, defaultProfile, type PolicyContext, type PolicyProfile } from './policy';
import { sparseBlockerScore, sparseCardMass } from './variantBlockers';

export interface VariantBeliefNode {
  seatId: number;
  actionId: number | null;
  street: Street;
  source: RangeSource | 'starting';
  prior: SparseBelief;
  posterior: SparseBelief;
  likelihood: Float32Array | null;
  compositionBefore: OmahaComposition;
  compositionAfter: OmahaComposition;
  kept: VariantClassDelta[];
  dropped: VariantClassDelta[];
  warnings: string[];
}

export interface VariantSeatBeliefTimeline {
  seatId: number;
  label: string;
  nodes: VariantBeliefNode[];
  current: SparseBelief;
  folded: boolean;
}

export interface VariantConditioningResult {
  seats: VariantSeatBeliefTimeline[];
  warnings: string[];
}

export interface VariantConditioningOptions {
  hand: HandState;
  replay: Replay;
  profiles?: ReadonlyMap<string, PolicyProfile>;
  featureCache?: OmahaFeatureCache;
  trust?: number;
}

function deadFor(hand: HandState, street: Street): UsedCards {
  const used = new UsedCards();
  for (const card of visibleBoard(hand.board, street)) used.add(card);
  for (const seat of hand.seats) {
    if (!seat.fixedHand) continue;
    for (const card of seat.fixedHand) used.add(card);
  }
  return used;
}

function startingBelief(seatIndex: number, hand: HandState, street: Street): SparseBelief {
  const seat = hand.seats[seatIndex];
  if (seat.fixedHand) {
    return {
      holeSize: seat.fixedHand.length,
      comboIds: Uint32Array.of(comboRank(seat.fixedHand)),
      weights: Float32Array.of(100),
    };
  }
  const range = seat.variantRange;
  if (!range) return { holeSize: 0, comboIds: new Uint32Array(0), weights: new Float32Array(0) };
  const holeSize = range.variant === 'omaha-hilo' ? 4 : 5;
  const expanded = expandVariantRange(range, holeSize);
  return filterSparseDead(expanded, deadFor(hand, street));
}

function observedPotFraction(action: ActionRecord, context: ActionContext): number | null {
  if (context.potBefore <= 0) return null;
  if (action.kind === 'bet') return action.amount / context.potBefore;
  if (action.kind === 'raise') {
    return ((action.raiseTo ?? 0) - context.currentBetBefore) / context.potBefore;
  }
  return null;
}

export function conditionVariantHand(
  options: VariantConditioningOptions,
): VariantConditioningResult {
  const { hand, replay } = options;
  const profiles = options.profiles ?? new Map<string, PolicyProfile>();
  const featureCache = options.featureCache ?? new OmahaFeatureCache();
  const trust = options.trust ?? 0.8;
  const warnings: string[] = [];
  const holeSize = hand.variant === 'omaha-hilo' ? 4 : 5;

  const contexts = new Map(replay.actionContexts.map((context) => [context.actionId, context]));
  const current: SparseBelief[] = hand.seats.map((_, index) =>
    startingBelief(index, hand, 'preflop'),
  );
  const preflopBoard = visibleBoard(hand.board, 'preflop');
  const timelines: VariantSeatBeliefTimeline[] = hand.seats.map((seat, seatId) => {
    const initial = current[seatId];
    const composition = omahaCompositionOf(initial, preflopBoard, featureCache);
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

  const folded = new Set<number>();
  let currentStreet: Street = 'preflop';

  for (const action of hand.actions) {
    const seat = hand.seats[action.seatId];
    const timeline = timelines[action.seatId];
    if (!seat || !timeline) continue;
    const context = contexts.get(action.id);
    if (!context) continue;

    const board = visibleBoard(hand.board, action.street);
    if (action.street !== currentStreet) {
      currentStreet = action.street;
      const dead = deadFor(hand, action.street);
      for (let seatId = 0; seatId < hand.seats.length; seatId++) {
        if (hand.seats[seatId].fixedHand) continue;
        current[seatId] = filterSparseDead(current[seatId], dead);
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
            variant: hand.variant === 'omaha-hilo' ? 'omaha-hilo' : 'five-card-draw',
            position: 'BTN',
            action: 'open',
            stackBb: seat.stack / Math.max(1, hand.bigBlind),
          },
          action.range.presetId,
        );
        if (!('range' in derived)) throw new Error('Unknown variant preset');
        posterior = filterSparseDead(
          expandVariantRange(derived.range, holeSize),
          deadFor(hand, action.street),
        );
      } catch {
        source = 'carry';
        nodeWarnings.push('Unknown variant preset; range carried');
      }
    } else if (action.range.kind === 'manual' && action.range.value.kind !== 'holdem') {
      try {
        posterior = filterSparseDead(
          expandVariantRange(action.range.value.range, holeSize),
          deadFor(hand, action.street),
        );
      } catch {
        source = 'carry';
        nodeWarnings.push('Manual variant range is invalid; range carried');
      }
    } else if (action.range.kind === 'manual') {
      source = 'carry';
      nodeWarnings.push("Hold'em manual range in a variant hand; range carried");
    } else if (action.range.kind === 'model') {
      const profile = profiles.get(seat.profileId) ?? defaultProfile();
      const choice = observedChoiceOf(action, context);
      const opponentBeliefs: SparseBelief[] = [];
      for (let seatId = 0; seatId < hand.seats.length; seatId++) {
        if (seatId === action.seatId || folded.has(seatId)) continue;
        if (sparseMass(current[seatId]) > 0) opponentBeliefs.push(current[seatId]);
      }
      const opponentMass = opponentBeliefs.map((belief) => sparseCardMass(belief));
      const lik = new Float32Array(prior.comboIds.length);
      featureCache.prefetch(prior.comboIds, prior.holeSize, board);
      const potFraction = observedPotFraction(action, context);
      const policyContext: Omit<PolicyContext, 'blockerScore' | 'drawQuality'> = {
        street: action.street,
        facing: context.facing,
        sizeBucket: 'size' in choice ? choice.size : null,
        potFraction,
        liveOpponents: opponentBeliefs.length,
        inPosition: false,
      };
      for (let i = 0; i < prior.comboIds.length; i++) {
        if (prior.weights[i] <= 0) continue;
        const cards = comboCardsOf(prior.comboIds[i], prior.holeSize);
        const feature = featureCache.get(cards, board);
        lik[i] = actionLikelihood(profile, feature.policyBucket, choice, {
          ...policyContext,
          blockerScore: sparseBlockerScore(cards, opponentMass),
          drawQuality: Math.max(feature.highDrawQuality, feature.lowDrawQuality),
        });
      }
      posterior = blendSparse(prior, lik, trust);
      likelihood = lik;
    } else {
      source = 'carry';
    }

    if (sparseMass(prior) <= 0) nodeWarnings.push('Prior range is empty at this node');
    if (sparseMass(posterior) <= 0) {
      nodeWarnings.push('Posterior range is empty; carrying the prior instead');
      posterior = cloneSparse(prior);
    }

    const compositionBefore = omahaCompositionOf(prior, board, featureCache);
    const compositionAfter = omahaCompositionOf(posterior, board, featureCache);
    const { kept, dropped } = variantClassDeltas(prior, posterior);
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

  const finalDead = deadFor(hand, replay.street);
  for (let seatId = 0; seatId < timelines.length; seatId++) {
    if (!hand.seats[seatId].fixedHand) {
      current[seatId] = filterSparseDead(current[seatId], finalDead);
    }
    timelines[seatId].current = current[seatId];
  }

  return { seats: timelines, warnings };
}
