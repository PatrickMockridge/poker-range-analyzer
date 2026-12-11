import { randomSeed } from '../engine/rng';
import { SIM_STYLES, type SimSeatConfig, type SimStyle, type SimTableConfig } from './types';

/**
 * Starting stack in chips for a fresh simulator seat.
 *
 * Design: a single baseline keeps default tables comparable across sessions.
 *
 * @spec S-DET
 */
export const DEFAULT_STARTING_STACK = 1000;

/**
 * Default small blind in chips.
 *
 * Design: paired with the big blind to define the default blind structure.
 *
 * @spec S-DET
 */
export const DEFAULT_SMALL_BLIND = 10;

/**
 * Default big blind in chips.
 *
 * Design: paired with the small blind and used as the base for default fixed-limit bets.
 *
 * @spec S-DET
 */
export const DEFAULT_BIG_BLIND = 20;

/**
 * Default fixed-limit bet sizes for a given big blind.
 *
 * Design: small and big bets scale with the blind so a default table is internally consistent.
 *
 * @spec S-DET
 */
export function defaultFixedLimit(bigBlind: number) {
  return { smallBet: bigBlind, bigBet: bigBlind * 2, raiseCap: 4 };
}

/**
 * Choose a default opponent style for a seat.
 *
 * Design: cycling through the style list makes default lineups varied but deterministic by seat.
 *
 * @spec S-DET
 */
export function defaultStyleForSeat(index: number, heroSeatId: number | null): SimStyle {
  if (index === heroSeatId) return 'balanced';
  return SIM_STYLES[index % SIM_STYLES.length] ?? 'balanced';
}

/**
 * Build a default seat configuration.
 *
 * Design: labels distinguish the hero from opponents and all other fields come from the
 * deterministic defaults.
 *
 * @spec S-DET
 */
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

/**
 * Build a complete default table configuration.
 *
 * Design: the seed is the only ambient value; every other field is a fixed default so the table
 * shape is reproducible.
 *
 * @spec S-DET
 */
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
