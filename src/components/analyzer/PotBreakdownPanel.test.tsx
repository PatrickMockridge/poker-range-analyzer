// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT P-REIFY P-GUARD
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import type { Replay } from '../../engine/hand/types';
import { output, within } from '../../test/dom';
import { analyzerState, apply, derived, preflopState } from '../../test/fixtures/analyzer';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { PotBreakdownPanel } from './PotBreakdownPanel';

const state = preflopState();

function renderPanel(target: AnalyzerState = state) {
  const fixture = derived(target);
  render(<PotBreakdownPanel state={target} replay={fixture.replay} />);
  return fixture.replay;
}

describe('control: pots.gross', () => {
  it('renders the gross pot before settlement', () => {
    renderPanel();
    expect(output('pots.gross')).toHaveTextContent('gross 40');
  });
});

describe('control: pots.contributions', () => {
  it('renders each seat contribution, remaining stack, and status', () => {
    renderPanel();
    const rows = within(output('pots.contributions')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('You');
    expect(rows[0]).toHaveTextContent('20');
    expect(rows[0]).toHaveTextContent('980');
    expect(rows[0]).toHaveTextContent('live');
    expect(rows[1]).toHaveTextContent('Opponent 1');
  });
});

describe('control: pots.layers', () => {
  it('renders the main pot and its eligible players', () => {
    renderPanel();
    const layers = output('pots.layers');
    const rows = within(layers).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Main pot');
    expect(rows[0]).toHaveTextContent('40');
    expect(rows[0]).toHaveTextContent('You, Opponent 1');
  });
});

describe('control: pots.returns', () => {
  it('returns an uncalled raise to the bettor', () => {
    const raiseFold = apply(
      analyzerState(),
      { type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'raise', raiseTo: 100 },
      { type: 'ADD_ACTION', street: 'preflop', seatId: 1, kind: 'fold' },
    );
    renderPanel(raiseFold);
    const returns = output('pots.returns');
    const items = within(returns).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]).toHaveTextContent('You: 80');
    expect(output('pots.layers')).toHaveTextContent('Main pot');
    expect(output('pots.layers')).toHaveTextContent('You');
  });
});

describe('control: pots.dead', () => {
  it('reports dead chips when no live player is eligible for a layer', () => {
    const fixture = derived(state);
    const deadReplay: Replay = {
      ...fixture.replay,
      pot: { ...fixture.replay.pot, dead: 15 },
    };
    render(<PotBreakdownPanel state={state} replay={deadReplay} />);
    expect(output('pots.dead')).toHaveTextContent('15 chips are dead');
    expect(output('pots.dead')).toHaveTextContent('no live player is eligible');
  });
});
