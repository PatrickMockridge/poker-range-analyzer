// @spec U-CONTROL U-DISPATCH U-DISABLED U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { makeCard } from '../engine/cards';
import { control, controls } from '../test/dom';
import { CardPicker } from './CardPicker';

const TRIGGER = { controlId: 'hero.pick-card', cardControlId: 'hero.choose-card' };

describe('control: hero.pick-card', () => {
  it('opens and closes the 52-card dialog', () => {
    render(<CardPicker used={new Set()} onPick={vi.fn()} label="Pick a card" {...TRIGGER} />);
    const trigger = control('hero.pick-card');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(controls('hero.choose-card')).toHaveLength(52);
  });

  it('honors a host control id', () => {
    render(<CardPicker used={new Set()} onPick={vi.fn()} label="Pick" {...TRIGGER} />);
    expect(control('hero.pick-card')).toHaveTextContent('Pick');
  });

  it('opens a modal dialog with initial focus, Escape, and arrow navigation', () => {
    render(<CardPicker used={new Set()} onPick={vi.fn()} label="Pick a card" {...TRIGGER} />);
    const trigger = control('hero.pick-card');
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    const cards = controls('hero.choose-card');
    expect(document.activeElement).toBe(cards[0]);
    fireEvent.keyDown(cards[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(cards[1]);
    fireEvent.keyDown(cards[1]!, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});

describe('control: hero.choose-card', () => {
  it('disables used cards and returns the exact card', () => {
    const onPick = vi.fn();
    render(
      <CardPicker used={new Set([makeCard(12, 0)])} onPick={onPick} label="Pick" {...TRIGGER} />,
    );
    fireEvent.click(control('hero.pick-card'));
    const cards = controls('hero.choose-card');
    const selected = cards.find((card) => card.textContent === 'A')!;
    expect(selected).toBeDisabled();
    const other = cards.find((card) => card.textContent === 'K')!;
    expect(other).not.toBeDisabled();
    fireEvent.click(other);
    expect(onPick).toHaveBeenCalledWith(makeCard(11, 0));
  });
});
