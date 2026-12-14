// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT U-LOCAL L-VARIANT
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { VariantEvReport } from '../../engine/ev/variantCandidateEv';
import { replayHand } from '../../engine/hand/replay';
import type { SparseBelief } from '../../engine/variant/types';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import type { WorkerJobState } from '../../state/jobReducer';
import { apply, analyzerState, jobState } from '../../test/fixtures/analyzer';
import { control, output } from '../../test/dom';
import { VariantEvPanel } from './VariantEvPanel';

const RESULT: VariantEvReport = {
  variant: 'omaha-hilo',
  heroId: 0,
  candidates: [
    {
      id: 'call-10',
      label: 'Call 10',
      kind: 'call',
      ev: 1.25,
      ci95: 0.5,
      foldEquity: 0.1,
      foldEv: 0,
      calledEv: 1.25,
      callProbability: 0.9,
      requiredEquity: 0.25,
      heroHighShare: 0.55,
      heroLowShare: 0.2,
    },
  ],
  trials: 4000,
  seed: 1,
  hiLo: true,
  notes: ['One-street model'],
};

function omahaState(): AnalyzerState {
  return apply(analyzerState(), { type: 'SET_VARIANT', variant: 'omaha-hilo' });
}

function belief(holeSize = 4): SparseBelief {
  return { holeSize, comboIds: Uint32Array.of(0), weights: Float32Array.of(100) };
}

function drawPendingState(): AnalyzerState {
  return apply(
    analyzerState(),
    { type: 'SET_VARIANT', variant: 'five-card-draw' },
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
}

function emptyBelief(): SparseBelief {
  return { holeSize: 4, comboIds: new Uint32Array(0), weights: new Float32Array(0) };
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
  render(<VariantEvPanel {...props} />);
  return props;
}

function liveBeliefs(state: AnalyzerState): SparseBelief[] {
  return state.seats.map(() => belief());
}

describe('control: variant.ev.run', () => {
  it('dispatches a reified candidate job for a runnable Omaha state', () => {
    const state = omahaState();
    const props = renderPanel(state, liveBeliefs(state));
    fireEvent.click(control('variant.ev.run'));
    expect(props.onRun).toHaveBeenCalledTimes(1);
    const config = props.onRun.mock.calls[0]![0];
    expect(config.variant).toBe('omaha-hilo');
    expect(config.heroId).toBe(0);
    expect(config.candidates.length).toBeGreaterThan(0);
    expect(config.trials).toBe(4000);
  });

  it('is disabled when no live player has a range', () => {
    const state = omahaState();
    renderPanel(
      state,
      state.seats.map(() => emptyBelief()),
    );
    expect(control('variant.ev.run')).toBeDisabled();
  });

  it('runs at the start of postdraw and names the pending actor', () => {
    const state = drawPendingState();
    const props = renderPanel(
      state,
      state.seats.map(() => belief(5)),
    );
    expect(output('variant.ev.hero-badge')).toHaveTextContent('EV for Opponent 1');
    expect(control('variant.ev.run')).not.toBeDisabled();
    fireEvent.click(control('variant.ev.run'));
    expect(props.onRun).toHaveBeenCalledTimes(1);
    expect(props.onRun.mock.calls[0]![0].heroId).toBe(1);
  });
});

describe('control: variant.ev.bucket-note', () => {
  it('explains the draw response scale at the point of use', () => {
    const state = drawPendingState();
    renderPanel(
      state,
      state.seats.map(() => belief(5)),
    );
    expect(output('variant.ev.bucket-note')).toHaveTextContent('any pair is Medium');
    expect(output('variant.ev.bucket-note')).toHaveTextContent('queens or better');
  });
});

describe('control: variant.ev.cancel', () => {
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
    fireEvent.click(control('variant.ev.cancel'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('control: variant.ev.hero-badge', () => {
  it('projects the seat whose turn it is', () => {
    const state = omahaState();
    renderPanel(state, liveBeliefs(state));
    expect(output('variant.ev.hero-badge')).toHaveTextContent('EV for You');
  });
});

describe('control: variant.ev.notes', () => {
  it('explains the readiness gap when a range is empty', () => {
    const state = omahaState();
    renderPanel(
      state,
      state.seats.map(() => emptyBelief()),
    );
    expect(output('variant.ev.notes')).toHaveTextContent(
      'Every live player needs a non-empty range',
    );
  });
});

describe('control: variant.ev.stale', () => {
  it('warns when the captured signature no longer matches', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-new',
      jobState({ status: 'done', result: RESULT, signature: 'signature-old' }),
    );
    expect(output('variant.ev.stale')).toHaveTextContent('Inputs changed');
  });

  it('is absent when the signatures match', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({ status: 'done', result: RESULT, signature: 'signature-1' }),
    );
    expect(document.querySelector('[data-output-id="variant.ev.stale"]')).toBeNull();
  });
});

describe('control: variant.ev.progress', () => {
  it('projects trial progress while the job runs', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({
        status: 'running',
        signature: 'signature-1',
        progress: { done: 25, total: 100, elapsedMs: 1000 },
      }),
    );
    expect(output('variant.ev.progress')).toHaveTextContent('25 / 100 trials');
  });
});

describe('control: variant.ev.error', () => {
  it('projects the job error code and message', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({
        status: 'error',
        signature: 'signature-1',
        error: { code: 'NO_VALID_COMBOS', message: 'no combos' },
      }),
    );
    expect(output('variant.ev.error')).toHaveTextContent('NO_VALID_COMBOS: no combos');
  });
});

describe('control: variant.ev.table', () => {
  it('projects candidate EV rows and hi-lo shares', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({ status: 'done', result: RESULT, signature: 'signature-1' }),
    );
    const table = output('variant.ev.table');
    const rows = table.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent('Call 10');
    expect(rows[0]).toHaveTextContent('1.25');
    expect(rows[0]).toHaveTextContent('10.0%');
    expect(rows[0]).toHaveTextContent('25.0%');
    const headers = Array.from(table.querySelectorAll('th')).map((th) => th.textContent);
    expect(headers).toContain('High/Low');
  });
});

describe('control: variant.ev.result-notes', () => {
  it('projects result notes', () => {
    const state = omahaState();
    renderPanel(
      state,
      liveBeliefs(state),
      'signature-1',
      jobState({ status: 'done', result: RESULT, signature: 'signature-1' }),
    );
    expect(output('variant.ev.result-notes')).toHaveTextContent('One-street model');
  });
});
