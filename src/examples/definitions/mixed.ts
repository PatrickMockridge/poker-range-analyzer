import type { ScenarioDefinition } from '../types';

export const MIXED_SCENARIOS: readonly ScenarioDefinition[] = [
  {
    version: 1,
    id: 'holdem-sidepot-river-seven',
    title: 'The short stack makes a set of sevens',
    blurb:
      'A three-way hand with a short all-in: the main pot and the side pot go to different players.',
    variant: 'holdem',
    betting: 'no-limit',
    seats: [
      {
        label: 'You (BTN)',
        stack: 1000,
        profileId: 'balanced',
        range: 'AA',
        holeCards: 'Ah Ad',
      },
      {
        label: 'Short stack (SB)',
        stack: 300,
        profileId: 'tight',
        range: '77',
        holeCards: '7c 7d',
      },
      {
        label: 'Opponent (BB)',
        stack: 1000,
        profileId: 'tight',
        range: 'KQo',
        holeCards: 'Ks Qc',
      },
    ],
    buttonSeatId: 0,
    smallBlind: 10,
    bigBlind: 20,
    board: { flop: 'Qh 8s 3d', turn: '2c', river: '7s' },
    actions: [
      { street: 'preflop', seatId: 0, kind: 'call', amount: 20 },
      { street: 'preflop', seatId: 1, kind: 'raise', raiseTo: 300 },
      { street: 'preflop', seatId: 2, kind: 'call', amount: 280 },
      { street: 'preflop', seatId: 0, kind: 'call', amount: 280 },
      { street: 'flop', seatId: 2, kind: 'check' },
      { street: 'flop', seatId: 0, kind: 'bet', amount: 200 },
      { street: 'flop', seatId: 2, kind: 'call', amount: 200 },
      { street: 'turn', seatId: 2, kind: 'check' },
      { street: 'turn', seatId: 0, kind: 'check' },
      { street: 'river', seatId: 2, kind: 'check' },
      { street: 'river', seatId: 0, kind: 'check' },
    ],
    trust: 0.8,
    precision: 'standard',
    focus: { tab: 'pots', setupOpen: false },
  },
];
