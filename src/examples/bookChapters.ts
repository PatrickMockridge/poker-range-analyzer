/**
 * Which book chapter explains each bundled scenario.
 *
 * Design: the app's "Open in book" link must land on prose, not the book root. The map is
 * explicit for worked examples and prefix-derived for drills, and `bookLinks.test.ts` checks
 * that every mapped chapter really contains the scenario's `data-example` anchor.
 */

const WORKED_HOLDEM = 'examples/worked-holdem.html';
const WORKED_OMAHA = 'examples/worked-omaha.html';
const WORKED_DRAW = 'examples/worked-draw.html';
const WORKED_TOUGH = 'examples/worked-tough-spots.html';

export const SCENARIO_BOOK_CHAPTER: Readonly<Record<string, string>> = {
  'holdem-aa-vs-kk': WORKED_HOLDEM,
  'holdem-river-second-pair': WORKED_TOUGH,
  'holdem-turn-semi-bluff': WORKED_HOLDEM,
  'omaha-quartering': WORKED_OMAHA,
  'omaha-split-scoop': WORKED_OMAHA,
  'draw-missed-flush-bluff': WORKED_DRAW,
  'draw-pat-flush-value': WORKED_DRAW,
  'holdem-sidepot-river-seven': WORKED_TOUGH,
  'drill-holdem-ak-facing-threebet': 'drills/holdem-drills.html',
  'drill-holdem-bb-k9s-vs-btn': 'drills/holdem-drills.html',
  'drill-holdem-cbet-dry-king': 'drills/holdem-drills.html',
  'drill-holdem-turn-combo-draw-price': 'drills/holdem-drills.html',
  'drill-holdem-river-ace-blocker': 'drills/holdem-drills.html',
  'drill-holdem-thin-value-river': 'drills/holdem-drills.html',
  'drill-omaha-nut-low-turn-price': 'drills/omaha-drills.html',
  'drill-omaha-low-only-paired-board': 'drills/omaha-drills.html',
  'drill-omaha-quartering-river-call': 'drills/omaha-drills.html',
  'drill-draw-pat-two-pair-value': 'drills/draw-drills.html',
  'drill-draw-pair-vs-three-card-draw': 'drills/draw-drills.html',
  'drill-draw-bluffcatch-two-card-draw': 'drills/draw-drills.html',
};

export function bookChapterFor(id: string | null): string | null {
  if (!id) return null;
  return SCENARIO_BOOK_CHAPTER[id] ?? null;
}

export function bookHrefFor(
  id: string | null,
  base: string = import.meta.env.BASE_URL,
): string | null {
  const chapter = bookChapterFor(id);
  return chapter ? `${base}book/${chapter}` : null;
}
