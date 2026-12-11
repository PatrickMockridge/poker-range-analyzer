import { randomSeed } from '../engine/rng';
import { SIM_STYLES, type SimSeatConfig, type SimStyle, type SimTableConfig } from './types';

export const DEFAULT_STARTING_STACK = 1000;
export const DEFAULT_SMALL_BLIND = 10;
export const DEFAULT_BIG_BLIND = 20;

export function defaultFixedLimit(bigBlind: number) {
  return { smallBet: bigBlind, bigBet: bigBlind * 2, raiseCap: 4 };
}

export function defaultStyleForSeat(index: number, heroSeatId: number | null): SimStyle {
  if (index === heroSeatId) return 'balanced';
  return SIM_STYLES[index % SIM_STYLES.length] ?? 'balanced';
}

export function defaultSeatConfig(
  index: number,
  heroSeatId: number | null,
  startingStack = DEFAULT_STARTING_STACK,
): SimSeatConfig {
  return {
    label:
      heroSeatId === null
        ? `Seat ${index + 1}`
        : index === heroSeatId
          ? 'You'
          : `Opponent ${index}`,
    startingStack,
    difficulty: 'intermediate',
    style: defaultStyleForSeat(index, heroSeatId),
  };
}

export function createDefaultTableConfig(seatCount = 6): SimTableConfig {
  const heroSeatId = 0;
  return {
    variant: 'holdem',
    betting: 'no-limit',
    fixedLimit: defaultFixedLimit(DEFAULT_BIG_BLIND),
    smallBlind: DEFAULT_SMALL_BLIND,
    bigBlind: DEFAULT_BIG_BLIND,
    ante: 0,
    seed: randomSeed(),
    trust: 0.8,
    precision: 'standard',
    speedMs: 500,
    autoPlayHero: false,
    heroSeatId,
    initialButtonSeatId: 0,
    seats: Array.from({ length: seatCount }, (_, index) => defaultSeatConfig(index, heroSeatId)),
  };
}
