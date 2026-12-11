import type { Bucket } from '../../engine/belief/buckets';
import { effectiveBetFrequency, profileById, type PolicyContext } from '../../engine/belief/policy';
import { replayHand } from '../../engine/hand/replay';
import { Rng } from '../../engine/rng';
import type { SimHand } from '../types';
import type { Replay } from '../../engine/hand/types';
import {
  legalActionsAtNode,
  logicalStreet,
  publicViewFor,
  toHandState,
  visibleBoardFor,
} from '../machine';
import { difficultyConfig } from './difficulty';
import { decideDraw } from './draw';
import { candidateKey, estimateCandidateEv, estimateEquity } from './equity';
import { blockerScore, buildOpponentBeliefs } from './beliefs';
import { ownStrength, type OwnStrength } from './strength';
import { buildCandidates, priorForCandidate, type PolicyCandidate } from './sizes';
import type { BeliefSet, NpcInput, SimEngineContext, SimPublicView } from './types';
import type { SimChoice, SimPrecision } from '../types';

function weightedPick<T>(rng: Rng, items: readonly T[], weights: readonly number[]): T {
  let total = 0;
  for (const weight of weights) total += Math.max(0, weight);
  if (total <= 0) return items[rng.nextInt(items.length)];
  let roll = rng.next() * total;
  for (let index = 0; index < items.length; index++) {
    roll -= Math.max(0, weights[index]);
    if (roll <= 0) return items[index];
  }
  return items[items.length - 1];
}

function fallbackChoice(input: NpcInput): SimChoice {
  const has = (kind: string): boolean => input.legal.some((action) => action.kind === kind);
  if (has('check')) return { kind: 'check' };
  const call = input.legal.find((action) => action.kind === 'call');
  if (call && call.kind === 'call') return { kind: 'call', amount: call.amount };
  if (has('draw')) return { kind: 'draw', discards: [] };
  if (has('fold')) return { kind: 'fold' };
  const bet = input.legal.find((action) => action.kind === 'bet');
  if (bet && bet.kind === 'bet') return { kind: 'bet', amount: bet.min };
  const raise = input.legal.find((action) => action.kind === 'raise');
  if (raise && raise.kind === 'raise') return { kind: 'raise', raiseTo: raise.minRaiseTo };
  return { kind: 'fold' };
}

function facingOf(input: NpcInput): PolicyContext['facing'] {
  const actor = input.view.seats[input.seatId];
  const toCall = input.view.currentBet - actor.committedStreet;
  if (toCall <= 0) return 'none';
  const allInBet = input.view.seats.some(
    (seat) =>
      !seat.folded &&
      seat.id !== input.seatId &&
      seat.allIn &&
      seat.committedStreet === input.view.currentBet,
  );
  return allInBet ? 'allin' : 'bet';
}

function contextFor(
  input: NpcInput,
  strength: OwnStrength,
  blocker: number,
  candidate: PolicyCandidate | null,
): PolicyContext {
  return {
    street: input.view.street,
    facing: facingOf(input),
    sizeBucket: candidate?.size ?? null,
    potFraction: candidate?.potFraction ?? null,
    liveOpponents: input.view.seats.filter((seat) => !seat.folded && seat.id !== input.seatId)
      .length,
    inPosition: false,
    blockerScore: blocker,
    drawQuality: strength.drawQuality,
  };
}

function proxyEquity(strength: OwnStrength, liveOpponents: number): number {
  const scale = 1 + 0.35 * Math.max(0, liveOpponents - 1);
  return Math.max(0.02, Math.min(0.98, strength.percentile / scale));
}

