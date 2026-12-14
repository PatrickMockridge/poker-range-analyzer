// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { conditionDrawHand, type DrawBeliefNode } from '../../engine/belief/conditioningDraw';
import {
  conditionVariantHand,
  type VariantBeliefNode,
} from '../../engine/belief/conditioningVariant';
import { replayHand } from '../../engine/hand/replay';
import { parseCards } from '../../engine/cards';
import { classLabel } from '../../engine/variant/classes';
import type { AnalyzerAction, AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { apply, analyzerState } from '../../test/fixtures/analyzer';
import { output, outputs } from '../../test/dom';
import { VariantCompositionPanel } from './VariantCompositionPanel';

function omahaActionNode(): VariantBeliefNode {
  const state = apply(
    analyzerState(),
    { type: 'SET_VARIANT', variant: 'omaha-hilo' },
    {
      type: 'ADD_ACTION',
      street: 'preflop',
      seatId: 0,
      kind: 'call',
      amount: 10,
      range: { kind: 'carry' },
    },
  );
  const hand = toHandState(state);
  const { replay } = replayHand(hand);
  const conditioning = conditionVariantHand({
    hand,
    replay,
    profiles: new Map(Object.entries(state.profiles)),
    trust: state.trust,
  });
  return conditioning.seats[0]!.nodes.find((entry) => entry.actionId === 1)!;
}

function drawNode(): DrawBeliefNode {
  const actions: AnalyzerAction[] = [
    { type: 'SET_VARIANT', variant: 'five-card-draw' },
    { type: 'SET_SEAT_HAND', seatId: 0, hand: parseCards('As Kd Qh Jc 9s') },
    { type: 'ADD_ACTION', street: 'predraw', seatId: 0, kind: 'call', amount: 10 },
    { type: 'ADD_ACTION', street: 'predraw', seatId: 1, kind: 'check' },
    {
      type: 'ADD_ACTION',
      street: 'draw',
      seatId: 1,
      kind: 'draw',
      amount: 0,
      range: { kind: 'carry' },
      draw: { discardCount: 1 },
    },
  ];
  const state: AnalyzerState = apply(analyzerState(), ...actions);
  const hand = toHandState(state);
  const { replay } = replayHand(hand);
  const conditioning = conditionDrawHand({
    hand,
    replay,
    profiles: new Map(Object.entries(state.profiles)),
    trust: state.trust,
    samplesPerDraw: 20,
  });
  return conditioning.seats[1]!.nodes.find(
    (entry) => entry.actionId !== null && entry.street === 'draw',
  )!;
}

const VALID_CLASS_KEY = 'AAKK|2,2';

function renderComposite(
  node: VariantBeliefNode | DrawBeliefNode | null,
  variant: 'omaha-hilo' | 'five-card-draw' = 'omaha-hilo',
  overrides: Partial<Parameters<typeof VariantCompositionPanel>[0]> = {},
) {
  render(<VariantCompositionPanel variant={variant} node={node} {...overrides} />);
}

describe('control: variant.composition.empty', () => {
  it('prompts for a selection when no node is available', () => {
    renderComposite(null);
    expect(output('variant.composition.empty')).toHaveTextContent('Select a player or action');
  });
});

describe('control: variant.composition.combos', () => {
  it('projects posterior equivalent combos', () => {
    const node = omahaActionNode();
    renderComposite(node);
    expect(output('variant.composition.combos')).toHaveTextContent(
      `${node.compositionAfter.equivalentCombos.toFixed(1)} combos`,
    );
  });
});

describe('control: variant.composition.bars', () => {
  it('renders the four draw composition bars', () => {
    renderComposite(drawNode(), 'five-card-draw');
    const bars = outputs('variant.composition.bars');
    expect(bars).toHaveLength(1);
    expect(bars[0]).toHaveTextContent('Value');
    expect(bars[0]).toHaveTextContent('Medium');
    expect(bars[0]).toHaveTextContent('Draw');
    expect(bars[0]).toHaveTextContent('Air');
  });

  it('renders high and low bar groups for Omaha', () => {
    renderComposite(omahaActionNode());
    expect(outputs('variant.composition.bars')).toHaveLength(2);
  });
});

describe('control: variant.composition.draw-counts', () => {
  it('renders six model-implied draw-count bars that sum to one', () => {
    const node = drawNode();
    renderComposite(node, 'five-card-draw');
    const bars = output('variant.composition.draw-counts');
    expect(bars).toHaveTextContent('Stand pat');
    expect(bars).toHaveTextContent('Draw 5');
    const sum = node.compositionAfter.drawCounts.reduce((total, share) => total + share, 0);
    expect(sum).toBeCloseTo(1, 5);
  });
});

describe('control: variant.composition.observed-draw-count', () => {
  it('separates the observed public count from the model mix', () => {
    const node = drawNode();
    renderComposite(node, 'five-card-draw');
    expect(output('variant.composition.observed-draw-count')).toHaveTextContent(
      'Observed public draw count: 1',
    );
  });
});

describe('control: variant.composition.two-way', () => {
  it('projects the two-way high and low share for Omaha', () => {
    const node = omahaActionNode();
    renderComposite(node);
    expect(output('variant.composition.two-way')).toHaveTextContent('Two-way hands');
  });

  it('is absent for a draw composition', () => {
    renderComposite(drawNode(), 'five-card-draw');
    expect(outputs('variant.composition.two-way')).toHaveLength(0);
  });
});

describe('control: variant.composition.assumption', () => {
  it('projects the profile assumption and trust level', () => {
    renderComposite(omahaActionNode(), 'omaha-hilo', {
      profileLabel: 'Balanced',
      trust: 0.8,
    });
    const assumption = output('variant.composition.assumption');
    expect(assumption).toHaveTextContent('Assumption:');
    expect(assumption).toHaveTextContent('Balanced');
    expect(assumption).toHaveTextContent('trust 80%');
  });
});

describe('control: variant.composition.kept', () => {
  it('lists classes that gained share after the action', () => {
    const node = { ...omahaActionNode(), kept: [{ classKey: VALID_CLASS_KEY, delta: 0.05 }] };
    renderComposite(node);
    expect(output('variant.composition.kept')).toHaveTextContent(classLabel(VALID_CLASS_KEY));
    expect(output('variant.composition.kept')).toHaveTextContent('+5.0pp');
  });
});

describe('control: variant.composition.dropped', () => {
  it('lists classes that lost share after the action', () => {
    const node = { ...omahaActionNode(), dropped: [{ classKey: VALID_CLASS_KEY, delta: -0.02 }] };
    renderComposite(node);
    expect(output('variant.composition.dropped')).toHaveTextContent(classLabel(VALID_CLASS_KEY));
    expect(output('variant.composition.dropped')).toHaveTextContent('-2.0pp');
  });
});

describe('control: variant.composition.warnings', () => {
  it('renders node warnings', () => {
    const node = { ...omahaActionNode(), warnings: ['Prior range is empty at this node'] };
    renderComposite(node);
    expect(output('variant.composition.warnings')).toHaveTextContent(
      'Prior range is empty at this node',
    );
  });
});
