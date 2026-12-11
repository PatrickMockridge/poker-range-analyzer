/* Slow, allocation-heavy reference evaluator used only to cross-check the
 * production evaluator in tests. Deliberately written with a different shape. */
import { rankOf, suitOf, type Card } from '../cards';
import { CATEGORY } from '../evaluator';

type PackedScore = number;

const pack = (cat: number, ranks: number[]): PackedScore => {
  const padded = [...ranks, 0, 0, 0, 0, 0].slice(0, 5);
  return (
    (cat << 20) |
    (padded[0] << 16) |
    (padded[1] << 12) |
    (padded[2] << 8) |
    (padded[3] << 4) |
    padded[4]
  );
};

export function reference5(cards: readonly Card[]): PackedScore {
  if (cards.length !== 5) throw new Error('reference5 expects exactly 5 cards');

  const ranks = cards.map(rankOf).sort((a, b) => b - a);
  const suits = cards.map(suitOf);
  const isFlush = suits.every((s) => s === suits[0]);

  const unique = [...new Set(ranks)].sort((a, b) => b - a);
  let straightHigh = -1;
  if (unique.length === 5) {
    if (unique[0] - unique[4] === 4) straightHigh = unique[0];
    else if (unique.join(',') === '12,3,2,1,0') straightHigh = 3;
  }

  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  if (isFlush && straightHigh >= 0) return pack(CATEGORY.STRAIGHT_FLUSH, [straightHigh]);
  if (groups[0][1] === 4) {
    const kicker = groups[1][0];
    return pack(CATEGORY.QUADS, [groups[0][0], kicker]);
  }
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return pack(CATEGORY.FULL_HOUSE, [groups[0][0], groups[1][0]]);
  }
  if (isFlush) return pack(CATEGORY.FLUSH, ranks);
  if (straightHigh >= 0) return pack(CATEGORY.STRAIGHT, [straightHigh]);
  if (groups[0][1] === 3) {
    const kickers = groups
      .filter((g) => g[1] === 1)
      .map((g) => g[0])
      .sort((a, b) => b - a);
    return pack(CATEGORY.TRIPS, [groups[0][0], ...kickers]);
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const pairs = [groups[0][0], groups[1][0]].sort((a, b) => b - a);
    const kicker = groups[2][0];
    return pack(CATEGORY.TWO_PAIR, [...pairs, kicker]);
  }
  if (groups[0][1] === 2) {
    const kickers = groups
      .filter((g) => g[1] === 1)
      .map((g) => g[0])
      .sort((a, b) => b - a);
    return pack(CATEGORY.PAIR, [groups[0][0], ...kickers]);
  }
  return pack(CATEGORY.HIGH_CARD, ranks);
}

/** Best 5-card score from 5, 6, or 7 cards by enumerating every 5-card subset. */
export function referenceBest(cards: readonly Card[]): PackedScore {
  let best = 0;
  const chosen: Card[] = [];
  const visit = (start: number): void => {
    if (chosen.length === 5) {
      const score = reference5(chosen);
      if (score > best) best = score;
      return;
    }
    for (let i = start; i <= cards.length - (5 - chosen.length); i++) {
      chosen.push(cards[i]);
      visit(i + 1);
      chosen.pop();
    }
  };
  visit(0);
  return best;
}
