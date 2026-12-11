import { RANK_CHARS, SUIT_SYMBOLS, rankOf, suitOf, type Card } from '../engine/cards';

export const pct = (value: number, digits = 1): string => `${(value * 100).toFixed(digits)}%`;

export const cardLabel = (card: Card): string =>
  RANK_CHARS[rankOf(card)] + SUIT_SYMBOLS[suitOf(card)];

export const elapsed = (ms: number): string =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;

export const comboText = (count: number): string => `${count.toFixed(count < 100 ? 1 : 0)} combos`;
