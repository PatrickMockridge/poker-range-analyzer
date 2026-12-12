import type { Street } from '../hand/types';
import type { BettingStructure, VariantId } from './types';

export interface VariantSpec {
  id: VariantId;
  label: string;
  shortLabel: string;
  holeCards: 2 | 4 | 5;
  streets: readonly Street[];
  bettingStreets: readonly Street[];
  /** Board cards dealt after each betting street, e.g. [3, 1, 1]. */
  boardDeal: readonly number[];
  boardCards: 0 | 5;
  defaultStructure: BettingStructure;
  hiLo: boolean;
  hasDrawPhase: boolean;
  maxPlayers: number;
}

export const HOLD_EM: VariantSpec = {
  id: 'holdem',
  label: "Texas Hold'em",
  shortLabel: 'Hold’em',
  holeCards: 2,
  streets: ['preflop', 'flop', 'turn', 'river'],
  bettingStreets: ['preflop', 'flop', 'turn', 'river'],
  boardDeal: [3, 1, 1],
  boardCards: 5,
  defaultStructure: 'no-limit',
  hiLo: false,
  hasDrawPhase: false,
  maxPlayers: 10,
};

export const OMAHA_HI_LO: VariantSpec = {
  id: 'omaha-hilo',
  label: 'Omaha Hi-Lo (8-or-better)',
  shortLabel: 'Omaha Hi-Lo',
  holeCards: 4,
  streets: ['preflop', 'flop', 'turn', 'river'],
  bettingStreets: ['preflop', 'flop', 'turn', 'river'],
  boardDeal: [3, 1, 1],
  boardCards: 5,
  defaultStructure: 'pot-limit',
  hiLo: true,
  hasDrawPhase: false,
  maxPlayers: 10,
};

export const FIVE_CARD_DRAW: VariantSpec = {
  id: 'five-card-draw',
  label: '5-Card Draw',
  shortLabel: '5-Card Draw',
  holeCards: 5,
  streets: ['predraw', 'draw', 'postdraw'],
  bettingStreets: ['predraw', 'postdraw'],
  boardDeal: [],
  boardCards: 0,
  defaultStructure: 'fixed-limit',
  hiLo: false,
  hasDrawPhase: true,
  // The simulator caps draw at five seats because the engine does not reshuffle.
  maxPlayers: 5,
};

export const VARIANTS: Readonly<Record<VariantId, VariantSpec>> = {
  holdem: HOLD_EM,
  'omaha-hilo': OMAHA_HI_LO,
  'five-card-draw': FIVE_CARD_DRAW,
};

export const VARIANT_LIST: readonly VariantSpec[] = [HOLD_EM, OMAHA_HI_LO, FIVE_CARD_DRAW];

export function isVariantId(value: unknown): value is VariantId {
  return value === 'holdem' || value === 'omaha-hilo' || value === 'five-card-draw';
}

export function variantSpec(id: VariantId | undefined): VariantSpec {
  return VARIANTS[id ?? 'holdem'] ?? HOLD_EM;
}

export function defaultFixedLimit(smallBet: number, bigBet: number, raiseCap = 4) {
  return { smallBet, bigBet, raiseCap };
}
