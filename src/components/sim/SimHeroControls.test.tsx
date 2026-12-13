// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-RESPONSE U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { appendAction, deriveReplay } from '../../sim/machine';
import type { SimHand } from '../../sim/types';
import { heroSession, simSession } from '../../test/fixtures/sim';
import { control, controls, output } from '../../test/dom';
import { SimHeroControls } from './SimHeroControls';

function checked(hand: SimHand, choice: Parameters<typeof appendAction>[1]): SimHand {
  const next = appendAction(hand, choice);
  if (!next.ok) throw next.error;
  return next.hand;
}

/** Heads-up hero hand that has reached the flop with a check/bet decision. */
function flopHeroHand(): SimHand {
  let hand = heroSession().hand!;
  hand = checked(hand, { kind: 'call', amount: 10 });
  hand = checked(hand, { kind: 'check' });
  return checked(hand, { kind: 'check' });
}

function renderHero(hand: SimHand = heroSession().hand!, autoPlay = false) {
  const { replay } = deriveReplay(hand);
  const onAction = vi.fn();
  render(<SimHeroControls hand={hand} replay={replay} autoPlay={autoPlay} onAction={onAction} />);
  return { onAction, hand, replay };
}

function fractionButton(fraction: number): HTMLElement {
  const button = controls('sim.hero.bet-fraction').find(
    (entry) => entry.getAttribute('data-fraction') === String(fraction),
  );
  if (!button) throw new Error(`Missing bet fraction ${fraction}`);
  return button;
}

function raiseFractionButton(fraction: number): HTMLElement {
  const button = controls('sim.hero.raise-fraction').find(
    (entry) => entry.getAttribute('data-fraction') === String(fraction),
  );
  if (!button) throw new Error(`Missing raise fraction ${fraction}`);
  return button;
}

describe('control: sim.hero.fold', () => {
  it('emits a fold choice', () => {
    const props = renderHero();
    fireEvent.click(control('sim.hero.fold'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'fold' });
  });
});

describe('control: sim.hero.check', () => {
  it('emits a check choice once the flop is dealt', () => {
    const props = renderHero(flopHeroHand());
    fireEvent.click(control('sim.hero.check'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'check' });
  });
});

describe('control: sim.hero.call', () => {
  it('projects and emits the call price', () => {
    const props = renderHero();
    expect(control('sim.hero.call')).toHaveTextContent('Call 10');
    fireEvent.click(control('sim.hero.call'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'call', amount: 10 });
  });
});

