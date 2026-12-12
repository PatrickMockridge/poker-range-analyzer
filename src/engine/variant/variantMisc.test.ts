import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import {
  bettingRulesOf,
  betUnitForStreet,
  isFixedLimit,
  isPotLimit,
  potLimitMaxBet,
  potLimitMaxRaiseTo,
  raiseCapReached,
} from '../hand/betting';
import {
  boardSizeForStreet,
  nextStreet,
  nextStreetFor,
  streetIndex,
  streetIndexFor,
  streetLabel,
  isBettingStreet,
} from '../hand/positions';
import type { HandState } from '../hand/types';
import { emptyRange } from '../range';
import { sparseBlockerScore, sparseCardMass } from '../belief/variantBlockers';
import { classHumanShape, classLabel, shapesForRanks } from './classes';
import { comboRank } from './combinadics';
import { defaultFixedLimit, isVariantId, variantSpec } from './registry';

const hand = (variant: HandState['variant'], betting?: HandState['betting']): HandState => ({
  variant,
  betting,
  seats: [
    { id: 0, label: 'A', stack: 100, startingRange: emptyRange(), profileId: 'balanced' },
    { id: 1, label: 'B', stack: 100, startingRange: emptyRange(), profileId: 'balanced' },
  ],
  buttonSeatId: 0,
  smallBlind: 10,
  bigBlind: 20,
  ante: 0,
  board: { flop: [], turn: null, river: null },
  actions: [],
});

describe('variant registry and streets', () => {
  it('resolves variants and structures', () => {
    expect(variantSpec(undefined).id).toBe('holdem');
    expect(variantSpec('omaha-hilo').holeCards).toBe(4);
    expect(variantSpec('five-card-draw').hasDrawPhase).toBe(true);
    expect(isVariantId('draw')).toBe(false);
    expect(isVariantId('five-card-draw')).toBe(true);
    expect(defaultFixedLimit(10, 20, 3)).toEqual({ smallBet: 10, bigBet: 20, raiseCap: 3 });
  });

  it('uses lane-aware street helpers', () => {
    const holdem = variantSpec('holdem');
    const draw = variantSpec('five-card-draw');
    expect(streetIndexFor(holdem, 'flop')).toBe(1);
    expect(nextStreetFor(holdem, 'turn')).toBe('river');
    expect(nextStreetFor(holdem, 'river')).toBe('river');
    expect(isBettingStreet(draw, 'draw')).toBe(false);
    expect(boardSizeForStreet(holdem, 'preflop')).toBe(0);
    expect(boardSizeForStreet(holdem, 'flop')).toBe(3);
    expect(boardSizeForStreet(holdem, 'turn')).toBe(4);
    expect(boardSizeForStreet(holdem, 'river')).toBe(5);
    expect(boardSizeForStreet(draw, 'postdraw')).toBe(0);
    expect(streetLabel('predraw')).toBe('Pre-draw');
    expect(streetLabel('draw')).toBe('Draw');
    expect(streetLabel('postdraw')).toBe('Post-draw');
    expect(streetLabel('flop')).toBe('Flop');
    expect(() => streetIndexFor(holdem, 'draw')).toThrow();
    expect(streetIndex('predraw')).toBe(0);
    expect(streetIndex('postdraw')).toBe(2);
    expect(nextStreet('predraw')).toBe('draw');
    expect(nextStreet('draw')).toBe('postdraw');
    expect(nextStreet('postdraw')).toBe('postdraw');
  });
});

describe('betting rules', () => {
  it('derives structures, sizes, and caps', () => {
    const holdem = hand('holdem');
    const omaha = hand('omaha-hilo');
    const draw = hand('five-card-draw');
    expect(bettingRulesOf(holdem).structure).toBe('no-limit');
    expect(bettingRulesOf(omaha).structure).toBe('pot-limit');
    const fl = bettingRulesOf({ ...draw, betting: 'fixed-limit' });
    expect(fl.structure).toBe('fixed-limit');
    expect(isFixedLimit(fl)).toBe(true);
    expect(isPotLimit(fl)).toBe(false);
    expect(betUnitForStreet(variantSpec('holdem'), 'flop', fl)).toBe(20);
    expect(betUnitForStreet(variantSpec('holdem'), 'turn', fl)).toBe(40);
    expect(betUnitForStreet(variantSpec('five-card-draw'), 'predraw', fl)).toBe(20);
    expect(betUnitForStreet(variantSpec('five-card-draw'), 'postdraw', fl)).toBe(40);
    expect(potLimitMaxBet(100, 60)).toBe(60);
    expect(potLimitMaxBet(30, 60)).toBe(30);
    expect(potLimitMaxRaiseTo(50, 150, 0)).toBe(250);
    expect(raiseCapReached(fl, 3)).toBe(false);
    expect(raiseCapReached(fl, 4)).toBe(true);
  });
});

describe('variant blockers and labels', () => {
  it('computes sparse card mass and blocker scores', () => {
    const belief = {
      holeSize: 4,
      comboIds: Uint32Array.of(comboRank(parseCards('As Ks Qs Js'))),
      weights: Float32Array.of(100),
    };
    const mass = sparseCardMass(belief);
    expect(mass.mass).toBe(100);
    expect(sparseBlockerScore(parseCards('As 2c 3d 4h'), [mass])).toBeGreaterThan(0);
    expect(sparseBlockerScore(parseCards('2c 3d 4h 5s'), [mass])).toBe(0);
    expect(sparseBlockerScore(parseCards('2c 3d 4h 5s'), [])).toBe(0);
    const filtered = sparseCardMass(belief, () => false);
    expect(filtered.mass).toBe(0);
    expect(sparseBlockerScore([0], [filtered])).toBe(0);
  });

  it('describes suit shapes and labels', () => {
    expect(shapesForRanks([12, 11, 10, 9])).toContain('4');
    expect(classHumanShape('AKQJ|4')).toBe('four-flush');
    expect(classLabel('AAK72|4,1')).toBe('AAK72 · four-flush');
    expect(classLabel('AAK72|2,2,1')).toBe('AAK72 · two-suited');
    expect(classLabel('AAK72|1,1,1,1,1')).toBe('AAK72 · 1+1+1+1+1');
  });
});

describe('variant player caps', () => {
  it('caps five-card draw at five seats and keeps Omaha at ten', () => {
    expect(variantSpec('five-card-draw').maxPlayers).toBe(5);
    expect(variantSpec('omaha-hilo').maxPlayers).toBe(10);
  });
});
