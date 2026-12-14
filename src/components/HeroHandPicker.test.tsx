// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeCard } from '../engine/cards';
import { control, controls, output, outputs } from '../test/dom';
import { HeroHandPicker } from './HeroHandPicker';

type User = ReturnType<typeof userEvent.setup>;

const AS = makeCard(12, 3);
const KD = makeCard(11, 1);
const QH = makeCard(10, 2);

function cardButton(label: string): HTMLElement {
  const card = controls('hero.choose-card').find(
    (entry) => entry.getAttribute('aria-label') === label,
  );
  if (!card) throw new Error(`Missing card button: ${label}`);
  return card;
}

async function pickCard(user: User, label: string): Promise<void> {
  await user.click(control('hero.pick-card'));
  await user.click(cardButton(label));
}

describe('control: hero.pick-card', () => {
  it('opens the picker and commits a complete hand', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<HeroHandPicker hand={null} used={new Set()} onChange={onChange} slots={2} />);

    expect(controls('hero.pick-card')).toHaveLength(2);

    await user.click(control('hero.pick-card'));
    expect(controls('hero.choose-card')).toHaveLength(52);
    await user.click(cardButton('A♠'));
    expect(onChange).not.toHaveBeenCalled();

    await pickCard(user, 'K♦');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([AS, KD]);
  });

  it('honors used cards and the variant slot count', async () => {
    const user = userEvent.setup();
    render(<HeroHandPicker hand={null} used={new Set([AS])} onChange={vi.fn()} slots={4} />);

    expect(controls('hero.pick-card')).toHaveLength(4);
    await user.click(control('hero.pick-card'));
    expect(cardButton('A♠')).toBeDisabled();
    expect(cardButton('2♣')).not.toBeDisabled();
  });
});

describe('control: hero.choose-card', () => {
  it('stages a card while the empty hand is incomplete', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<HeroHandPicker hand={null} used={new Set()} onChange={onChange} slots={2} />);
    await user.click(control('hero.pick-card'));
    expect(controls('hero.choose-card')).toHaveLength(52);
    const ace = controls('hero.choose-card').find(
      (entry) => entry.getAttribute('aria-label') === 'A♠',
    );
    await user.click(ace!);
    expect(controls('hero.choose-card')).toHaveLength(0);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('control: hero.replace-card', () => {
  it('replaces a slot when a partially locked hand has empty slots', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <HeroHandPicker hand={[AS, KD]} used={new Set([AS, KD])} onChange={onChange} slots={4} />,
    );
    await user.click(control('hero.pick-card'));
    expect(controls('hero.replace-card')).toHaveLength(52);
    const queen = controls('hero.replace-card').find(
      (entry) => entry.getAttribute('aria-label') === 'Q♥',
    );
    await user.click(queen!);
    expect(onChange).toHaveBeenCalledWith([AS, KD, QH]);
  });
});

describe('control: hero.remove-card', () => {
  it('returns null when a locked card is removed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<HeroHandPicker hand={[AS, KD]} used={new Set()} onChange={onChange} />);

    const removers = controls('hero.remove-card');
    expect(removers).toHaveLength(2);
    expect(removers.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Remove A♠',
      'Remove K♦',
    ]);
    await user.click(removers[0]!);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('control: hero.unlock', () => {
  it('unlocks a committed hand and emits null', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<HeroHandPicker hand={[AS, KD]} used={new Set()} onChange={onChange} />);

    await user.click(control('hero.unlock'));

    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('control: hero.cards', () => {
  it('projects the locked cards per slot', () => {
    render(<HeroHandPicker hand={[AS, KD]} used={new Set()} onChange={vi.fn()} />);

    expect(output('hero.cards')).toHaveTextContent('A♠');
    expect(output('hero.cards')).toHaveTextContent('K♦');
    expect(outputs('card.view')).toHaveLength(2);
  });
});

describe('control: hero.post-draw-cards', () => {
  it('shows the resulting hand after an exact draw', () => {
    render(
      <HeroHandPicker
        hand={[AS, KD]}
        used={new Set()}
        onChange={vi.fn()}
        slots={2}
        postDrawHand={[AS, QH]}
      />,
    );

    expect(outputs('card.view')).toHaveLength(4);
    expect(output('hero.post-draw-cards')).toHaveTextContent('After draw');
    expect(output('hero.post-draw-cards')).toHaveTextContent('Q♥');
  });
});
