import { describe, expect, it } from 'vitest';
import { BoardFeatureCache } from '../../engine/belief/features';
import { DrawFeatureCache } from '../../engine/belief/drawFeatures';
import { OmahaFeatureCache } from '../../engine/belief/omahaFeatures';
import { Rng } from '../../engine/rng';
import { createDefaultTableConfig, defaultSeatConfig } from '../defaults';
import { appendAction, currentActor, deriveReplay, settleHand, startHand } from '../machine';
import type { SimHand, SimSeatRuntime, SimTableConfig } from '../types';
import { difficultyConfig } from './difficulty';
import { buildCandidates } from './sizes';
import { ownStrength } from './strength';
import { decideNpc, npcInputFor } from './decide';

function caches() {
  return {
    features: new BoardFeatureCache(),
    omaha: new OmahaFeatureCache(),
    draw: new DrawFeatureCache(),
  };
}

function makeTable(
  variant: SimTableConfig['variant'],
  seatCount: number,
  difficulty: SimTableConfig['seats'][number]['difficulty'] = 'beginner',
  overrides: Partial<SimTableConfig> = {},
): SimTableConfig {
  const base = createDefaultTableConfig(seatCount);
  return {
    ...base,
    variant,
    betting:
      variant === 'omaha-hilo'
        ? 'pot-limit'
        : variant === 'five-card-draw'
          ? 'fixed-limit'
          : 'no-limit',
    heroSeatId: null,
    autoPlayHero: true,
    seats: Array.from({ length: seatCount }, (_, index) => ({
      ...defaultSeatConfig(index, null),
      difficulty,
    })),
    ...overrides,
  };
}

function runtimeSeats(table: SimTableConfig, stacks?: number[]): SimSeatRuntime[] {
  return table.seats.map((seat, id) => ({
    ...seat,
    id,
    stack: stacks?.[id] ?? seat.startingStack,
  }));
}

function policyHand(
  hand: SimHand,
  seatId: number,
  seed: number,
  precision: SimTableConfig['precision'] = 'fast',
) {
  const { replay, errors } = deriveReplay(hand);
  expect(errors).toEqual([]);
  const input = npcInputFor(hand, replay, seatId, caches(), new Rng(seed), seed, precision);
  return { replay, input, choice: decideNpc(input) };
}

function playWithPolicy(hand: SimHand): SimHand {
  let current = hand;
  for (let step = 0; step < 200; step++) {
    if (current.phase === 'complete') {
      return { ...current, result: settleHand(current) };
    }
    if (current.phase === 'all-in-runout') {
      return { ...current, phase: 'complete', result: settleHand(current) };
    }
    const { replay } = deriveReplay(current);
    const actor = currentActor(current, replay);
    if (actor === null) throw new Error('No actor');
    const choice = policyHand(current, actor, 1000 + step).choice;
    const next = appendAction(current, choice);
    if (!next.ok) throw next.error;
    current = next.hand;
  }
  throw new Error('Hand did not finish');
}

