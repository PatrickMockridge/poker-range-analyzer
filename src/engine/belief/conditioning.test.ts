import { describe, expect, it } from 'vitest';
import { comboIndexOf, parseCard, parseCards } from '../cards';
import { replayHand } from '../hand/replay';
import type { ActionKind, ActionRecord, BoardState, HandState, Seat, Street } from '../hand/types';
import { parseRange } from '../notation';
import { emptyRange } from '../range';
import { BUCKET } from './buckets';
import { classShares, classWeightsToComboWeights } from './comboRange';
import { conditionHand } from './conditioning';

const RANGE = '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,ATo+,KJo+';

const seat = (
  id: number,
  label: string,
  range: string,
  profileId = 'balanced',
  fixedHand?: [number, number],
): Seat => ({
  id,
  label,
  stack: 1000,
  startingRange: fixedHand ? emptyRange() : parseRange(range).weights,
  profileId,
  fixedHand,
});

let nextActionId = 1;
const act = (
  street: Street,
  seatId: number,
  kind: ActionKind,
  fields: Partial<ActionRecord> = {},
): ActionRecord => ({
  id: nextActionId++,
  street,
  seatId,
  kind,
  amount: 0,
  range: { kind: 'carry' },
  ...fields,
});

const makeHand = (
  seats: Seat[],
  actions: ActionRecord[],
  board: Partial<BoardState> = {},
): HandState => ({
  seats,
  buttonSeatId: 0,
  smallBlind: 10,
  bigBlind: 20,
  ante: 0,
  board: { flop: [], turn: null, river: null, ...board },
  actions,
});

const flopBoard = { flop: parseCards('Ks 7h 2c'), turn: null, river: null };

function condition(hand: HandState) {
  const { replay, errors } = replayHand(hand);
  expect(errors).toEqual([]);
  return conditionHand({ hand, replay, trust: 1 });
}

