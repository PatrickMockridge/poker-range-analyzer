import type { HandState, RangeSource, Replay, Street } from '../hand/types';
import { rangeSourceOf } from '../hand/actionRange';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { comboCardsOf, comboRank } from '../variant/combinadics';
import { deriveChartPrior } from '../range/priorModel';
import {
  blendSparse,
  cloneSparse,
  expandVariantRange,
  filterSparseDead,
  fromWeightMap,
  sparseMass,
} from '../variant/sparseRange';
import type { SparseBelief } from '../variant/types';
import { BUCKET } from './buckets';
import { observedChoiceOf } from './conditioning';
import { DrawFeatureCache } from './drawFeatures';
import { buildPostDrawBelief, drawCountDistribution, drawCountLikelihood } from './drawModel';
import { variantClassDeltas, type VariantClassDelta } from './omahaComposition';
import { actionLikelihood, defaultProfile, type PolicyContext, type PolicyProfile } from './policy';
import { sparseBlockerScore, sparseCardMass } from './variantBlockers';

export interface DrawComposition {
  value: number;
  medium: number;
  draw: number;
  air: number;
  mass: number;
  equivalentCombos: number;
  /** Model-implied P(draw k) for k = 0..5, weighted by the belief. */
  drawCounts: number[];
}

export interface DrawBeliefNode {
  seatId: number;
  actionId: number | null;
  street: Street;
  source: RangeSource | 'starting' | 'draw';
  prior: SparseBelief;
  posterior: SparseBelief;
  likelihood: Float32Array | null;
  compositionBefore: DrawComposition;
  compositionAfter: DrawComposition;
  kept: VariantClassDelta[];
  dropped: VariantClassDelta[];
  warnings: string[];
  drawCount?: number;
}

export interface DrawSeatBeliefTimeline {
  seatId: number;
  label: string;
  nodes: DrawBeliefNode[];
  current: SparseBelief;
  folded: boolean;
  drawCount?: number;
}

export interface DrawConditioningResult {
  seats: DrawSeatBeliefTimeline[];
  warnings: string[];
}

export interface DrawConditioningOptions {
  hand: HandState;
  replay: Replay;
  profiles?: ReadonlyMap<string, PolicyProfile>;
  featureCache?: DrawFeatureCache;
  trust?: number;
  samplesPerDraw?: number;
}

const ZERO_COMPOSITION: DrawComposition = {
  value: 0,
  medium: 0,
  draw: 0,
  air: 0,
  mass: 0,
  equivalentCombos: 0,
  drawCounts: [0, 0, 0, 0, 0, 0],
};

export function drawCompositionOf(belief: SparseBelief, cache: DrawFeatureCache): DrawComposition {
  if (belief.weights.length === 0) return { ...ZERO_COMPOSITION };
  cache.prefetch(belief.comboIds, belief.holeSize);
  const sums = { value: 0, medium: 0, draw: 0, air: 0 };
  const drawCounts = [0, 0, 0, 0, 0, 0];
  let total = 0;
  for (let i = 0; i < belief.comboIds.length; i++) {
    const weight = belief.weights[i];
    if (weight <= 0) continue;
    total += weight;
    const feature = cache.get(comboCardsOf(belief.comboIds[i], 5));
    const distribution = drawCountDistribution(feature);
    for (let count = 0; count <= 5; count++) {
      drawCounts[count] += weight * distribution[count]!;
    }
    switch (feature.bucket) {
      case BUCKET.VALUE:
        sums.value += weight;
        break;
      case BUCKET.MEDIUM:
        sums.medium += weight;
        break;
      case BUCKET.DRAW:
        sums.draw += weight;
        break;
      default:
        sums.air += weight;
    }
  }
  if (total <= 0) return { ...ZERO_COMPOSITION };
  return {
    value: sums.value / total,
    medium: sums.medium / total,
    draw: sums.draw / total,
    air: sums.air / total,
    mass: 1,
    equivalentCombos: total / 100,
    drawCounts: drawCounts.map((count) => count / total),
  };
}

