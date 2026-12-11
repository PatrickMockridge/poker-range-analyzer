import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { runVariantEquity, type VariantEquityConfig } from '../equity/variantEquity';
import { runVariantCandidateEv, type VariantEvConfig } from '../ev/variantCandidateEv';

const fixed = (text: string) => parseCards(text);

const equityBase = (over: Partial<VariantEquityConfig>): VariantEquityConfig => ({
  variant: 'omaha-hilo',
  players: [
    { id: 0, label: 'A', fixedHand: fixed('As Ks Qs Js') },
    { id: 1, label: 'B', fixedHand: fixed('2c 3d 4h 5s') },
  ],
  board: fixed('Ah Kd 7c'),
  potLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
  trials: 2,
  seed: 1,
  ...over,
});

const evBase = (over: Partial<VariantEvConfig>): VariantEvConfig => ({
  variant: 'omaha-hilo',
  heroId: 0,
  players: [
    {
      id: 0,
      label: 'A',
      profileId: 'balanced',
      fixedHand: fixed('As Ks Qs Js'),
      stack: 100,
      totalCommitted: 50,
      committedStreet: 0,
      allIn: false,
      folded: false,
    },
    {
      id: 1,
      label: 'B',
      profileId: 'balanced',
      fixedHand: fixed('2c 3d 4h 5s'),
      stack: 100,
      totalCommitted: 50,
      committedStreet: 0,
      allIn: false,
      folded: false,
    },
  ],
  board: fixed('Ah Kd 7c'),
  currentBet: 0,
  candidates: [{ id: 'check', label: 'Check', kind: 'check', amount: 0 }],
  trials: 2,
  seed: 1,
  ...over,
});

describe('variant equity validation', () => {
  it('rejects duplicate ids, bad beliefs, and bad layers', () => {
    expect(() =>
      runVariantEquity(
        equityBase({
          players: [
            { id: 0, label: 'A', fixedHand: fixed('As Ks Qs Js') },
            { id: 0, label: 'B', fixedHand: fixed('2c 3d 4h 5s') },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantEquity(
        equityBase({
          players: [
            { id: 0, label: 'A', fixedHand: fixed('As Ks Qs') },
            { id: 1, label: 'B', fixedHand: fixed('2c 3d 4h 5s') },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantEquity(
        equityBase({
          players: [
            {
              id: 0,
              label: 'A',
              belief: { holeSize: 2, comboIds: Uint32Array.of(0), weights: Float32Array.of(1) },
            },
            { id: 1, label: 'B', fixedHand: fixed('2c 3d 4h 5s') },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantEquity(
        equityBase({
          potLayers: [{ amount: 100, eligiblePlayerIds: [9] }],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantEquity(
        equityBase({
          potLayers: [{ amount: 0, eligiblePlayerIds: [0, 1] }],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantEquity(
        equityBase({
          players: [
            { id: 0, label: 'A', fixedHand: fixed('As Ks Qs Js'), folded: true },
            { id: 1, label: 'B', fixedHand: fixed('2c 3d 4h 5s') },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantEquity(
        equityBase({
          players: [
            { id: 0, label: 'A', fixedHand: fixed('As Ks Qs Js') },
            { id: 1, label: 'B', fixedHand: fixed('As 3d 4h 5s') },
          ],
        }),
      ),
    ).toThrow();
    expect(() => runVariantEquity(equityBase({ board: fixed('Ah Kd') }))).toThrow();
  });
});

describe('variant EV validation', () => {
  it('rejects bad heroes, candidates, cards, and commitments', () => {
    expect(() => runVariantCandidateEv(evBase({ heroId: 9 }))).toThrow();
    expect(() => runVariantCandidateEv(evBase({ candidates: [] }))).toThrow();
    expect(() =>
      runVariantCandidateEv(
        evBase({
          players: [
            {
              id: 0,
              label: 'A',
              profileId: 'balanced',
              fixedHand: fixed('As Ks Qs Js'),
              stack: 100,
              totalCommitted: 50,
              committedStreet: 0,
              allIn: false,
              folded: true,
            },
            {
              id: 1,
              label: 'B',
              profileId: 'balanced',
              fixedHand: fixed('2c 3d 4h 5s'),
              stack: 100,
              totalCommitted: 50,
              committedStreet: 0,
              allIn: false,
              folded: false,
            },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantCandidateEv(
        evBase({
          players: [
            {
              id: 0,
              label: 'A',
              profileId: 'balanced',
              fixedHand: fixed('As Ks Qs Js'),
              stack: -1,
              totalCommitted: 50,
              committedStreet: 0,
              allIn: false,
              folded: false,
            },
            {
              id: 1,
              label: 'B',
              profileId: 'balanced',
              fixedHand: fixed('2c 3d 4h 5s'),
              stack: 100,
              totalCommitted: 50,
              committedStreet: 0,
              allIn: false,
              folded: false,
            },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantCandidateEv(
        evBase({
          players: [
            {
              id: 0,
              label: 'A',
              profileId: 'balanced',
              fixedHand: fixed('As Ks Qs Js'),
              stack: 100,
              totalCommitted: -1,
              committedStreet: 0,
              allIn: false,
              folded: false,
            },
            {
              id: 1,
              label: 'B',
              profileId: 'balanced',
              fixedHand: fixed('2c 3d 4h 5s'),
              stack: 100,
              totalCommitted: 50,
              committedStreet: 0,
              allIn: false,
              folded: false,
            },
          ],
        }),
      ),
    ).toThrow();
    expect(() =>
      runVariantCandidateEv(
        evBase({
          players: [
            {
              id: 0,
              label: 'A',
              profileId: 'balanced',
              fixedHand: fixed('As Ks Qs Js'),
              stack: 100,
              totalCommitted: 50,
              committedStreet: 0,
              allIn: false,
              folded: false,
            },
            {
              id: 1,
              label: 'B',
              profileId: 'balanced',
              fixedHand: fixed('As 3d 4h 5s'),
              stack: 100,
              totalCommitted: 50,
              committedStreet: 0,
              allIn: false,
              folded: false,
            },
          ],
        }),
      ),
    ).toThrow();
    expect(() => runVariantCandidateEv(evBase({ board: fixed('Ah Kd') }))).toThrow();
  });
});
