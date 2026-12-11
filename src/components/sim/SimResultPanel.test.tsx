// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { settledSession } from '../../test/fixtures/sim';
import { control, output, outputs, within } from '../../test/dom';
import { SimResultPanel } from './SimResultPanel';

function renderResult(overrides: Partial<Parameters<typeof SimResultPanel>[0]> = {}) {
  const hand = settledSession().hand!;
  const props = {
    hand,
    onReview: vi.fn(),
    onNext: vi.fn(),
    onNewSession: vi.fn(),
    showHands: false,
    ...overrides,
  };
  render(<SimResultPanel {...props} />);
  return { ...props, hand };
}

describe('control: sim.result.review-hidden', () => {
  it('requests a hidden review', () => {
    const props = renderResult();
    fireEvent.click(control('sim.result.review-hidden'));
    expect(props.onReview).toHaveBeenCalledWith(false);
  });
});

describe('control: sim.result.review-revealed', () => {
  it('requests a revealed review', () => {
    const props = renderResult();
    fireEvent.click(control('sim.result.review-revealed'));
    expect(props.onReview).toHaveBeenCalledWith(true);
  });
});

describe('control: sim.result.next', () => {
  it('requests the next hand', () => {
    const props = renderResult();
    fireEvent.click(control('sim.result.next'));
    expect(props.onNext).toHaveBeenCalledTimes(1);
  });
});

describe('control: sim.result.new-session', () => {
  it('requests a new session', () => {
    const props = renderResult();
    fireEvent.click(control('sim.result.new-session'));
    expect(props.onNewSession).toHaveBeenCalledTimes(1);
  });
});

describe('control: sim.result.heading', () => {
  it('projects the winner labels and pot', () => {
    const props = renderResult();
    const result = props.hand.result!;
    const winners = result.winners
      .map((seatId) => props.hand.seats[seatId]?.label ?? `Seat ${seatId}`)
      .join(', ');
    const heading = output('sim.result.heading');
    expect(heading).toHaveTextContent(winners || 'No winner');
    expect(heading).toHaveTextContent(`pot ${result.pot} chips`);
  });
});

describe('control: sim.result.net', () => {
  it('projects the net and final stack for every seat', () => {
    const props = renderResult();
    const result = props.hand.result!;
    const net = output('sim.result.net');
    expect(within(net).getAllByText(/^[+-]\d+$/)).toHaveLength(props.hand.seats.length);
    result.net.forEach((value, seatId) => {
      expect(net).toHaveTextContent(`${value >= 0 ? '+' : ''}${value}`);
      expect(net).toHaveTextContent(
        result.finalStacks[seatId]! <= 0
          ? `rebuy ${props.hand.seats[seatId]!.startingStack}`
          : `${result.finalStacks[seatId]} stack`,
      );
    });
  });
});

describe('control: sim.result.pots', () => {
  it('projects the settled pot layers and eligible seats', () => {
    const props = renderResult();
    const result = props.hand.result!;
    const pots = output('sim.result.pots');
    for (const layer of result.layers) {
      expect(pots).toHaveTextContent(`${layer.amount} chips`);
      expect(pots).toHaveTextContent(
        layer.eligibleSeatIds
          .map((seatId) => props.hand.seats[seatId]?.label ?? `Seat ${seatId}`)
          .join(', '),
      );
    }
  });
});

describe('control: sim.result.showdown', () => {
  it('projects each live seat showdown hand', () => {
    const props = renderResult();
    const showdown = output('sim.result.showdown');
    expect(showdown).toHaveTextContent('Showdown hands');
    expect(showdown).toHaveTextContent('Seat 1');
    expect(showdown).toHaveTextContent('Seat 2');
    expect(outputs('card.view', showdown)).toHaveLength(
      props.hand.result!.showdown!.reduce((sum, entry) => sum + entry.holeCards.length, 0),
    );
  });
});

describe('control: sim.result.footer', () => {
  it('reflects the table card visibility toggle', () => {
    renderResult({ showHands: false });
    expect(output('sim.result.footer')).toHaveTextContent('Cards stay hidden at the table');
  });

  it('reflects shown cards', () => {
    renderResult({ showHands: true });
    expect(output('sim.result.footer')).toHaveTextContent('Cards are shown at the table.');
  });
});
