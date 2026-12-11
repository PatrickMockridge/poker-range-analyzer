import { describe, expect, it } from 'vitest';
import { classWeightsToComboWeights } from '../engine/belief/comboRange';
import { DEFAULT_PROFILES } from '../engine/belief/policy';
import { parseCards } from '../engine/cards';
import { parseRange } from '../engine/notation';
import {
  toEvConfig,
  toSidePotEquityConfig,
  type SerializedEvConfig,
  type SerializedSidePotConfig,
} from './protocol';

describe('worker protocol', () => {
  it('converts a structured-cloned side-pot config', () => {
    const belief = classWeightsToComboWeights(parseRange('AA').weights);
    const [a, b] = parseCards('Kc Kd');
    const config: SerializedSidePotConfig = {
      players: [
        { id: 0, label: 'AA', belief },
        { id: 1, label: 'KK', fixedHand: [a, b] },
      ],
      board: [],
      deadCards: [],
      potLayers: [{ amount: 200, eligiblePlayerIds: [0, 1] }],
      trials: 1000,
      seed: 42,
    };
    const cloned = structuredClone(config);
    const engineConfig = toSidePotEquityConfig(cloned);
    expect(engineConfig.players[0].belief).toBeInstanceOf(Float32Array);
    expect(engineConfig.players[0].belief).toHaveLength(1326);
    expect(engineConfig.players[1].fixedHand).toEqual([a, b]);
    expect(engineConfig.potLayers).toEqual([{ amount: 200, eligiblePlayerIds: [0, 1] }]);
    expect(engineConfig.trials).toBe(1000);
    expect(engineConfig.seed).toBe(42);
  });

  it('converts an EV config and rebuilds the profile map', () => {
    const [a, b] = parseCards('Ac Ah');
    const [c, d] = parseCards('Kc Kh');
    const config: SerializedEvConfig = {
      heroId: 0,
      players: [
        {
          id: 0,
          label: 'Hero',
          profileId: 'balanced',
          fixedHand: [a, b],
          stack: 1000,
          totalCommitted: 50,
          committedStreet: 0,
          allIn: false,
          folded: false,
        },
        {
          id: 1,
          label: 'Villain',
          profileId: 'balanced',
          fixedHand: [c, d],
          stack: 1000,
          totalCommitted: 50,
          committedStreet: 0,
          allIn: false,
          folded: false,
        },
      ],
      board: parseCards('As Kd 7c 2h 3s'),
      deadCards: [],
      currentPotLayers: [{ amount: 100, eligiblePlayerIds: [0, 1] }],
      currentBet: 0,
      profiles: [DEFAULT_PROFILES.get('balanced')!],
      candidates: [{ kind: 'check' }],
      trials: 1000,
      seed: 5,
    };
    const engineConfig = toEvConfig(structuredClone(config));
    expect(engineConfig.heroId).toBe(0);
    expect(engineConfig.profiles).toBeInstanceOf(Map);
    expect(engineConfig.profiles.get('balanced')).toBeDefined();
    expect(engineConfig.players[0].fixedHand).toEqual([a, b]);
    expect(engineConfig.candidates).toEqual([{ kind: 'check' }]);
  });
});