function fixedDead(hand: HandState): UsedCards {
  const used = new UsedCards();
  for (const seat of hand.seats) {
    if (seat.fixedHand) for (const card of seat.fixedHand) used.add(card);
  }
  return used;
}

function seedFor(actionId: number, seatId: number): number {
  let hash = 2166136261;
  hash = Math.imul(hash ^ actionId, 16777619);
  hash = Math.imul(hash ^ seatId, 16777619);
  return hash >>> 0;
}

function knownDrawBelief(
  knownHand: readonly number[],
  discards: readonly number[],
  drawCount: number,
  dead: UsedCards,
  samples: number,
  rng: Rng,
): SparseBelief {
  const discardSet = new Set(discards);
  const keep = knownHand.filter((card) => !discardSet.has(card));
  const used = new UsedCards();
  const counts = new Map<number, number>();
  for (let sample = 0; sample < samples; sample++) {
    used.lo = dead.lo;
    used.hi = dead.hi;
    for (const card of knownHand) used.add(card);
    const final = keep.slice();
    for (let i = 0; i < drawCount; i++) {
      let card = rng.nextInt(52);
      let attempts = 0;
      while (used.has(card) && attempts++ < 200) card = rng.nextInt(52);
      if (used.has(card)) break;
      used.add(card);
      final.push(card);
    }
    if (final.length !== 5) continue;
    const id = comboRank(final);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let maxCount = 0;
  for (const count of counts.values()) if (count > maxCount) maxCount = count;
  if (maxCount === 0)
    return { holeSize: 5, comboIds: new Uint32Array(0), weights: new Float32Array(0) };
  const weights = new Map<number, number>();
  for (const [id, count] of counts) weights.set(id, (100 * count) / maxCount);
  return fromWeightMap(5, weights);
}

function exactDrawBelief(
  knownHand: readonly number[],
  discards: readonly number[],
  replacements: readonly number[],
): SparseBelief {
  const discardSet = new Set(discards);
  const final = [...knownHand.filter((card) => !discardSet.has(card)), ...replacements];
  return {
    holeSize: 5,
    comboIds: Uint32Array.of(comboRank(final)),
    weights: Float32Array.of(100),
  };
}

export function conditionDrawHand(options: DrawConditioningOptions): DrawConditioningResult {
  const { hand, replay } = options;
  const profiles = options.profiles ?? new Map<string, PolicyProfile>();
  const featureCache = options.featureCache ?? new DrawFeatureCache();
  const trust = options.trust ?? 0.8;
  const samplesPerDraw = options.samplesPerDraw ?? 2000;
  const warnings: string[] = [];
  const holeSize = 5;

  const contexts = new Map(replay.actionContexts.map((context) => [context.actionId, context]));
  const knownDead = fixedDead(hand);
  const current: SparseBelief[] = hand.seats.map((seat) => {
    if (seat.fixedHand) {
      return {
        holeSize: 5,
        comboIds: Uint32Array.of(comboRank(seat.fixedHand)),
        weights: Float32Array.of(100),
      };
    }
    if (!seat.variantRange) {
      return { holeSize: 5, comboIds: new Uint32Array(0), weights: new Float32Array(0) };
    }
    return filterSparseDead(expandVariantRange(seat.variantRange, holeSize), knownDead);
  });

  const timelines: DrawSeatBeliefTimeline[] = hand.seats.map((seat, seatId) => {
    const initial = current[seatId];
    const composition = drawCompositionOf(initial, featureCache);
    return {
      seatId,
      label: seat.label,
      folded: false,
      current: initial,
      nodes: [
        {
          seatId,
          actionId: null,
          street: 'predraw',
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
  const drawCounts = new Map<number, number>();
  const converted = new Set<number>();
  let currentStreet: Street = 'predraw';

  for (const action of hand.actions) {
    const seat = hand.seats[action.seatId];
    const timeline = timelines[action.seatId];
    if (!seat || !timeline) continue;
    const context = contexts.get(action.id);
    if (!context) continue;

    if (action.street !== currentStreet) {
      currentStreet = action.street;
      for (let seatId = 0; seatId < hand.seats.length; seatId++) {
        if (hand.seats[seatId].fixedHand) continue;
        current[seatId] = filterSparseDead(current[seatId], knownDead);
      }
    }

    const prior = current[action.seatId];
    let posterior = prior;
    let likelihood: Float32Array | null = null;
    const nodeWarnings: string[] = [];
    let source: DrawBeliefNode['source'] = rangeSourceOf(action.range);

    if (seat.fixedHand && action.kind !== 'draw') {
      source = 'carry';
      nodeWarnings.push('Known hand; the observed action does not change it');
    } else if (action.kind === 'draw' && action.draw) {
      const drawCount = action.draw.discardCount;
      drawCounts.set(action.seatId, drawCount);
      timeline.drawCount = drawCount;
      source = 'draw';
      if (!seat.fixedHand) {
        featureCache.prefetch(prior.comboIds, prior.holeSize);
        const lik = new Float32Array(prior.comboIds.length);
        for (let i = 0; i < prior.comboIds.length; i++) {
          if (prior.weights[i] <= 0) continue;
          const feature = featureCache.get(comboCardsOf(prior.comboIds[i], 5));
          lik[i] = drawCountLikelihood(feature, drawCount, 0);
        }
        posterior = blendSparse(prior, lik, trust);
        likelihood = lik;
      }
      if (seat.fixedHand && action.draw.discards && action.draw.replacements) {
        nodeWarnings.push('Known exact draw applied; the final five-card hand is pinned.');
      } else {
        nodeWarnings.push(
          'The public draw count conditions the range; hidden discards and replacements are sampled.',
        );
      }
    } else if (seat.fixedHand) {
      source = 'carry';
    } else if (action.range.kind === 'chart') {
      try {
        const derived = deriveChartPrior(
          {
            variant: 'five-card-draw',
            position: 'BTN',
            action: 'open',
            stackBb: seat.stack / Math.max(1, hand.bigBlind),
          },
          action.range.presetId,
        );
        if (!('range' in derived)) throw new Error('Unknown draw preset');
        posterior = filterSparseDead(expandVariantRange(derived.range, holeSize), knownDead);
      } catch {
        source = 'carry';
        nodeWarnings.push('Unknown draw preset; range carried');
      }
    } else if (action.range.kind === 'manual' && action.range.value.kind !== 'holdem') {
      try {
        posterior = filterSparseDead(
          expandVariantRange(action.range.value.range, holeSize),
          knownDead,
        );
      } catch {
        source = 'carry';
        nodeWarnings.push('Manual draw range is invalid; range carried');
      }
    } else if (action.range.kind === 'manual') {
      source = 'carry';
      nodeWarnings.push("Hold'em manual range in a draw hand; range carried");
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
      const potFraction =
        context.potBefore > 0
          ? action.kind === 'bet'
            ? action.amount / context.potBefore
            : action.kind === 'raise'
              ? ((action.raiseTo ?? 0) - context.currentBetBefore) / context.potBefore
              : null
          : null;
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
        const cards = comboCardsOf(prior.comboIds[i], 5);
        const feature = featureCache.get(cards);
        lik[i] = actionLikelihood(profile, feature.bucket, choice, {
          ...policyContext,
          blockerScore: sparseBlockerScore(cards, opponentMass),
          drawQuality: feature.drawQuality,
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

    let displayPosterior = posterior;
    let post: SparseBelief | null = null;
    if (action.kind === 'draw' && action.draw) {
      const drawCount = action.draw.discardCount;
      const exactKnown = !!seat.fixedHand && !!action.draw.discards && !!action.draw.replacements;
      const rng = new Rng(seedFor(action.id, action.seatId));
      if (seat.fixedHand) {
        if (action.draw.replacements && action.draw.discards) {
          post = exactDrawBelief(seat.fixedHand, action.draw.discards, action.draw.replacements);
        } else if (action.draw.discards) {
          post = knownDrawBelief(
            seat.fixedHand,
            action.draw.discards,
            drawCount,
            knownDead,
            samplesPerDraw,
            rng,
          );
        } else if (drawCount === 0) {
          post = {
            holeSize: 5,
            comboIds: Uint32Array.of(comboRank(seat.fixedHand)),
            weights: Float32Array.of(100),
          };
        } else {
          post = buildPostDrawBelief(
            {
              holeSize: 5,
              comboIds: Uint32Array.of(comboRank(seat.fixedHand)),
              weights: Float32Array.of(100),
            },
            drawCount,
            knownDead,
            samplesPerDraw,
            rng,
          );
        }
      } else {
        post = buildPostDrawBelief(posterior, drawCount, knownDead, samplesPerDraw, rng);
      }
      if (post && sparseMass(post) > 0) {
        displayPosterior = post;
        if (!exactKnown && !(seat.fixedHand && drawCount === 0)) {
          nodeWarnings.push('Post-draw posterior includes sampled replacements.');
        }
      } else {
        nodeWarnings.push('Post-draw sampling produced no hands; showing the pre-draw posterior.');
      }
    }

    const compositionBefore = drawCompositionOf(prior, featureCache);
    const compositionAfter = drawCompositionOf(displayPosterior, featureCache);
    const { kept, dropped } = variantClassDeltas(prior, displayPosterior);
    timeline.nodes.push({
      seatId: action.seatId,
      actionId: action.id,
      street: action.street,
      source,
      prior,
      posterior: displayPosterior,
      likelihood,
      compositionBefore,
      compositionAfter,
      kept,
      dropped,
      warnings: nodeWarnings,
      drawCount: action.draw?.discardCount,
    });
    current[action.seatId] = displayPosterior;

    if (post && action.draw) {
      converted.add(action.seatId);
      for (const card of action.draw.discards ?? []) knownDead.add(card);
      for (const card of action.draw.replacements ?? []) knownDead.add(card);
    }

    if (action.kind === 'fold') {
      folded.add(action.seatId);
      timeline.folded = true;
    }
  }

  // Incomplete action lines: a non-folded seat with no draw record is treated as standing pat
  // for conditioning. The draw round itself includes all-in seats; this fallback should only
  // cover a line that stops before the seat's recorded draw.
  const hadDraw = hand.actions.some((action) => action.kind === 'draw');
  if (hadDraw) {
    for (let seatId = 0; seatId < hand.seats.length; seatId++) {
      if (converted.has(seatId) || folded.has(seatId)) continue;
      const seat = hand.seats[seatId];
      if (!seat) continue;
      const rng = new Rng(seedFor(0, seatId));
      if (seat.fixedHand) {
        current[seatId] = {
          holeSize: 5,
          comboIds: Uint32Array.of(comboRank(seat.fixedHand)),
          weights: Float32Array.of(100),
        };
      } else {
        current[seatId] = buildPostDrawBelief(current[seatId], 0, knownDead, samplesPerDraw, rng);
      }
    }
  }

  for (let seatId = 0; seatId < timelines.length; seatId++) {
    if (!hand.seats[seatId].fixedHand) {
      current[seatId] = filterSparseDead(current[seatId], knownDead);
    }
    timelines[seatId].current = current[seatId];
    if (drawCounts.has(seatId)) timelines[seatId].drawCount = drawCounts.get(seatId);
  }

  if (hadDraw) {
    warnings.push(
      'Post-draw ranges are sampled from the draw model; hidden discards and replacements are assumptions.',
    );
  }
  return { seats: timelines, warnings };
}
