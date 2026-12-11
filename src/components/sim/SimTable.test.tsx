// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { handAndReplay, settledSession } from '../../test/fixtures/sim';
import { output, outputs, within } from '../../test/dom';
import type { SimHand } from '../../sim/types';
import type { Replay } from '../../engine/hand/types';
import { SimTable } from './SimTable';

function renderTable(overrides: { hand?: SimHand; replay?: Replay } = {}) {
  const fixture = handAndReplay();
  const props = {
    hand: overrides.hand ?? fixture.hand,
    replay: overrides.replay ?? fixture.replay,
    activeSeatId: 0,
    showHands: false,
  };
  render(<SimTable {...props} />);
  return props;
}

describe('control: sim.table.street', () => {
  it('projects the replay street', () => {
    renderTable();
    expect(output('sim.table.street')).toHaveTextContent('preflop');
  });
});

describe('control: sim.table.board', () => {
  it('renders five empty holdem slots before the flop', () => {
    renderTable();
    const board = output('sim.table.board');
    expect(board).toHaveAttribute('aria-label', 'Community cards');
    expect(outputs('card.empty', board)).toHaveLength(5);
    expect(outputs('card.view', board)).toHaveLength(0);
  });

  it('renders the completed board after settlement', () => {
    const fixture = handAndReplay(settledSession());
    renderTable(fixture);
    expect(outputs('card.view', output('sim.table.board'))).toHaveLength(5);
  });
});

describe('control: sim.table.pot', () => {
  it('projects the gross pot', () => {
    renderTable();
    expect(output('sim.table.pot')).toHaveTextContent('30 chips in the pot');
  });
});

describe('control: sim.table.seats', () => {
  it('renders one seat per hand seat', () => {
    const props = renderTable();
    const root = output('sim.table.seats');
    const seats = within(root).getAllByText(/Seat \d/);
    expect(seats).toHaveLength(props.hand.seats.length);
    expect(root.querySelectorAll('[data-seat-id]')).toHaveLength(props.hand.seats.length);
  });
});

describe('control: sim.table.note', () => {
  it('renders the study note', () => {
    renderTable();
    expect(output('sim.table.note')).toHaveTextContent('Hide/reveal cards is a study toggle.');
  });
});
