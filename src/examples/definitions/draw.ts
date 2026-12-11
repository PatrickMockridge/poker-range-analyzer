import type { ScenarioDefinition } from '../types';

export const DRAW_SCENARIOS: readonly ScenarioDefinition[] = [
  {
    version: 1,
    id: 'draw-pat-flush-value',
    title: 'Pat flush, villain drawing three',
    blurb: 'A made hand against a live three-card draw: value sizing after the draw round.',
    variant: 'five-card-draw',
    betting: 'fixed-limit',
    seats: [
      {
        label: 'You (BTN)',
        stack: 1000,
        profileId: 'balanced',
        range: 'AsKsQsJs9s',
        holeCards: 'As Ks Qs Js 9s',
      },
      {
        label: 'Opponent (BB)',
        stack: 1000,
        profileId: 'tight',
        range: 'AhAd2c3d4h',
        holeCards: 'Ah Ad 2c 3d 4h',
      },
    ],
    buttonSeatId: 0,
    smallBlind: 10,
    bigBlind: 20,
    actions: [
      { street: 'predraw', seatId: 0, kind: 'raise', raiseTo: 40 },
      { street: 'predraw', seatId: 1, kind: 'call', amount: 20 },
      {
        street: 'draw',
        seatId: 1,
        kind: 'draw',
        draw: { discardCount: 3, discards: '2c 3d 4h', replacements: '7c 8d Th' },
      },
      { street: 'draw', seatId: 0, kind: 'draw', draw: { discardCount: 0 } },
      { street: 'postdraw', seatId: 1, kind: 'check' },
    ],
    trust: 0.8,
    precision: 'standard',
    focus: { tab: 'ev', setupOpen: false },
  },
  {
    version: 1,
    id: 'draw-missed-flush-bluff',
    title: 'The missed flush draw bluff',
    blurb:
      'Hero misses a one-card flush draw; villain stands pat. Should the river be bet as a bluff?',
    variant: 'five-card-draw',
    betting: 'fixed-limit',
    seats: [
      {
        label: 'You (BTN)',
        stack: 1000,
        profileId: 'balanced',
        range: 'AsKsQsJs2c',
        holeCards: 'As Ks Qs Js 2c',
      },
      {
        label: 'Opponent (BB)',
        stack: 1000,
        profileId: 'tight',
        range: 'AhAd5c5d7h',
        holeCards: 'Ah Ad 5c 5d 7h',
      },
    ],
    buttonSeatId: 0,
    smallBlind: 10,
    bigBlind: 20,
    actions: [
      { street: 'predraw', seatId: 0, kind: 'raise', raiseTo: 40 },
      { street: 'predraw', seatId: 1, kind: 'call', amount: 20 },
      { street: 'draw', seatId: 1, kind: 'draw', draw: { discardCount: 0 } },
      {
        street: 'draw',
        seatId: 0,
        kind: 'draw',
        draw: { discardCount: 1, discards: '2c', replacements: '3d' },
      },
      { street: 'postdraw', seatId: 1, kind: 'check' },
    ],
    trust: 0.8,
    precision: 'standard',
    focus: { tab: 'ev', setupOpen: false },
  },
];
