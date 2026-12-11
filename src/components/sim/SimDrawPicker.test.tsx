// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { drawSession } from '../../test/fixtures/sim';
import { control, controls } from '../../test/dom';
import { SimDrawPicker } from './SimDrawPicker';

function renderPicker() {
  const hand = drawSession().hand!;
  const onDraw = vi.fn();
  render(<SimDrawPicker hand={hand} seatId={0} onDraw={onDraw} />);
  return { hand, onDraw, cards: hand.currentHoleCards[0]! };
}

describe('control: sim.draw.card', () => {
  it('renders one toggle per hole card and toggles selection', () => {
    const { cards } = renderPicker();
    const toggles = controls('sim.draw.card');
    expect(toggles).toHaveLength(5);
    expect(toggles.map((toggle) => toggle.getAttribute('data-card'))).toEqual(cards.map(String));
    expect(toggles[0]).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(toggles[0]!);
    expect(toggles[0]).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(toggles[0]!);
    expect(toggles[0]).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('control: sim.draw.stand', () => {
  it('draws no cards when standing pat', () => {
    const { onDraw } = renderPicker();
    fireEvent.click(control('sim.draw.stand'));
    expect(onDraw).toHaveBeenCalledWith([]);
  });
});

describe('control: sim.draw.confirm', () => {
  it('confirms the selected discards and reports the count', () => {
    const { onDraw, cards } = renderPicker();
    const toggles = controls('sim.draw.card');
    fireEvent.click(toggles[0]!);
    fireEvent.click(toggles[2]!);
    expect(control('sim.draw.confirm')).toHaveTextContent('Draw 2');
    expect(control('sim.draw.confirm')).toHaveAttribute('aria-label', 'Draw 2');
    fireEvent.click(control('sim.draw.confirm'));
    expect(onDraw).toHaveBeenCalledWith([cards[0], cards[2]]);
  });

  it('confirms an empty selection', () => {
    const { onDraw } = renderPicker();
    expect(control('sim.draw.confirm')).toHaveTextContent('Draw 0');
    fireEvent.click(control('sim.draw.confirm'));
    expect(onDraw).toHaveBeenCalledWith([]);
  });
});
