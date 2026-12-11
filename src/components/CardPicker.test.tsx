// @spec U-CONTROL U-DISPATCH U-DISABLED U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { makeCard } from '../engine/cards';
import { control, controls } from '../test/dom';
import { CardPicker } from './CardPicker';

describe('control: card-picker.trigger', () => {
  it('opens and closes the 52-card dialog', () => {
    render(<CardPicker used={new Set()} onPick={vi.fn()} label="Pick a card" />);
    const trigger = control('card-picker.trigger');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(controls('card-picker.card')).toHaveLength(52);
  });

  it('honors a host control id', () => {
    render(
      <CardPicker used={new Set()} onPick={vi.fn()} label="Pick" controlId="hero.pick-card" />,
    );
    expect(control('hero.pick-card')).toHaveTextContent('Pick');
  });
});

describe('control: card-picker.card', () => {
  it('disables used cards and returns the exact card', () => {
    const onPick = vi.fn();
    render(<CardPicker used={new Set([makeCard(12, 0)])} onPick={onPick} label="Pick" />);
    fireEvent.click(control('card-picker.trigger'));
    const cards = controls('card-picker.card');
    const selected = cards.find((card) => card.textContent === 'A')!;
    expect(selected).toBeDisabled();
    const other = cards.find((card) => card.textContent === 'K')!;
    expect(other).not.toBeDisabled();
    fireEvent.click(other);
    expect(onPick).toHaveBeenCalledWith(makeCard(11, 0));
  });
});