function foldEquityEstimate(input: NpcInput, beliefs: BeliefSet | null, bucket: Bucket): number {
  if (!beliefs) {
    return Math.max(0, Math.min(0.9, input.profile.facingFreq[bucket].fold * 0.6));
  }
  const byId = new Map(beliefs.opponents.map((opponent) => [opponent.seatId, opponent]));
  let total = 0;
  let count = 0;
  for (const seat of input.view.seats) {
    if (seat.folded || seat.id === input.seatId) continue;
    const opponent = byId.get(seat.id);
    if (!opponent) continue;
    const profile = profileById(seat.profileId);
    let fold = 0;
    for (let index = 0; index < 4; index++) {
      fold += opponent.shares[index] * profile.facingFreq[index as Bucket].fold;
    }
    total += fold;
    count++;
  }
  if (count === 0) return 0;
  return Math.max(0, Math.min(0.9, total / count));
}

function formulaEv(
  input: NpcInput,
  candidate: PolicyCandidate,
  equity: number,
  foldEquity: number,
): number {
  const pot = input.view.pot;
  const actor = input.view.seats[input.seatId];
  switch (candidate.choice.kind) {
    case 'fold':
      return 0;
    case 'check':
      return equity * pot;
    case 'call':
      return equity * (pot + candidate.choice.amount) - candidate.choice.amount;
    case 'bet': {
      const chips = candidate.choice.amount;
      return foldEquity * pot + (1 - foldEquity) * (equity * (pot + 2 * chips) - chips);
    }
    case 'raise': {
      const chips = Math.max(0, candidate.choice.raiseTo - actor.committedStreet);
      return foldEquity * pot + (1 - foldEquity) * (equity * (pot + 2 * chips) - chips);
    }
    case 'draw':
      return 0;
  }
}

function withdrawOuts(
  input: NpcInput,
  candidates: PolicyCandidate[],
  weights: number[],
  strength: OwnStrength,
): number[] {
  const call = candidates.findIndex((candidate) => candidate.choice.kind === 'call');
  if (call < 0 || weights[call] <= 0) return weights;
  const choice = candidates[call].choice;
  if (choice.kind !== 'call') return weights;
  const required = choice.amount / Math.max(1, input.view.pot + choice.amount);
  const live = input.view.seats.filter((seat) => !seat.folded && seat.id !== input.seatId).length;
  const proxy = proxyEquity(strength, live);
  const next = weights.slice();
  if (proxy < required) {
    const strengthGap = required - proxy;
    for (let index = 0; index < candidates.length; index++) {
      if (candidates[index].choice.kind === 'call')
        next[index] *= Math.max(0.1, 1 - 3 * strengthGap);
      if (candidates[index].choice.kind === 'fold') next[index] *= 1 + 3 * strengthGap;
    }
  } else {
    const edge = proxy - required;
    for (let index = 0; index < candidates.length; index++) {
      if (candidates[index].choice.kind === 'call') next[index] *= 1 + 2 * edge;
      if (candidates[index].choice.kind === 'fold') next[index] *= Math.max(0.1, 1 - 2 * edge);
    }
  }
  return next;
}

/**
 * Assemble the policy input for one NPC decision at the current node.
 *
 * Design: builds the view from public replay plus the acting seat's cards, then hands in a seeded
 * RNG and precision tier so the same node reduces to the same input; hidden opponent cards are
 * never read.
 *
 * @spec S-DET, S-REDUCE
 */
