import { CATEGORY, categoryOf, tiebreakRanks } from './evaluator';

const RANK_NAMES = [
  'Deuce',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Jack',
  'Queen',
  'King',
  'Ace',
];

const RANK_PLURALS = [
  'Deuces',
  'Threes',
  'Fours',
  'Fives',
  'Sixes',
  'Sevens',
  'Eights',
  'Nines',
  'Tens',
  'Jacks',
  'Queens',
  'Kings',
  'Aces',
];

export function describeHand(handScore: number): string {
  const cat = categoryOf(handScore);
  const [r0, r1, r2] = tiebreakRanks(handScore);
  switch (cat) {
    case CATEGORY.STRAIGHT_FLUSH:
      return r0 === 12 ? 'Royal Flush' : `Straight Flush, ${RANK_NAMES[r0]}-high`;
    case CATEGORY.QUADS:
      return `Four of a Kind, ${RANK_PLURALS[r0]}`;
    case CATEGORY.FULL_HOUSE:
      return `Full House, ${RANK_PLURALS[r0]} full of ${RANK_PLURALS[r1]}`;
    case CATEGORY.FLUSH:
      return `Flush, ${RANK_NAMES[r0]}-high`;
    case CATEGORY.STRAIGHT:
      return `Straight, ${RANK_NAMES[r0]}-high`;
    case CATEGORY.TRIPS:
      return `Three of a Kind, ${RANK_PLURALS[r0]}`;
    case CATEGORY.TWO_PAIR:
      return `Two Pair, ${RANK_PLURALS[r0]} and ${RANK_PLURALS[r1]}, ${RANK_NAMES[r2]} kicker`;
    case CATEGORY.PAIR:
      return `Pair of ${RANK_PLURALS[r0]}`;
    default:
      return `High Card, ${RANK_NAMES[r0]}`;
  }
}
