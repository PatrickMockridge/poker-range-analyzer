import { describe, expect, it } from 'vitest';
import { parseCard, parseCards } from '../cards';
import { replayHand } from '../hand/replay';
import type { ActionRecord, HandState, Seat, Street } from '../hand/types';
import { emptyRange } from '../range';
import { comboCardsOf, comboRank } from '../variant/combinadics';
import { parseVariantRange } from '../variant/notation';
import { conditionDrawHand } from './conditioningDraw';
import { DrawFeatureCache } from './drawFeatures';
import { DEFAULT_PROFILES } from './policy';

const seat = (id: number, notation: string | null, fixedHand?: number[]): Seat => ({
  id,
  label: `Seat ${id}`,
  stack: 1000,
  startingRange: emptyRange(),
  variantRange: notation ? parseVariantRange(notation, 'five-card-draw', 5).range : undefined,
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

const makeHand = (seats: Seat[], actions: ActionRecord[]): HandState => ({
  variant: 'five-card-draw',
  betting: 'fixed-limit',
  fixedLimit: { smallBet: 20, bigBet: 40, raiseCap: 4 },
  seats,
  buttonSeatId: 0,
  smallBlind: 10,
  bigBlind: 20,
  ante: 0,
  board: { flop: [], turn: null, river: null },
  actions,
});

const preDraw = (): ActionRecord[] => [
  act('predraw', 0, 'call', { amount: 10 }),
  act('predraw', 1, 'check'),
];

describe('5-card draw conditioning', () => {
  it('conditions the range on the public draw count', () => {
    const actions = [
      ...preDraw(),
      act('draw', 1, 'draw', { draw: { discardCount: 3 } }),
      act('draw', 0, 'draw', { draw: { discardCount: 1 } }),
    ];
    const hand = makeHand([seat(0, 'AAK**, KKQ**'), seat(1, 'QQJ**, JJT**')], actions);
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    const result = conditionDrawHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      featureCache: new DrawFeatureCache(),
      trust: 1,
      samplesPerDraw: 500,
    });
    const drawNode = result.seats[1].nodes.find((node) => node.actionId === actions[2].id);
    expect(drawNode).toBeTruthy();
    expect(drawNode!.source).toBe('draw');
    expect(drawNode!.drawCount).toBe(3);
    expect(drawNode!.likelihood).toBeTruthy();
    expect(result.seats[1].current.comboIds.length).toBeGreaterThan(0);
  });

  it('pins an exact known draw and keeps the kept cards', () => {
    const hero = parseCards('As Ad Ks Qh 9c');
    const actions = [
      ...preDraw(),
      act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
      act('draw', 0, 'draw', {
        draw: {
          discardCount: 3,
          discards: parseCards('Ks Qh 9c'),
          replacements: parseCards('2c 3d 4h'),
        },
      }),
      act('postdraw', 1, 'check'),
      act('postdraw', 0, 'check'),
    ];
    const hand = makeHand([seat(0, null, hero), seat(1, 'QQJ**')], actions);
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    const result = conditionDrawHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      samplesPerDraw: 200,
    });
    const current = result.seats[0].current;
    expect(current.comboIds.length).toBe(1);
    expect(current.comboIds[0]).toBe(comboRank(parseCards('As Ad 2c 3d 4h')));
  });

  it('pins a known stand pat without claiming sampling failed', () => {
    const hero = parseCards('As Ad Ks Qh 9c');
    const heroDraw = act('draw', 0, 'draw', { draw: { discardCount: 0 } });
    const actions = [
      ...preDraw(),
      act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
      heroDraw,
      act('postdraw', 1, 'check'),
      act('postdraw', 0, 'check'),
    ];
    const hand = makeHand([seat(0, null, hero), seat(1, 'QQJ**')], actions);
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    const result = conditionDrawHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      samplesPerDraw: 100,
    });
    const node = result.seats[0].nodes.find((entry) => entry.actionId === heroDraw.id);
    expect(node).toBeTruthy();
    expect(node!.warnings.join(' ')).not.toContain('Post-draw sampling produced no hands');
    expect(node!.warnings.join(' ')).not.toContain('sampled replacements');
    expect(result.seats[0].current.comboIds).toHaveLength(1);
    expect(result.seats[0].current.comboIds[0]).toBe(comboRank(hero));
  });

  it('samples hidden replacements around known discards', () => {
    const hero = parseCards('As Ad Ks Qh 9c');
    const actions = [
      ...preDraw(),
      act('draw', 1, 'draw', { draw: { discardCount: 0 } }),
      act('draw', 0, 'draw', {
        draw: { discardCount: 3, discards: parseCards('Ks Qh 9c') },
      }),
      act('postdraw', 1, 'check'),
      act('postdraw', 0, 'check'),
    ];
    const hand = makeHand([seat(0, null, hero), seat(1, 'QQJ**')], actions);
    const { replay } = replayHand(hand);
    const result = conditionDrawHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      samplesPerDraw: 300,
    });
    const current = result.seats[0].current;
    expect(current.comboIds.length).toBeGreaterThan(0);
    for (const id of current.comboIds) {
      const cards = comboCardsOf(id, 5);
      expect(cards).toContain(parseCard('As'));
      expect(cards).toContain(parseCard('Ad'));
      expect(cards).not.toContain(parseCard('Ks'));
    }
  });

  it('uses post-draw beliefs for postdraw betting', () => {
    const actions = [
      ...preDraw(),
      act('draw', 1, 'draw', { draw: { discardCount: 3 } }),
      act('draw', 0, 'draw', { draw: { discardCount: 3 } }),
      act('postdraw', 1, 'bet', { amount: 40, range: { kind: 'model' } }),
    ];
    const hand = makeHand([seat(0, 'AAK**, KKQ**'), seat(1, 'QQJ**, JJT**')], actions);
    const { replay, errors } = replayHand(hand);
    expect(errors).toEqual([]);
    const result = conditionDrawHand({
      hand,
      replay,
      profiles: DEFAULT_PROFILES,
      trust: 1,
      samplesPerDraw: 400,
    });
    const postNode = result.seats[1].nodes.find((node) => node.actionId === actions[4].id);
    expect(postNode).toBeTruthy();
    expect(postNode!.prior.comboIds.length).toBeGreaterThan(0);
    expect(postNode!.compositionBefore.mass).toBe(1);
  });
});
