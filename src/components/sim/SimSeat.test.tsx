// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { handAndReplay } from '../../test/fixtures/sim';
import { output, outputs } from '../../test/dom';
import type { ReplaySeat } from '../../engine/hand/types';
import { SimSeat } from './SimSeat';

function renderSeat(overrides: Partial<Parameters<typeof SimSeat>[0]> = {}) {
  const { hand, replay } = handAndReplay();
  const props = {
    hand,
    seat: hand.seats[0]!,
    replaySeat: replay.seats[0]!,
    active: true,
    dealer: true,
    blind: 'SB' as const,
    showCards: false,
    ...overrides,
  };
  render(<SimSeat {...props} />);
  return props;
}

describe('control: sim.seat.badges', () => {
  it('projects label, position, dealer, and blind badges', () => {
    renderSeat();
    expect(output('sim.seat.badges')).toHaveTextContent('Seat 1');
    expect(output('sim.seat.badges')).toHaveTextContent('BTN');
    expect(output('sim.seat.badges')).toHaveTextContent('D');
    expect(output('sim.seat.badges')).toHaveTextContent('SB');
  });

  it('shows folded and all-in state', () => {
    const { hand, replay } = handAndReplay();
    const replaySeat: ReplaySeat = { ...replay.seats[0]!, folded: true, allIn: true };
    renderSeat({ hand, seat: hand.seats[0]!, replaySeat });
    expect(output('sim.seat.badges')).toHaveTextContent('folded');
    expect(output('sim.seat.badges')).toHaveTextContent('all-in');
  });
});

describe('control: sim.seat.meta', () => {
  it('projects stack, difficulty, and style', () => {
    const props = renderSeat();
    const meta = output('sim.seat.meta');
    expect(meta).toHaveTextContent(`${props.replaySeat!.stack} chips`);
    expect(meta).toHaveTextContent('Intermediate');
    expect(meta).toHaveTextContent('Balanced');
  });
});

describe('control: sim.seat.cards', () => {
  it('renders card backs when cards are hidden', () => {
    const { hand } = handAndReplay();
    renderSeat({ showCards: false });
    const cards = output('sim.seat.cards');
    expect(cards).toHaveAttribute('aria-label', 'Hidden cards');
    expect(cards.querySelectorAll('.sim-card-back')).toHaveLength(hand.deal.holeCards[0]!.length);
    expect(outputs('card.view', cards)).toHaveLength(0);
  });

  it('renders face-up cards when show-hands is on', () => {
    const { hand } = handAndReplay();
    renderSeat({ showCards: true });
    const cards = output('sim.seat.cards');
    expect(cards).toHaveAttribute('aria-label', 'Hole cards');
    expect(outputs('card.view', cards)).toHaveLength(hand.currentHoleCards[0]!.length);
  });
});

describe('control: sim.seat.bet', () => {
  it('projects chips committed in front of the seat', () => {
    renderSeat();
    expect(output('sim.seat.bet')).toHaveTextContent('10 in front');
  });

  it('omits the bet line when nothing is committed this street', () => {
    const { hand, replay } = handAndReplay();
    const replaySeat: ReplaySeat = { ...replay.seats[0]!, committedStreet: 0 };
    renderSeat({ hand, seat: hand.seats[0]!, replaySeat });
    expect(outputs('sim.seat.bet')).toHaveLength(0);
  });
});
