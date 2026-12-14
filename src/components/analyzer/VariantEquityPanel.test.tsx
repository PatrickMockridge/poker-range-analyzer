// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { VariantEquityResult } from '../../engine/equity/variantEquity';
import { replayHand } from '../../engine/hand/replay';
import type { SparseBelief } from '../../engine/variant/types';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import type { WorkerJobState } from '../../state/jobReducer';
import { apply, analyzerState, jobState } from '../../test/fixtures/analyzer';
import { control, output } from '../../test/dom';
import { VariantEquityPanel } from './VariantEquityPanel';

const RESULT: VariantEquityResult = {
  variant: 'omaha-hilo',
  players: [
    {
      id: 0,
      label: 'You',
      equity: 0.6,
      chipsEv: 12.5,
      win: 0.55,
      tie: 0.05,
      ci95: 0.02,
      highEquity: 0.6,
      lowEquity: 0.3,
      scoop: 0.2,
      quartered: 0.05,
      byLayer: [12.5],
    },
    {
      id: 1,
      label: 'Opponent 1',
      equity: 0.4,
      chipsEv: 8,
      win: 0.4,
      tie: 0,
      ci95: 0.02,
      highEquity: 0.4,
      lowEquity: 0.1,
      scoop: 0.05,
      quartered: 0,
      byLayer: [8],
    },
  ],
  totalPot: 30,
  trials: 8000,
  seed: 1,
  hiLo: true,
  notes: ['Sampled 8000 Monte Carlo trials'],
};

function omahaState(): AnalyzerState {
  return apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' });
}

function drawState(): AnalyzerState {
  return apply(analyzerState(), { type: 'SET_VARIANT', variant: 'five-card-draw' });
}

function belief(holeSize = 4): SparseBelief {
  return { holeSize, comboIds: Uint32Array.of(0), weights: Float32Array.of(100) };
}

function emptyBelief(holeSize = 4): SparseBelief {
  return { holeSize, comboIds: new Uint32Array(0), weights: new Float32Array(0) };
}

function renderPanel(
  state: AnalyzerState,
  beliefs: SparseBelief[],
  signature = 'signature-1',
  job: WorkerJobState = jobState(),
) {
  const replay = replayHand(toHandState(state)).replay;
  const props = {
    state,
    replay,
    beliefs,
    signature,
    jobState: job,
    onRun: vi.fn(),
    onCancel: vi.fn(),
  };
  render(<VariantEquityPanel {...props} />);
  return props;
}

function liveBeliefs(state: AnalyzerState): SparseBelief[] {
  return state.seats.map(() => belief(state.variant === 'omaha-hilo' ? 4 : 5));
}

function emptyBeliefs(state: AnalyzerState): SparseBelief[] {
  return state.seats.map(() => emptyBelief(state.variant === 'omaha-hilo' ? 4 : 5));
}

describe('control: variant.equity.run', () => {
  it('dispatches a reified job config for a runnable Omaha state', () => {
    const state = omahaState();
    const props = renderPanel(state, liveBeliefs(state));
    fireEvent.click(control('variant.equity.run'));
    expect(props.onRun).toHaveBeenCalledTimes(1);
    const config = props.onRun.mock.calls[0]![0];
    expect(config.variant).toBe('omaha-hilo');
    expect(config.players).toHaveLength(2);
    expect(config.trials).toBe(8000);
  });

  it('is disabled when a live player has an empty range', () => {
    const state = omahaState();
    renderPanel(state, emptyBeliefs(state));
    expect(control('variant.equity.run')).toBeDisabled();
  });
});

describe('control: variant.equity.cancel', () => {
  it('cancels a running job', () => {
    const state = omahaState();
    const props = renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({
        status: 'running',
        signature: 'signature-1',
      }),
    );
    fireEvent.click(control('variant.equity.cancel'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('control: variant.equity.draw-note', () => {
  it('explains that pre-draw equity is unavailable', () => {
    const state = drawState();
    renderPanel(state, liveBeliefs(state));
    expect(output('variant.equity.draw-note')).toHaveTextContent('Run equity after the draw round');
  });
});

describe('control: variant.equity.pending-note', () => {
  it('names the postdraw actor whose action is still pending', () => {
    const state = apply(
      drawState(),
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
        draw: { discardCount: 0 },
      },
    ) as AnalyzerState;
    renderPanel(
      state,
      state.seats.map(() => belief(5)),
    );
    expect(output('variant.equity.pending-note')).toHaveTextContent(
      'Opponent 1 has not acted on the postdraw street',
    );
  });
});

describe('control: variant.equity.beliefs-note', () => {
  it('requires a non-empty range for every live player', () => {
    const state = omahaState();
    renderPanel(state, emptyBeliefs(state));
    expect(output('variant.equity.beliefs-note')).toHaveTextContent(
      'Every live player needs a non-empty range',
    );
  });
});

describe('control: variant.equity.stale', () => {
  it('warns when the captured signature no longer matches', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-new',
      jobState({ status: 'done', result: RESULT, signature: 'signature-old' }),
    );
    expect(output('variant.equity.stale')).toHaveTextContent('Inputs changed');
  });

  it('is absent when the signatures match', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({ status: 'done', result: RESULT, signature: 'signature-1' }),
    );
    expect(document.querySelector('[data-output-id="variant.equity.stale"]')).toBeNull();
  });
});

describe('control: variant.equity.progress', () => {
  it('projects trial progress while the job runs', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({
        status: 'running',
        signature: 'signature-1',
        progress: { done: 100, total: 200, elapsedMs: 1000 },
      }),
    );
    expect(output('variant.equity.progress')).toHaveTextContent('100 / 200 trials');
  });
});

describe('control: variant.equity.error', () => {
  it('projects the job error code and message', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({
        status: 'error',
        signature: 'signature-1',
        error: { code: 'INVALID_BOARD', message: 'bad board' },
      }),
    );
    expect(output('variant.equity.error')).toHaveTextContent('INVALID_BOARD: bad board');
  });
});

describe('control: variant.equity.table', () => {
  it('projects player equities and hi-lo columns', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({ status: 'done', result: RESULT, signature: 'signature-1' }),
    );
    const table = output('variant.equity.table');
    const headers = Array.from(table.querySelectorAll('th')).map((th) => th.textContent);
    expect(headers).toEqual([
      'Player',
      'Equity',
      'High',
      'Low',
      'Scoop',
      'Quartered',
      'Chips',
      '±95% CI (pp)',
    ]);
    const rows = table.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('You');
    expect(rows[0]).toHaveTextContent('60.0%');
    expect(rows[0]).toHaveTextContent('12.5');
    expect(rows[1]).toHaveTextContent('Opponent 1');
  });
});

describe('control: variant.equity.notes', () => {
  it('projects result notes', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({ status: 'done', result: RESULT, signature: 'signature-1' }),
    );
    expect(output('variant.equity.notes')).toHaveTextContent('Sampled 8000 Monte Carlo trials');
  });
});
