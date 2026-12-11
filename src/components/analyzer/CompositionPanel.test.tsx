// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT P-REIFY P-GUARD
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { BUCKET_LABELS } from '../../engine/belief/buckets';
import type { BeliefNode } from '../../engine/belief/conditioning';
import { classLabel } from '../../engine/range';
import { pct } from '../../lib/format';
import { output, outputs, within } from '../../test/dom';
import { apply, derived, flopState, preflopState } from '../../test/fixtures/analyzer';
import { CompositionPanel } from './CompositionPanel';

function compositionFixture() {
  const state = preflopState();
  const { conditioning } = derived(state);
  const node = conditioning.seats[0]!.nodes.at(-1)!;
  const profile = state.profiles[state.seats[0]!.profileId]!;
  return { state, node, profile };
}

// A postflop model action changes the posterior, so kept/dropped are non-empty.
function modelActionFixture() {
  const state = apply(
    flopState(),
    { type: 'ADD_ACTION', street: 'flop', seatId: 1, kind: 'check' },
    { type: 'ADD_ACTION', street: 'flop', seatId: 0, kind: 'check' },
  );
  const { conditioning } = derived(state);
  const node = conditioning.seats[0]!.nodes.at(-1)!;
  const profile = state.profiles[state.seats[0]!.profileId]!;
  return { state, node, profile };
}

const base = compositionFixture();
const modeled = modelActionFixture();

function renderPanel(node: BeliefNode = base.node, profile = base.profile) {
  render(<CompositionPanel node={node} profile={profile} trust={base.state.trust} />);
}

describe('control: analyzer.composition.empty', () => {
  it('prompts for a selection when no node is selected', () => {
    render(<CompositionPanel node={null} profile={base.profile} trust={base.state.trust} />);
    expect(output('analyzer.composition.empty')).toHaveTextContent(
      'Select a player or action to see its range composition.',
    );
  });
});

describe('control: analyzer.composition.combos', () => {
  it('renders the posterior equivalent combos', () => {
    renderPanel();
    expect(output('analyzer.composition.combos')).toHaveTextContent(
      `${base.node.compositionAfter.equivalentCombos.toFixed(1)} combos`,
    );
  });
});

describe('control: analyzer.composition.bars', () => {
  it('renders one labelled bar per composition bucket', () => {
    renderPanel();
    const bars = output('analyzer.composition.bars');
    for (const label of BUCKET_LABELS) {
      expect(bars).toHaveTextContent(label);
    }
    expect(bars).toHaveTextContent(pct(base.node.compositionAfter.value));
    expect(bars).toHaveTextContent(pct(base.node.compositionAfter.medium));
    expect(bars).toHaveTextContent(pct(base.node.compositionAfter.draw));
    expect(bars).toHaveTextContent(pct(base.node.compositionAfter.air));
  });
});

describe('control: analyzer.composition.assumption', () => {
  it('states the policy profile and trust used for model updates', () => {
    renderPanel();
    const assumption = output('analyzer.composition.assumption');
    expect(assumption).toHaveTextContent(base.profile.label);
    expect(assumption).toHaveTextContent(`trust ${(base.state.trust * 100).toFixed(0)}%`);
    expect(assumption).toHaveTextContent(base.profile.description);
  });
});

describe('control: analyzer.composition.kept', () => {
  it('lists the classes the action kept more of', () => {
    renderPanel(modeled.node, modeled.profile);
    const kept = output('analyzer.composition.kept');
    const items = within(kept).getAllByRole('listitem');
    expect(items).toHaveLength(modeled.node.kept.length);
    expect(items.length).toBeGreaterThan(0);
    const first = modeled.node.kept[0]!;
    expect(items[0]).toHaveTextContent(classLabel(first.classId));
    expect(items[0]).toHaveTextContent(`+${(first.delta * 100).toFixed(1)}pp`);
  });
});

describe('control: analyzer.composition.dropped', () => {
  it('lists the classes the action dropped more of', () => {
    renderPanel(modeled.node, modeled.profile);
    const dropped = output('analyzer.composition.dropped');
    const items = within(dropped).getAllByRole('listitem');
    expect(items).toHaveLength(modeled.node.dropped.length);
    expect(items.length).toBeGreaterThan(0);
    const first = modeled.node.dropped[0]!;
    expect(items[0]).toHaveTextContent(classLabel(first.classId));
    expect(items[0]).toHaveTextContent(`${(first.delta * 100).toFixed(1)}pp`);
  });
});

describe('control: analyzer.composition.warnings', () => {
  it('renders every node warning', () => {
    const warnings = [
      'Posterior range is empty; carrying the prior instead',
      'Known hand; the observed action does not change it',
    ];
    renderPanel({ ...base.node, warnings });
    const list = outputs('analyzer.composition.warnings');
    expect(list).toHaveLength(1);
    expect(within(list[0]!).getAllByRole('listitem')).toHaveLength(warnings.length);
    for (const warning of warnings) {
      expect(list[0]).toHaveTextContent(warning);
    }
  });
});
