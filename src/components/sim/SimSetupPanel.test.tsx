// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { simTable } from '../../test/fixtures/sim';
import { control, controls, output } from '../../test/dom';
import type { SimTableConfig } from '../../sim/types';
import { SimSetupPanel } from './SimSetupPanel';

function renderSetup(
  overrides: Partial<Parameters<typeof SimSetupPanel>[0]> = {},
): ReturnType<typeof buildProps> {
  return buildProps(overrides);
}

function buildProps(overrides: Partial<Parameters<typeof SimSetupPanel>[0]>) {
  const props = {
    config: simTable(),
    open: true,
    hasHand: false,
    onToggle: vi.fn(),
    onStart: vi.fn(),
    ...overrides,
  };
  render(<SimSetupPanel {...props} />);
  return props;
}

function startedDraft(onStart: (config: SimTableConfig) => void): SimTableConfig {
  const call = vi.mocked(onStart).mock.calls[0];
  if (!call) throw new Error('onStart was not called');
  return call[0];
}

describe('control: sim.setup.toggle', () => {
  it('toggles the setup panel once a hand exists', () => {
    const props = renderSetup({ hasHand: true });
    const toggle = control('sim.setup.toggle');
    expect(toggle).toBeEnabled();
    expect(toggle).toHaveTextContent('Hide setup');
    fireEvent.click(toggle);
    expect(props.onToggle).toHaveBeenCalledTimes(1);
  });

  it('is disabled before the first hand', () => {
    renderSetup({ hasHand: false });
    expect(control('sim.setup.toggle')).toBeDisabled();
  });
});

describe('control: sim.setup.variant', () => {
  it('switches variant and derives fixed-limit betting for draw', () => {
    const props = renderSetup();
    const select = control('sim.setup.variant') as HTMLSelectElement;
    expect(select.value).toBe('holdem');
    fireEvent.change(select, { target: { value: 'five-card-draw' } });
    expect(select.value).toBe('five-card-draw');
    fireEvent.click(control('sim.setup.start'));
    const draft = startedDraft(props.onStart);
    expect(draft.variant).toBe('five-card-draw');
    expect(draft.betting).toBe('fixed-limit');
  });
});

describe('control: sim.setup.betting', () => {
  it('projects the betting structure and reveals fixed-limit fields', () => {
    const props = renderSetup();
    const select = control('sim.setup.betting') as HTMLSelectElement;
    expect(select.value).toBe('no-limit');
    expect(controls('sim.setup.fixed-limit')).toHaveLength(0);
    fireEvent.change(select, { target: { value: 'fixed-limit' } });
    expect(select.value).toBe('fixed-limit');
    expect(controls('sim.setup.fixed-limit')).toHaveLength(3);
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).betting).toBe('fixed-limit');
  });
});

describe('control: sim.setup.seats', () => {
  it('adds seats up to the requested count and clamps to two', () => {
    const props = renderSetup();
    const seats = control('sim.setup.seats') as HTMLInputElement;
    expect(seats.value).toBe('2');
    fireEvent.change(seats, { target: { value: '3' } });
    expect(controls('sim.setup.seat-label')).toHaveLength(3);
    fireEvent.change(seats, { target: { value: '1' } });
    expect(controls('sim.setup.seat-label')).toHaveLength(2);
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).seats).toHaveLength(2);
  });
});

describe('control: sim.setup.hero', () => {
  it('projects spectate and relabels seats when a hero is chosen', () => {
    const props = renderSetup();
    const select = control('sim.setup.hero') as HTMLSelectElement;
    expect(select.value).toBe('spectate');
    fireEvent.change(select, { target: { value: '1' } });
    expect(select.value).toBe('1');
    fireEvent.click(control('sim.setup.start'));
    const draft = startedDraft(props.onStart);
    expect(draft.heroSeatId).toBe(1);
    expect(draft.seats.map((seat) => seat.label)).toEqual(['Opponent 0', 'You']);
  });
});

describe('control: sim.setup.blinds', () => {
  it('edits the three blind fields into the starting draft', () => {
    const props = renderSetup();
    const fields = controls('sim.setup.blinds') as HTMLInputElement[];
    expect(fields).toHaveLength(3);
    expect(fields.map((field) => field.value)).toEqual(['10', '20', '0']);
    fireEvent.change(fields[0]!, { target: { value: '15' } });
    fireEvent.change(fields[1]!, { target: { value: '30' } });
    fireEvent.change(fields[2]!, { target: { value: '5' } });
    fireEvent.click(control('sim.setup.start'));
    const draft = startedDraft(props.onStart);
    expect([draft.smallBlind, draft.bigBlind, draft.ante]).toEqual([15, 30, 5]);
  });
});

