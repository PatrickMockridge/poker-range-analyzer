// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { parseCards } from '../../engine/cards';
import { replayHand } from '../../engine/hand/replay';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { apply, analyzerState } from '../../test/fixtures/analyzer';
import { controls, outputs } from '../../test/dom';
import { VariantActionTimeline } from './VariantActionTimeline';
import type { SeatComposition } from './VariantSeatStrip';

function omahaState(): AnalyzerState {
  return apply(
    analyzerState(),
    { type: 'SET_VARIANT', variant: 'omaha-hilo' },
    { type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'call', amount: 10 },
    { type: 'ADD_ACTION', street: 'preflop', seatId: 1, kind: 'check' },
  );
}

function drawTimelineState(replacements: boolean): AnalyzerState {
  return apply(
    analyzerState(),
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
      draw: { discardCount: 0 },
    },
    {
      type: 'ADD_ACTION',
      street: 'draw',
      seatId: 0,
      kind: 'draw',
      amount: 0,
      range: { kind: 'carry' },
      draw: replacements
        ? {
            discardCount: 1,
            discards: parseCards('9s'),
            replacements: parseCards('2h'),
            replacementSource: 'exact',
          }
        : {
            discardCount: 1,
            discards: parseCards('9s'),
            replacementSource: 'sampled',
          },
    },
  ) as AnalyzerState;
}

function renderTimeline(
  state: AnalyzerState = omahaState(),
  compositions?: ReadonlyMap<number, SeatComposition>,
) {
  const replay = replayHand(toHandState(state)).replay;
  const props = {
    state,
    replay,
    compositions,
    onSelectAction: vi.fn(),
    onTruncate: vi.fn(),
  };
  render(<VariantActionTimeline {...props} />);
  return props;
}

describe('control: variant.timeline.action', () => {
  it('renders one row per action and dispatches the clicked action id', () => {
    const props = renderTimeline();
    const rows = controls('variant.timeline.action');
    expect(rows).toHaveLength(2);
    expect(rows.map((row) => Number(row.dataset.actionId))).toEqual([1, 2]);
    expect(rows[0]).toHaveTextContent('You');
    expect(rows[0]).toHaveTextContent('Call 10');
    expect(rows[1]).toHaveTextContent('Opponent 1');
    expect(rows[1]).toHaveTextContent('Check');
    fireEvent.click(rows[1]!);
    expect(props.onSelectAction).toHaveBeenCalledWith(2);
  });

  it('marks the selected action from state', () => {
    const base = omahaState();
    const state: AnalyzerState = { ...base, ui: { ...base.ui, selectedActionId: 2 } };
    renderTimeline(state);
    const rows = controls('variant.timeline.action');
    expect(rows[1]!.closest('.timeline-row')).toHaveClass('selected');
    expect(rows[0]!.closest('.timeline-row')).not.toHaveClass('selected');
  });
});

describe('control: variant.timeline.truncate', () => {
  it('dispatches truncation from the clicked action id', () => {
    const props = renderTimeline();
    const truncate = controls('variant.timeline.truncate');
    expect(truncate).toHaveLength(2);
    expect(truncate[0]).toHaveAttribute('aria-label', 'Remove Call 10 and later actions');
    fireEvent.click(truncate[0]!);
    expect(props.onTruncate).toHaveBeenCalledWith(1);
  });
});

describe('control: variant.timeline.composition', () => {
  it('projects an inline composition for actions that have one', () => {
    const compositions = new Map<number, SeatComposition>([
      [1, { value: 0.5, medium: 0.25, draw: 0.25, air: 0 }],
    ]);
    renderTimeline(omahaState(), compositions);
    const inline = outputs('variant.timeline.composition');
    expect(inline).toHaveLength(1);
    expect(inline[0]).toHaveAttribute('aria-label', 'Value 50%, medium 25%, draw 25%, air 0%');
  });

  it('renders no composition output without a map entry', () => {
    renderTimeline();
    expect(outputs('variant.timeline.composition')).toHaveLength(0);
  });
});

describe('control: variant.timeline.draw-exchange', () => {
  it('shows exact discards and replacements', () => {
    renderTimeline(drawTimelineState(true));
    const badges = outputs('variant.timeline.draw-exchange');
    expect(badges).toHaveLength(1);
    expect(badges[0]).toHaveTextContent('exact 9♠ → 2♥');
  });

  it('marks known discards with sampled replacements without claiming exactness', () => {
    renderTimeline(drawTimelineState(false));
    const badges = outputs('variant.timeline.draw-exchange');
    expect(badges).toHaveLength(1);
    expect(badges[0]).toHaveTextContent('sampled 9♠');
    expect(badges[0]).not.toHaveTextContent('exact');
  });
});