describe('control: sim.hero.bet-slider', () => {
  it('projects the legal range and updates the draft amount', () => {
    const props = renderHero(flopHeroHand());
    const slider = control('sim.hero.bet-slider') as HTMLInputElement;
    expect([slider.min, slider.max, slider.value]).toEqual(['20', '980', '20']);
    fireEvent.change(slider, { target: { value: '100' } });
    expect(control('sim.hero.bet-confirm')).toHaveTextContent('Bet 100');
    fireEvent.click(control('sim.hero.bet-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'bet', amount: 100 });
  });
});

describe('control: sim.hero.bet-chart', () => {
  it('grows the bet bar and shrinks the stack bar with the slider (U-RESPONSE)', () => {
    renderHero(flopHeroHand());
    const chart = output('sim.hero.bet-chart');
    const amount = () => chart.querySelector('[data-amount]')!;
    const remaining = () => chart.querySelector('[data-remaining]')!;
    const beforeAmount = amount().getAttribute('data-amount');
    const beforeRemaining = remaining().getAttribute('data-remaining');
    const slider = control('sim.hero.bet-slider') as HTMLInputElement;
    expect(document.getElementById(slider.getAttribute('aria-controls')!)).toBe(chart);

    fireEvent.change(slider, { target: { value: '100' } });

    expect(amount()).toHaveAttribute('data-amount', '100');
    expect(amount()).not.toHaveAttribute('data-amount', beforeAmount!);
    expect(remaining()).not.toHaveAttribute('data-remaining', beforeRemaining!);
    expect(control('sim.hero.bet-confirm')).toHaveTextContent('Bet 100');
  });
});

describe('control: sim.hero.bet-fraction', () => {
  it('sets a pot fraction and confirms that amount', () => {
    const props = renderHero(flopHeroHand());
    expect(controls('sim.hero.bet-fraction')).toHaveLength(4);
    fireEvent.click(fractionButton(1));
    expect(control('sim.hero.bet-confirm')).toHaveTextContent('Bet 40');
    fireEvent.click(control('sim.hero.bet-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'bet', amount: 40 });
  });
});

describe('control: sim.hero.bet-allin', () => {
  it('sets the maximum bet and confirms it', () => {
    const props = renderHero(flopHeroHand());
    fireEvent.click(control('sim.hero.bet-allin'));
    expect(control('sim.hero.bet-confirm')).toHaveTextContent('Bet 980');
    fireEvent.click(control('sim.hero.bet-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'bet', amount: 980 });
  });
});

describe('control: sim.hero.bet-confirm', () => {
  it('emits the current draft bet amount', () => {
    const props = renderHero(flopHeroHand());
    fireEvent.click(control('sim.hero.bet-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'bet', amount: 20 });
  });
});

describe('control: sim.hero.raise-slider', () => {
  it('projects the legal raise range and updates the draft', () => {
    const props = renderHero();
    const slider = control('sim.hero.raise-slider') as HTMLInputElement;
    expect([slider.min, slider.max, slider.value]).toEqual(['40', '1000', '40']);
    fireEvent.change(slider, { target: { value: '120' } });
    expect(control('sim.hero.raise-confirm')).toHaveTextContent('Raise to 120');
    fireEvent.click(control('sim.hero.raise-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'raise', raiseTo: 120 });
  });
});

describe('control: sim.hero.raise-chart', () => {
  it('updates the raise sizing bars with the slider (U-RESPONSE)', () => {
    renderHero();
    const chart = output('sim.hero.raise-chart');
    const amount = () => chart.querySelector('[data-amount]')!;
    const remaining = () => chart.querySelector('[data-remaining]')!;
    const beforeRemaining = remaining().getAttribute('data-remaining');
    const slider = control('sim.hero.raise-slider') as HTMLInputElement;
    expect(document.getElementById(slider.getAttribute('aria-controls')!)).toBe(chart);

    fireEvent.change(slider, { target: { value: '120' } });

    expect(amount()).toHaveAttribute('data-amount', '110');
    expect(remaining()).not.toHaveAttribute('data-remaining', beforeRemaining!);
    expect(control('sim.hero.raise-confirm')).toHaveTextContent('Raise to 120');
  });
});

describe('control: sim.hero.raise-fraction', () => {
  it('sets a pot fraction and confirms that raise-to amount', () => {
    const props = renderHero();
    expect(controls('sim.hero.raise-fraction')).toHaveLength(4);
    fireEvent.click(raiseFractionButton(1));
    expect(control('sim.hero.raise-confirm')).toHaveTextContent('Raise to 50');
    fireEvent.click(control('sim.hero.raise-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'raise', raiseTo: 50 });
  });
});

describe('control: sim.hero.raise-allin', () => {
  it('sets the maximum raise and confirms it', () => {
    const props = renderHero();
    fireEvent.click(control('sim.hero.raise-allin'));
    expect(control('sim.hero.raise-confirm')).toHaveTextContent('Raise to 1000');
    fireEvent.click(control('sim.hero.raise-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'raise', raiseTo: 1000 });
  });
});

describe('control: sim.hero.raise-confirm', () => {
  it('emits the minimum raise-to amount by default', () => {
    const props = renderHero();
    fireEvent.click(control('sim.hero.raise-confirm'));
    expect(props.onAction).toHaveBeenCalledWith({ kind: 'raise', raiseTo: 40 });
  });
});

describe('control: sim.hero.badge', () => {
  it('projects the acting hero label', () => {
    renderHero();
    expect(output('sim.hero.badge')).toHaveTextContent('Seat 1');
  });
});

describe('control: sim.hero.committed', () => {
  it('projects chips committed this street', () => {
    renderHero();
    expect(output('sim.hero.committed')).toHaveTextContent('You have 10 committed this street.');
  });
});

describe('control: sim.hero.waiting', () => {
  it('explains spectating when there is no hero seat', () => {
    renderHero(simSession().hand!);
    expect(output('sim.hero.waiting')).toHaveTextContent(
      'Spectating: every seat is AI-controlled.',
    );
  });

  it('explains auto-play while the hero is to act', () => {
    renderHero(heroSession().hand!, true);
    expect(output('sim.hero.waiting')).toHaveTextContent('Hero auto-play is on.');
  });

  it('waits for the table when an opponent is to act', () => {
    const hand = checked(heroSession().hand!, { kind: 'call', amount: 10 });
    renderHero(hand);
    expect(output('sim.hero.waiting')).toHaveTextContent('Waiting for the table.');
  });
});
