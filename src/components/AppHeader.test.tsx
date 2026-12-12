// @spec U-CONTROL U-DISPATCH U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { SCENARIOS } from '../examples';
import { control, controls, output, outputs } from '../test/dom';
import { AppHeader } from './AppHeader';

function renderHeader(overrides: Partial<Parameters<typeof AppHeader>[0]> = {}) {
  const props = {
    subtitle: 'subtitle',
    badges: ['badge one', 'badge two'],
    precision: 'standard' as const,
    onPrecision: vi.fn(),
    seed: null,
    onSeed: vi.fn(),
    mode: 'analyzer' as const,
    onMode: vi.fn(),
    showExamples: true,
    loadedExample: null,
    onLoadExample: vi.fn(),
    exampleError: null,
    onDismissExampleError: vi.fn(),
    ...overrides,
  };
  render(<AppHeader {...props} />);
  return props;
}

describe('control: app.mode', () => {
  it('renders both mode buttons and dispatches the selected mode', () => {
    const props = renderHeader();
    const buttons = controls('app.mode');
    expect(buttons).toHaveLength(2);
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(buttons[1]).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(buttons[1]!);
    expect(props.onMode).toHaveBeenCalledWith('simulator');
  });

  it('is absent when no mode callback is supplied', () => {
    renderHeader({ onMode: undefined });
    expect(controls('app.mode')).toHaveLength(0);
  });
});

describe('control: app.example-select', () => {
  it('lists scenarios and loads the chosen id', () => {
    const props = renderHeader();
    const select = control('app.example-select') as HTMLSelectElement;
    fireEvent.change(select, { target: { value: SCENARIOS[0]!.id } });
    expect(props.onLoadExample).toHaveBeenCalledWith(SCENARIOS[0]!.id);
  });

  it('groups worked examples and drills', () => {
    renderHeader();
    const select = control('app.example-select') as HTMLSelectElement;
    expect(select.querySelectorAll('optgroup')).toHaveLength(2);
    expect(select.querySelector('optgroup[label="Worked examples"]')).not.toBeNull();
    expect(
      select.querySelector('optgroup[label="Drills"]')?.querySelectorAll('option'),
    ).toHaveLength(12);
  });
});

describe('control: app.example-book', () => {
  it('links the loaded scenario to its book chapter', () => {
    renderHeader({ loadedExample: 'holdem-turn-semi-bluff' });
    const link = control('app.example-book');
    expect(link.getAttribute('href')).toContain('book/examples/worked-holdem.html');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('is absent without a known example', () => {
    renderHeader();
    expect(controls('app.example-book')).toHaveLength(0);
  });
});

describe('control: app.precision', () => {
  it('projects the precision and emits changes', () => {
    const props = renderHeader({ precision: 'fast' });
    const select = control('app.precision') as HTMLSelectElement;
    expect(select.value).toBe('fast');
    fireEvent.change(select, { target: { value: 'precise' } });
    expect(props.onPrecision).toHaveBeenCalledWith('precise');
  });
});

describe('control: app.seed', () => {
  it('projects the seed and dispatches a whole number or null', () => {
    const props = renderHeader({ seed: 123 });
    const input = control('app.seed') as HTMLInputElement;
    expect(input.value).toBe('123');
    fireEvent.change(input, { target: { value: '456' } });
    expect(props.onSeed).toHaveBeenCalledWith(456);
    fireEvent.change(input, { target: { value: '' } });
    expect(props.onSeed).toHaveBeenCalledWith(null);
  });
});

describe('control: app.seed-error', () => {
  it('rejects an invalid seed without dispatching it', () => {
    const props = renderHeader({ seed: null });
    fireEvent.change(control('app.seed'), { target: { value: '-1' } });
    expect(output('app.seed-error')).toHaveTextContent('whole number');
    expect(props.onSeed).not.toHaveBeenCalled();
  });
});

describe('control: app.book-link', () => {
  it('links to the book in a new tab', () => {
    renderHeader();
    const link = control('app.book-link');
    expect(link.getAttribute('href')).toContain('book/');
    expect(link).toHaveAttribute('target', '_blank');
  });
});

describe('control: app.badges', () => {
  it('renders each badge', () => {
    renderHeader();
    expect(outputs('app.badges')).toHaveLength(2);
    expect(outputs('app.badges').map((node) => node.textContent)).toEqual([
      'badge one',
      'badge two',
    ]);
  });
});

describe('control: app.example-error', () => {
  it('renders the error notice', () => {
    renderHeader({ exampleError: 'bad example' });
    expect(output('app.example-error')).toHaveTextContent('bad example');
  });
});

describe('control: app.example-error.dismiss', () => {
  it('dismisses the example error', () => {
    const props = renderHeader({ exampleError: 'bad example' });
    fireEvent.click(control('app.example-error.dismiss'));
    expect(props.onDismissExampleError).toHaveBeenCalledTimes(1);
  });
});
