// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL S-REDUCE S-PHASE
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { settledSession } from '../../test/fixtures/sim';
import { handAndReplay } from '../../test/fixtures/sim';
import { output, outputs } from '../../test/dom';
import { SimActionLog } from './SimActionLog';

describe('control: sim.log.head', () => {
  it('projects the hand number and seed', () => {
    const { hand, replay } = handAndReplay();
    render(<SimActionLog hand={hand} replay={replay} />);
    expect(output('sim.log.head')).toHaveTextContent(`Hand #${hand.handNumber}`);
    expect(output('sim.log.head')).toHaveTextContent(`seed ${hand.handSeed}`);
  });
});

describe('control: sim.log.rows', () => {
  it('groups each public action by street', () => {
    const { hand, replay } = handAndReplay(settledSession());
    render(<SimActionLog hand={hand} replay={replay} />);
    const rows = output('sim.log.rows');
    expect(rows.querySelectorAll('.sim-log-row')).toHaveLength(hand.actions.length);
    expect(rows).toHaveTextContent('Preflop');
    expect(rows).toHaveTextContent('Seat 1');
    expect(rows).toHaveTextContent('pot 30');
  });
});

describe('control: sim.log.empty', () => {
  it('reports no actions before the first decision', () => {
    const { hand, replay } = handAndReplay();
    render(<SimActionLog hand={hand} replay={replay} />);
    expect(outputs('sim.log.empty')).toHaveLength(1);
    expect(output('sim.log.empty')).toHaveTextContent('No actions yet.');
    expect(outputs('sim.log.rows')).toHaveLength(0);
  });
});
