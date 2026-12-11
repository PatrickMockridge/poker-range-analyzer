// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL
import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Replay } from '../../engine/hand/types';
import { analyzerState, apply, derived, preflopState } from '../../test/fixtures/analyzer';
import { controls, output, outputs } from '../../test/dom';
import { ActionTimeline } from './ActionTimeline';

function renderTimeline(patch: Partial<Replay> = {}) {
  const state = preflopState();
  const base = derived(state);
  const replay: Replay = { ...base.replay, ...patch };
  const onSelectAction = vi.fn();
  const onTruncate = vi.fn();
  render(
    <ActionTimeline
      state={state}
      replay={replay}
      conditioning={base.conditioning}
      onSelectAction={onSelectAction}
      onTruncate={onTruncate}
    />,
  );
  return { state, replay, onSelectAction, onTruncate };
}

function renderCraftedState(state: ReturnType<typeof analyzerState>, patch: Partial<Replay> = {}) {
  const base = derived(state);
  const replay: Replay = { ...base.replay, ...patch };
  const onSelectAction = vi.fn();
  const onTruncate = vi.fn();
  render(
    <ActionTimeline
      state={state}
      replay={replay}
      conditioning={base.conditioning}
      onSelectAction={onSelectAction}
      onTruncate={onTruncate}
    />,
  );
  return { state, replay, onSelectAction, onTruncate };
}

describe('control: analyzer.timeline.action', () => {
  it('selects the clicked action by id', async () => {
    const user = userEvent.setup();
    const { onSelectAction } = renderTimeline();

    const rows = controls('analyzer.timeline.action');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveAttribute('data-action-id', '1');

    await user.click(rows[0]!);

    expect(onSelectAction).toHaveBeenCalledTimes(1);
    expect(onSelectAction).toHaveBeenCalledWith(1);
  });
});

describe('control: analyzer.timeline.truncate', () => {
  it('truncates from the clicked action id', async () => {
    const user = userEvent.setup();
    const { onTruncate } = renderTimeline();

    const trims = controls('analyzer.timeline.truncate');
    expect(trims).toHaveLength(2);
    expect(trims[1]).toHaveAttribute('data-action-id', '2');

    await user.click(trims[1]!);

    expect(onTruncate).toHaveBeenCalledTimes(1);
    expect(onTruncate).toHaveBeenCalledWith(2);
  });
});

describe('control: analyzer.timeline.head', () => {
  it('projects street, pot, and actor', () => {
    const { replay } = renderTimeline();

    expect(output('analyzer.timeline.head')).toHaveTextContent(
      `${replay.street} · pot ${replay.grossPot}`,
    );
  });
});

describe('control: analyzer.timeline.dead', () => {
  it('warns when dead chips are detected', () => {
    const { replay } = derived(preflopState());
    renderTimeline({ pot: { ...replay.pot, dead: 45 } });

    expect(output('analyzer.timeline.dead')).toHaveTextContent('Dead chips detected (45)');
  });
});

describe('control: analyzer.timeline.rows', () => {
  it('projects one row group per street with actions', () => {
    renderTimeline();

    const rows = outputs('analyzer.timeline.rows');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Call 10');
    expect(rows[0]).toHaveTextContent('Check');
  });
});

describe('control: analyzer.timeline.errors', () => {
  it('projects the first replay error', () => {
    const state = apply(
      analyzerState(),
      { type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'raise', raiseTo: 60 },
      { type: 'ADD_ACTION', street: 'preflop', seatId: 1, kind: 'check' },
    );
    renderCraftedState(state);

    const errors = output('analyzer.timeline.errors');
    expect(errors).toHaveAttribute('role', 'alert');
    expect(errors).toHaveTextContent('ILLEGAL_CHECK');
    expect(errors).toHaveTextContent('cannot check facing a bet');
  });
});

describe('control: analyzer.timeline.handover', () => {
  it('projects the winner when everyone else folds', () => {
    const state = apply(
      analyzerState(),
      { type: 'ADD_ACTION', street: 'preflop', seatId: 0, kind: 'raise', raiseTo: 60 },
      { type: 'ADD_ACTION', street: 'preflop', seatId: 1, kind: 'fold' },
    );
    renderCraftedState(state);

    expect(output('analyzer.timeline.head')).toHaveTextContent('Hand complete');
    expect(output('analyzer.timeline.handover')).toHaveTextContent('You wins without showdown');
  });
});

describe('control: analyzer.timeline.empty', () => {
  it('prompts for the first action on an empty line', () => {
    renderCraftedState(analyzerState());

    expect(output('analyzer.timeline.empty')).toHaveTextContent('record the first action');
    expect(controls('analyzer.timeline.action')).toHaveLength(0);
  });
});