export function npcInputFor(
  hand: SimHand,
  replay: Replay,
  seatId: number,
  caches: SimEngineContext,
  rng: Rng,
  equitySeed: number,
  precision: SimPrecision,
): NpcInput {
  const street = logicalStreet(hand, replay);
  const publicHand = toHandState(hand, publicViewFor(seatId));
  const publicReplay = replayHand(publicHand).replay;
  const view: SimPublicView = {
    variant: hand.table.variant,
    street,
    board: visibleBoardFor(hand, street),
    pot: publicReplay.grossPot,
    potLayers: publicReplay.pot.layers,
    currentBet: street === publicReplay.street ? publicReplay.currentBet : 0,
    minRaise: street === publicReplay.street ? publicReplay.minRaise : hand.table.bigBlind,
    buttonSeatId: hand.buttonSeatId,
    smallBlind: hand.table.smallBlind,
    bigBlind: hand.table.bigBlind,
    ante: hand.table.ante,
    seats: publicReplay.seats.map((seat) => ({
      id: seat.id,
      label: seat.label,
      position: hand.seats[seat.id].position,
      stack: seat.stack,
      committedStreet: street === publicReplay.street ? seat.committedStreet : 0,
      committedTotal: seat.committedTotal,
      folded: seat.folded,
      allIn: seat.allIn,
      profileId: hand.seats[seat.id].style,
      startingRange: hand.seats[seat.id].startingRange,
      variantRange: hand.seats[seat.id].variantRange,
    })),
    actions: hand.actions,
  };
  return {
    seatId,
    ownHole: hand.currentHoleCards[seatId],
    ownInitialHole: hand.deal.holeCards[seatId],
    difficulty: hand.seats[seatId].difficulty,
    style: hand.seats[seatId].style,
    profile: profileById(hand.seats[seatId].style),
    legal: legalActionsAtNode(hand, replay, seatId),
    view,
    publicHand,
    publicReplay,
    rng,
    equitySeed,
    caches,
    trust: hand.table.trust,
    drawSamples: 200,
    precision,
  };
}

/**
 * Choose one legal action for the acting seat from public information.
 *
 * Design: sampling uses only the seeded RNG carried in the input, so replaying a seed and node
 * yields the same choice; candidate weights are a pure reduction over public views and
 * conditioned beliefs, never hidden opponent cards.
 *
 * @spec S-DET, S-REDUCE
 */
export function decideNpc(input: NpcInput): SimChoice {
  if (input.view.street === 'draw') return decideDraw(input, input.difficulty);
  if (input.legal.length === 0) return fallbackChoice(input);
  const config = difficultyConfig(input.difficulty, input.precision);
  const effective: NpcInput = { ...input, drawSamples: config.drawSamples };
  const strength = ownStrength(effective);
  const beliefs = buildOpponentBeliefs(effective, config.beliefMode);
  const blocker = blockerScore(effective, beliefs);
  const candidates = buildCandidates(effective, strength.bucket, config.sizeChoices);
  if (candidates.length === 0) return fallbackChoice(effective);

  const baseContext = contextFor(effective, strength, blocker, null);
  const betFrequency = effectiveBetFrequency(effective.profile, strength.bucket, baseContext);
  let weights = candidates.map((candidate) =>
    priorForCandidate(effective, candidate, strength.bucket, betFrequency),
  );

  if (config.potOdds) {
    weights = withdrawOuts(effective, candidates, weights, strength);
  }

  if (config.beliefMode === 'none') {
    if (effective.rng.next() < config.noise) {
      return candidates[effective.rng.nextInt(candidates.length)].choice;
    }
    return weightedPick(effective.rng, candidates, weights).choice;
  }

  const liveOpponents = effective.view.seats.filter(
    (seat) => !seat.folded && seat.id !== effective.seatId,
  ).length;
  const equit =
    estimateEquity(effective, beliefs, config.equityTrials) ?? proxyEquity(strength, liveOpponents);
  const foldEquity = foldEquityEstimate(effective, beliefs, strength.bucket);
  const evEstimates = config.candidateEv
    ? estimateCandidateEv(
        effective,
        beliefs,
        candidates.map((candidate) => candidate.choice),
        Math.max(200, Math.round(config.equityTrials * 1.5)),
      )
    : null;
  const scale = Math.max(1, effective.view.pot);
  const scores = candidates.map((candidate, index) => {
    const estimate = evEstimates?.get(candidateKey(candidate.choice));
    const ev = estimate?.ev ?? formulaEv(effective, candidate, equit, foldEquity);
    const prior = Math.max(1e-6, weights[index]);
    return ev / scale + 0.15 * Math.log(prior);
  });

  if (effective.rng.next() < config.noise) {
    return weightedPick(effective.rng, candidates, weights).choice;
  }
  let best = 0;
  for (let index = 1; index < scores.length; index++) {
    if (scores[index] > scores[best]) best = index;
  }
  return candidates[best].choice;
}