describe('simulator policy', () => {
  it('tiers difficulty information and noise', () => {
    const beginner = difficultyConfig('beginner', 'standard');
    const pro = difficultyConfig('pro', 'standard');
    expect(beginner.equityTrials).toBe(0);
    expect(beginner.candidateEv).toBe(false);
    expect(pro.equityTrials).toBeGreaterThan(0);
    expect(pro.candidateEv).toBe(true);
    expect(pro.noise).toBeLessThan(beginner.noise);
    expect(pro.sizeChoices).toBeGreaterThan(beginner.sizeChoices);
  });

  it('auto-plays complete hands in every format without illegal actions', () => {
    for (const variant of ['holdem', 'omaha-hilo', 'five-card-draw'] as const) {
      const table = makeTable(variant, variant === 'five-card-draw' ? 5 : 4, 'beginner', {
        seed: 404,
      });
      const hand = startHand(table, runtimeSeats(table), 0, 1);
      const finished = playWithPolicy(hand);
      expect(finished.result).not.toBeNull();
      expect(['fold', 'showdown']).toContain(finished.result?.reason);
      expect(finished.result?.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(
        finished.seats.reduce((sum, seat) => sum + seat.stack, 0),
      );
    }
  });

  it('makes loose-aggressive seats more aggressive than passive seats', () => {
    const table = makeTable('holdem', 4, 'intermediate', { seed: 909 });
    const base = startHand(table, runtimeSeats(table), 0, 1);
    const { replay } = deriveReplay(base);
    const actor = currentActor(base, replay);
    expect(actor).not.toBeNull();
    if (actor === null) return;
    const lagHand: SimHand = {
      ...base,
      seats: base.seats.map((seat) => (seat.id === actor ? { ...seat, style: 'lag' } : seat)),
    };
    const passiveHand: SimHand = {
      ...base,
      seats: base.seats.map((seat) => (seat.id === actor ? { ...seat, style: 'passive' } : seat)),
    };
    let lagAggression = 0;
    let passiveAggression = 0;
    for (let seed = 1; seed <= 160; seed++) {
      const lag = policyHand(lagHand, actor, seed).choice;
      const passive = policyHand(passiveHand, actor, seed).choice;
      if (lag.kind === 'bet' || lag.kind === 'raise') lagAggression++;
      if (passive.kind === 'bet' || passive.kind === 'raise') passiveAggression++;
    }
    expect(lagAggression).toBeGreaterThan(passiveAggression);
  });

  it('does not read hidden opponent cards or undealt board cards', () => {
    const table = makeTable('holdem', 3, 'advanced', { seed: 12345 });
    const base = startHand(table, runtimeSeats(table), 0, 1);
    const { replay } = deriveReplay(base);
    const actor = currentActor(base, replay);
    expect(actor).not.toBeNull();
    if (actor === null) return;
    const spare = base.deal.deck.slice(base.deal.cursor);
    expect(spare.length).toBeGreaterThanOrEqual(9);
    let next = 0;
    const alternativeHoles = base.deal.holeCards.map((cards, id) =>
      id === actor ? cards.slice() : [spare[next++], spare[next++]],
    );
    const alternative: SimHand = {
      ...base,
      deal: {
        ...base.deal,
        holeCards: alternativeHoles,
        board: {
          flop: [spare[next], spare[next + 1], spare[next + 2]],
          turn: spare[next + 3],
          river: spare[next + 4],
        },
      },
      currentHoleCards: alternativeHoles.map((cards) => cards.slice()),
    };
    expect(deriveReplay(alternative).errors).toEqual([]);
    const first = policyHand(base, actor, 77, 'standard').choice;
    const second = policyHand(alternative, actor, 77, 'standard').choice;
    expect(second).toEqual(first);
  });

  it('picks legal draw discards from the acting hand', () => {
    const table = makeTable('five-card-draw', 2, 'beginner', { seed: 55 });
    const hand = startHand(table, runtimeSeats(table, [10, 20]), 0, 1);
    const { replay } = deriveReplay(hand);
    const actor = currentActor(hand, replay);
    expect(actor).not.toBeNull();
    if (actor === null) return;
    const input = npcInputFor(hand, replay, actor, caches(), new Rng(9), 9, 'fast');
    const choice = decideNpc(input);
    expect(choice.kind).toBe('draw');
    if (choice.kind !== 'draw') return;
    expect(choice.discards.length).toBeLessThanOrEqual(5);
    expect(new Set(choice.discards).size).toBe(choice.discards.length);
    expect(choice.discards.every((card) => hand.currentHoleCards[actor].includes(card))).toBe(true);
  });

  it('lets pro seats act legally in every format', () => {
    const holdem = makeTable('holdem', 3, 'pro', { seed: 202 });
    const holdemHand = startHand(holdem, runtimeSeats(holdem), 0, 1);
    const holdemReplay = deriveReplay(holdemHand).replay;
    const holdemActor = currentActor(holdemHand, holdemReplay);
    expect(holdemActor).not.toBeNull();
    if (holdemActor !== null) {
      const choice = policyHand(holdemHand, holdemActor, 8, 'fast').choice;
      expect(appendAction(holdemHand, choice).ok).toBe(true);
    }

    const omaha = makeTable('omaha-hilo', 3, 'pro', { seed: 203 });
    const omahaHand = startHand(omaha, runtimeSeats(omaha), 0, 1);
    const omahaReplay = deriveReplay(omahaHand).replay;
    const omahaActor = currentActor(omahaHand, omahaReplay);
    expect(omahaActor).not.toBeNull();
    if (omahaActor !== null) {
      const choice = policyHand(omahaHand, omahaActor, 8, 'fast').choice;
      expect(appendAction(omahaHand, choice).ok).toBe(true);
    }

    const draw = makeTable('five-card-draw', 2, 'pro', { seed: 204 });
    const drawHand = startHand(draw, runtimeSeats(draw, [10, 20]), 0, 1);
    const drawReplay = deriveReplay(drawHand).replay;
    const drawActor = currentActor(drawHand, drawReplay);
    expect(drawActor).not.toBeNull();
    if (drawActor !== null) {
      const choice = policyHand(drawHand, drawActor, 8, 'fast').choice;
      expect(choice.kind).toBe('draw');
      expect(appendAction(drawHand, choice).ok).toBe(true);
    }
  });

  it("auto-plays a pro Hold'em hand end to end", () => {
    const table = makeTable('holdem', 3, 'pro', { seed: 606 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const finished = playWithPolicy(hand);
    expect(finished.result).not.toBeNull();
    expect(finished.result?.finalStacks.reduce((sum, stack) => sum + stack, 0)).toBe(3000);
  });

  it('builds preflop open sizes in big-blind multiples', () => {
    const table = makeTable('holdem', 6, 'intermediate', { seed: 321 });
    const hand = startHand(table, runtimeSeats(table), 0, 1);
    const { replay } = deriveReplay(hand);
    const actor = currentActor(hand, replay);
    expect(actor).not.toBeNull();
    if (actor === null) return;
    const input = npcInputFor(hand, replay, actor, caches(), new Rng(1), 1, 'fast');
    const bucket = ownStrength(input).bucket;
    const candidates = buildCandidates(input, bucket, 5);
    const raises = candidates.filter((candidate) => candidate.choice.kind === 'raise');
    expect(raises.length).toBeGreaterThan(0);
    expect(
      raises.some(
        (candidate) =>
          candidate.choice.kind === 'raise' &&
          candidate.choice.raiseTo >= 2.5 * input.view.bigBlind &&
          candidate.choice.raiseTo <= 5 * input.view.bigBlind,
      ),
    ).toBe(true);
  });
});