describe('control: sim.setup.button', () => {
  it('projects the initial button and edits it', () => {
    const props = renderSetup();
    const select = control('sim.setup.button') as HTMLSelectElement;
    expect(select.value).toBe('0');
    fireEvent.change(select, { target: { value: '1' } });
    expect(select.value).toBe('1');
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).initialButtonSeatId).toBe(1);
  });
});

describe('control: sim.setup.seed', () => {
  it('projects the hand seed and edits it', () => {
    const config = simTable();
    const props = renderSetup({ config });
    const seed = control('sim.setup.seed') as HTMLInputElement;
    expect(seed.value).toBe(String(config.seed));
    fireEvent.change(seed, { target: { value: '424242' } });
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).seed).toBe(424242);
  });
});

describe('control: sim.setup.seed-random', () => {
  it('replaces the seed with a fresh integer', () => {
    const props = renderSetup();
    const seed = control('sim.setup.seed') as HTMLInputElement;
    const before = seed.value;
    fireEvent.click(control('sim.setup.seed-random'));
    fireEvent.click(control('sim.setup.start'));
    const draft = startedDraft(props.onStart);
    expect(Number.isInteger(draft.seed)).toBe(true);
    expect(String(draft.seed)).not.toBe(before);
  });
});

describe('control: sim.setup.fixed-limit', () => {
  it('edits small bet, big bet, and raise cap in fixed-limit mode', () => {
    const props = renderSetup();
    fireEvent.change(control('sim.setup.betting'), { target: { value: 'fixed-limit' } });
    const fields = controls('sim.setup.fixed-limit') as HTMLInputElement[];
    expect(fields.map((field) => field.value)).toEqual(['20', '40', '4']);
    fireEvent.change(fields[0]!, { target: { value: '30' } });
    fireEvent.change(fields[1]!, { target: { value: '60' } });
    fireEvent.change(fields[2]!, { target: { value: '5' } });
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).fixedLimit).toEqual({
      smallBet: 30,
      bigBet: 60,
      raiseCap: 5,
    });
  });
});

describe('control: sim.setup.seat-label', () => {
  it('edits the label for a specific seat', () => {
    const props = renderSetup();
    const labels = controls('sim.setup.seat-label') as HTMLInputElement[];
    expect(labels.map((label) => label.getAttribute('data-seat-id'))).toEqual(['0', '1']);
    fireEvent.change(labels[0]!, { target: { value: 'Alice' } });
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).seats[0]!.label).toBe('Alice');
  });
});

describe('control: sim.setup.seat-stack', () => {
  it('edits the starting stack for a specific seat', () => {
    const props = renderSetup();
    const stacks = controls('sim.setup.seat-stack') as HTMLInputElement[];
    expect(stacks[0]!.value).toBe('1000');
    fireEvent.change(stacks[1]!, { target: { value: '750' } });
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).seats[1]!.startingStack).toBe(750);
  });
});

describe('control: sim.setup.seat-style', () => {
  it('edits the style for a specific seat', () => {
    const props = renderSetup();
    const styles = controls('sim.setup.seat-style') as HTMLSelectElement[];
    fireEvent.change(styles[0]!, { target: { value: 'tight' } });
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).seats[0]!.style).toBe('tight');
  });
});

describe('control: sim.setup.seat-difficulty', () => {
  it('edits the difficulty for a specific seat', () => {
    const props = renderSetup();
    const difficulties = controls('sim.setup.seat-difficulty') as HTMLSelectElement[];
    fireEvent.change(difficulties[1]!, { target: { value: 'pro' } });
    fireEvent.click(control('sim.setup.start'));
    expect(startedDraft(props.onStart).seats[1]!.difficulty).toBe('pro');
  });
});

describe('control: sim.setup.start', () => {
  it('commits the whole edited draft when the table is valid', () => {
    const props = renderSetup();
    expect(control('sim.setup.start')).toHaveTextContent('Deal first hand');
    fireEvent.click(control('sim.setup.start'));
    expect(props.onStart).toHaveBeenCalledTimes(1);
    const draft = startedDraft(props.onStart);
    expect(draft.variant).toBe('holdem');
    expect(draft.seats).toHaveLength(2);
  });
});

describe('control: sim.setup.errors', () => {
  it('reports validation errors and disables start', () => {
    const base = simTable();
    renderSetup({ config: { ...base, seats: base.seats.slice(0, 1) } });
    expect(output('sim.setup.errors')).toHaveTextContent('The simulator supports 2 to 10 seats.');
    expect(control('sim.setup.start')).toBeDisabled();
  });
});