describe('action conditioning', () => {
  it('narrows a flop bet toward value and away from air', () => {
    const hand = makeHand(
      [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)],
      [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'bet', {
          amount: 30,
          range: { kind: 'model' },
        }),
      ],
      flopBoard,
    );
    const result = condition(hand);
    const opponent = result.seats[1];
    const node = opponent.nodes[2];
    expect(node.source).toBe('model');
    expect(node.likelihood).not.toBeNull();
    expect(node.compositionAfter.value).toBeGreaterThan(node.compositionBefore.value);
    expect(node.compositionAfter.air).toBeLessThan(node.compositionBefore.air);
    const composition = node.compositionAfter;
    expect(composition.value + composition.medium + composition.draw + composition.air).toBeCloseTo(
      1,
      9,
    );
  });

  it('keeps more air in a checking range than a betting range', () => {
    const base = [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)];
    const preflop = [act('preflop', 0, 'call', { amount: 10 }), act('preflop', 1, 'check')];
    const betHand = makeHand(
      base,
      [...preflop, act('flop', 1, 'bet', { amount: 30, range: { kind: 'model' } })],
      flopBoard,
    );
    const checkHand = makeHand(
      base,
      [...preflop, act('flop', 1, 'check', { range: { kind: 'model' } })],
      flopBoard,
    );
    const bet = condition(betHand).seats[1].nodes[2].compositionAfter;
    const check = condition(checkHand).seats[1].nodes[2].compositionAfter;
    expect(check.air).toBeGreaterThan(bet.air);
    expect(check.value).toBeLessThan(bet.value);
  });

  it('filters newly visible board cards at street boundaries', () => {
    const hand = makeHand(
      [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)],
      [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'bet', { amount: 30, range: { kind: 'model' } }),
        act('flop', 0, 'call', { amount: 30 }),
        act('turn', 1, 'check', { range: { kind: 'model' } }),
      ],
      { ...flopBoard, turn: parseCard('5d') },
    );
    const opponent = condition(hand).seats[1];
    const flopNode = opponent.nodes[2];
    const turnNode = opponent.nodes[3];
    expect(flopNode.prior[comboIndexOf(parseCard('Ks'), parseCard('Kc'))]).toBe(0);
    expect(turnNode.prior[comboIndexOf(parseCard('5d'), parseCard('5c'))]).toBe(0);
    expect(flopNode.prior[comboIndexOf(parseCard('Kc'), parseCard('Kd'))]).toBeGreaterThan(0);
  });

  it('replaces the range with a manual override', () => {
    const manual = classWeightsToComboWeights(parseRange('AA').weights);
    const hand = makeHand(
      [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)],
      [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'bet', {
          amount: 30,
          range: { kind: 'manual', value: { kind: 'holdem', combos: manual } },
        }),
      ],
      flopBoard,
    );
    const node = condition(hand).seats[1].nodes[2];
    expect(node.source).toBe('manual');
    const shares = classShares(node.posterior);
    const aaClass = classIdOf('AA');
    expect(shares[aaClass]).toBeCloseTo(1, 5);
  });

  it('derives a frequency-weighted range from the chart support', () => {
    const hand = makeHand(
      [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)],
      [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'bet', {
          amount: 30,
          range: { kind: 'chart', presetId: 'UTG_open' },
        }),
      ],
      flopBoard,
    );
    const node = condition(hand).seats[1].nodes[2];
    expect(node.source).toBe('preset');
    const shares = classShares(node.posterior);
    expect(shares[classIdOf('AA')]).toBeGreaterThan(0);
    expect(node.compositionAfter.equivalentCombos).toBeGreaterThan(0);
    const positive = new Set<number>();
    for (let index = 0; index < node.posterior.length; index++) {
      const weight = node.posterior[index]!;
      if (weight > 0) positive.add(Math.round(weight * 1000));
    }
    expect(positive.size).toBeGreaterThan(2);
  });

  it('carries ranges unchanged when the source is carry', () => {
    const hand = makeHand(
      [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)],
      [act('preflop', 0, 'call', { amount: 10 }), act('preflop', 1, 'check')],
      flopBoard,
    );
    const node = condition(hand).seats[1].nodes[1];
    expect(node.source).toBe('carry');
    expect(node.likelihood).toBeNull();
    expect(node.compositionAfter.value).toBeCloseTo(node.compositionBefore.value, 9);
  });

  it('records the fold-conditioned range and marks the seat folded', () => {
    const hand = makeHand(
      [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)],
      [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'bet', { amount: 30, range: { kind: 'model' } }),
        act('flop', 0, 'fold', { range: { kind: 'model' } }),
      ],
      flopBoard,
    );
    const you = condition(hand).seats[0];
    expect(you.folded).toBe(true);
    const foldNode = you.nodes[you.nodes.length - 1];
    expect(foldNode.source).toBe('model');
    expect(foldNode.compositionAfter.air).toBeGreaterThan(foldNode.compositionBefore.air);
  });

  it('filters opponents’ starting ranges by known fixed cards', () => {
    const hand = makeHand(
      [
        seat(0, 'You', RANGE, 'balanced', [parseCard('Ah'), parseCard('Kh')]),
        seat(1, 'Opponent 1', 'AA,KK,AKs'),
      ],
      [],
    );
    const result = condition(hand);
    expect(result.seats[0].current[comboIndexOf(parseCard('Ah'), parseCard('Kh'))]).toBe(100);
    const opponentStart = result.seats[1].nodes[0].posterior;
    expect(opponentStart[comboIndexOf(parseCard('Ah'), parseCard('Kh'))]).toBe(0);
    expect(opponentStart[comboIndexOf(parseCard('Ac'), parseCard('Ad'))]).toBeGreaterThan(0);
  });

  it('records a starting node for every seat', () => {
    const hand = makeHand([seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)], [], flopBoard);
    const result = condition(hand);
    for (const timeline of result.seats) {
      expect(timeline.nodes[0].source).toBe('starting');
      expect(timeline.nodes[0].actionId).toBeNull();
    }
  });
});

function classIdOf(label: string): number {
  const weights = parseRange(label).weights;
  for (let id = 0; id < weights.length; id++) if (weights[id] > 0) return id;
  throw new Error(`No class for ${label}`);
}

describe('composition buckets', () => {
  it('uses the draw bucket for semi-bluffs', () => {
    const hand = makeHand(
      [seat(0, 'You', RANGE), seat(1, 'Opponent 1', RANGE)],
      [
        act('preflop', 0, 'call', { amount: 10 }),
        act('preflop', 1, 'check'),
        act('flop', 1, 'bet', { amount: 30, range: { kind: 'model' } }),
      ],
      flopBoard,
    );
    const node = condition(hand).seats[1].nodes[2];
    expect(node.compositionAfter.semiBluff).toBeCloseTo(node.compositionAfter.draw, 12);
    expect(node.compositionAfter.draw).toBeGreaterThanOrEqual(0);
    expect(BUCKET.DRAW).toBe(2);
  });
});
