import { describe, expect, it } from 'vitest';
import { parseCard, parseCards } from '../cards';
import { replayHand } from '../hand/replay';
import type { ActionRecord, HandState, Seat, Street } from '../hand/types';
import { emptyRange } from '../range';
import { comboCardsOf } from '../variant/combinadics';
import { parseVariantRange } from '../variant/notation';
import { sparseMass } from '../variant/sparseRange';
import { DEFAULT_PROFILES } from './policy';
import { conditionVariantHand } from './conditioningVariant';
import { OmahaFeatureCache } from './omahaFeatures';

const seat = (id: number, notation: string, fixedHand?: number[]): Seat => ({
  id,
  label: `Seat ${id}`,
  stack: 1000,
  startingRange: emptyRange(),
  variantRange: parseVariantRange(notation, 'omaha-hilo', 4).range,
  profileId: 'balanced',
  fixedHand,
});

let nextId = 1;
const act = (
  street: Street,
  seatId: number,
  kind: ActionRecord['kind'],
  fields: Partial<ActionRecord> = {},
): ActionRecord => ({
  id: nextId++,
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
  board: HandState['board'] = { flop: [], turn: null, river: null },
): HandState => ({
  variant: 'omaha-hilo',
  seats,
  buttonSeatId: 0,
  smallBlind: 10,
  bigBlind: 20,
  ante: 0,
  board,
  actions,
});

describe('Omaha conditioning', () => {
  it('narrows a range toward value after a bet', () => {
    const actions = [
      act('preflop', 0, 'call', { amount: 10 }),
      act('preflop', 1, 'check'),
      act('flop', 1, 'check'),
      act('flop', 0, 'bet', { amount: 40, range: { kind: 'model' } }),
    ];
    const hand = makeHand([seat(0, 'AA**, 76**/rainbow'), seat(1, 'KK**, QQ**')], actions, {
      flop: parseCards('Ah Kd Qc'),
      turn: null,
      river: null,
    });
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    const result = conditionVariantHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      featureCache: new OmahaFeatureCache(),
      trust: 1,
    });
    const timeline = result.seats[0];
    const node = timeline.nodes.find((entry) => entry.actionId === actions[3].id);
    expect(node).toBeTruthy();
    expect(node!.compositionAfter.highValue).toBeGreaterThan(node!.compositionBefore.highValue);
    expect(node!.compositionAfter.highAir).toBeLessThan(node!.compositionBefore.highAir);
    expect(sparseMass(node!.posterior)).toBeLessThan(sparseMass(node!.prior));
  });

  it('keeps a known Omaha hand pinned', () => {
    const fixed = parseCards('As 2d 3c 4h');
    const actions = [act('preflop', 0, 'call', { amount: 10 }), act('preflop', 1, 'check')];
    const hand = makeHand([seat(0, 'AA**', fixed), seat(1, 'KK**')], actions);
    const { replay } = replayHand(hand);
    const result = conditionVariantHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      trust: 1,
    });
    const node = result.seats[0].nodes[result.seats[0].nodes.length - 1];
    expect(node.posterior.comboIds.length).toBe(1);
    expect(node.posterior.weights[0]).toBe(100);
    expect(node.warnings.join(' ')).toContain('Known hand');
  });

  it('replaces a range from a variant preset source', () => {
    const actions = [
      act('preflop', 0, 'call', {
        amount: 10,
        range: { kind: 'chart', presetId: 'omaha_UTG_open' },
      }),
      act('preflop', 1, 'check'),
    ];
    const hand = makeHand([seat(0, 'AA**'), seat(1, 'KK**')], actions);
    const { replay } = replayHand(hand);
    const result = conditionVariantHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      trust: 1,
    });
    const node = result.seats[0].nodes[result.seats[0].nodes.length - 1];
    expect(node.source).toBe('preset');
    expect(node.posterior.comboIds.length).toBeGreaterThan(1000);
  });

  it('filters dead cards across seats', () => {
    const fixed = [parseCard('As'), parseCard('Ks'), parseCard('Qs'), parseCard('Js')];
    const hand = makeHand([seat(0, 'AA**, A2**', fixed), seat(1, 'AA**, A2**')], []);
    const { replay } = replayHand(hand);
    const result = conditionVariantHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
    });
    const belief = result.seats[1].current;
    for (let i = 0; i < belief.comboIds.length; i++) {
      const cards = comboCardsOf(belief.comboIds[i], 4);
      for (const card of fixed) expect(cards).not.toContain(card);
    }
  });
});
