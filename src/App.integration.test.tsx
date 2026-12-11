// @spec U-CONTROL U-OUTPUT U-DISPATCH L-PROJ P-REIFY
import { describe, expect, it } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import App from './App';
import { control, controls, output } from './test/dom';

describe('control: analyzer.glossary', () => {
  it('renders the analyzer glossary in analyzer mode', () => {
    render(<App />);
    expect(output('analyzer.glossary')).toHaveTextContent('Plain terms');
  });
});

describe('control: analyzer.replay-error', () => {
  it('is absent when the default replay is valid', () => {
    render(<App />);
    expect(document.querySelector('[data-output-id="analyzer.replay-error"]')).toBeNull();
  });
});

describe('App mode navigation', () => {
  it('switches to the simulator shell and back', () => {
    render(<App />);
    const mode = controls('app.mode');
    expect(mode).toHaveLength(2);
    fireEvent.click(mode[1]!);
    expect(output('sim.footer')).toHaveTextContent('Watch the inference');
    expect(control('sim.setup.start')).toBeInTheDocument();
    fireEvent.click(controls('app.mode')[0]!);
    expect(output('analyzer.glossary')).toBeInTheDocument();
  });
});
