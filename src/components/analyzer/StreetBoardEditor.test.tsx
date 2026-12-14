// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { parseCard, parseCards } from '../../engine/cards';
import { control, controls, output } from '../../test/dom';
import { StreetBoardEditor } from './StreetBoardEditor';

type User = ReturnType<typeof userEvent.setup>;

const FLOP = parseCards('As Kd 7c');
const TURN = parseCard('Qh');
const RIVER = parseCard('2s');
const EMPTY_BOARD = { flop: [], turn: null, river: null };
const FLOP_BOARD = { flop: FLOP, turn: null, river: null };
const FULL_BOARD = { flop: FLOP, turn: TURN, river: RIVER };

async function pickBoardCard(user: User, controlId: string, label: string): Promise<void> {
  await user.click(control(controlId));
  const card = controls('analyzer.board.choose-card').find(
    (entry) => entry.getAttribute('aria-label') === label,
  );
  if (!card) throw new Error(`Missing card button: ${label}`);
  await user.click(card);
}

describe('control: analyzer.board.clear', () => {
  it('emits an empty board', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StreetBoardEditor board={FULL_BOARD} used={new Set()} onChange={onChange} />);

    await user.click(control('analyzer.board.clear'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith({ flop: [], turn: null, river: null });
  });
});

describe('control: analyzer.board.add-flop', () => {
  it('appends a picked card to the flop', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StreetBoardEditor board={EMPTY_BOARD} used={new Set()} onChange={onChange} />);

    await user.click(control('analyzer.board.add-flop'));
    const cards = controls('analyzer.board.choose-card');
    expect(cards).toHaveLength(52);
    const ace = cards.find((entry) => entry.getAttribute('aria-label') === 'A♠');
    if (!ace) throw new Error('Missing card button: A♠');
    await user.click(ace);

    expect(onChange).toHaveBeenCalledWith({ flop: [parseCard('As')], turn: null, river: null });
  });
});

describe('control: analyzer.board.choose-card', () => {
  it('renders the 52 card buttons for the open picker', async () => {
    const user = userEvent.setup();
    render(<StreetBoardEditor board={EMPTY_BOARD} used={new Set()} onChange={vi.fn()} />);
    await user.click(control('analyzer.board.add-flop'));
    expect(controls('analyzer.board.choose-card')).toHaveLength(52);
  });
});

describe('control: analyzer.board.add-turn', () => {
  it('adds the turn only after a complete flop', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StreetBoardEditor board={FLOP_BOARD} used={new Set(FLOP)} onChange={onChange} />);

    await pickBoardCard(user, 'analyzer.board.add-turn', 'Q♥');

    expect(onChange).toHaveBeenCalledWith({ flop: FLOP, turn: TURN, river: null });
  });
});

describe('control: analyzer.board.add-river', () => {
  it('adds the river only after the turn', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <StreetBoardEditor
        board={{ flop: FLOP, turn: TURN, river: null }}
        used={new Set([...FLOP, TURN])}
        onChange={onChange}
      />,
    );

    await pickBoardCard(user, 'analyzer.board.add-river', '2♠');

    expect(onChange).toHaveBeenCalledWith({ flop: FLOP, turn: TURN, river: RIVER });
  });
});

describe('control: analyzer.board.remove-card', () => {
  it('removes a card and all later streets', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StreetBoardEditor board={FULL_BOARD} used={new Set()} onChange={onChange} />);

    const removers = controls('analyzer.board.remove-card');
    expect(removers).toHaveLength(5);
    await user.click(removers[0]!);

    expect(onChange).toHaveBeenCalledWith({
      flop: [parseCard('Kd'), parseCard('7c')],
      turn: null,
      river: null,
    });
  });
});

describe('control: analyzer.board.street', () => {
  it('projects the street rows and dealt cards', () => {
    render(<StreetBoardEditor board={FLOP_BOARD} used={new Set(FLOP)} onChange={vi.fn()} />);

    const street = output('analyzer.board.street');
    expect(street).toHaveTextContent('Flop');
    expect(street).toHaveTextContent('Turn');
    expect(street).toHaveTextContent('River');
    expect(street).toHaveTextContent('A♠');
    expect(street).toHaveTextContent('7♣');
  });
});
