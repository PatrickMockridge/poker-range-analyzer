// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT P-REIFY P-GUARD
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { CandidateEvReport } from '../../engine/ev/candidateEv';
import { control, output, outputs } from '../../test/dom';
import { analyzerState, derived, jobState, preflopState } from '../../test/fixtures/analyzer';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { EvPanel } from './EvPanel';

type Props = Parameters<typeof EvPanel>[0];

const state = analyzerState();
const { replay, conditioning } = derived(state);

const evResult: CandidateEvReport = {
  totalPot: 50,
  trials: 9000,
  seed: 7,
  elapsedMs: 1234,
  candidates: [
    {
      candidate: { kind: 'bet', amount: 10 },
      ev: 12.3,
      ci95: 1.5,
      foldEquity: 0.4,
      calledEv: 8.2,
      requiredEquity: 0.25,
      breakdown: [{ outcome: 'all-fold', probability: 0.4, averagePayoff: 10 }],
      assumptions: [],
      callProbability: 0.6,
      foldEv: 5,
    },
  ],
  warnings: ['EV is a one-street showdown estimate'],
};

const doneJob = jobState({
  status: 'done',
  kind: 'ev',
  signature: 'sig',
  progress: null,
  result: evResult,
  error: null,
});

function renderPanel(overrides: Partial<Props> = {}) {
  const props: Props = {
    state,
    replay,
    conditioning,
    signature: 'sig',
    jobState: jobState(),
    onRun: vi.fn(),
    onCancel: vi.fn(),
    ...overrides,
  };
  render(<EvPanel {...props} />);
  return props;
}

function renderFor(target: AnalyzerState, overrides: Partial<Props> = {}) {
  const fixture = derived(target);
  return renderPanel({
    state: target,
    replay: fixture.replay,
    conditioning: fixture.conditioning,
    ...overrides,
  });
}

describe('control: analyzer.ev.run', () => {
  it('dispatches a serialized EV config when Run is clicked at a decision', () => {
    const props = renderPanel();
    const run = control('analyzer.ev.run');
    expect(run).toBeEnabled();
    fireEvent.click(run);
    expect(props.onRun).toHaveBeenCalledTimes(1);
    expect(props.onRun).toHaveBeenCalledWith(
      expect.objectContaining({
        heroId: 0,
        trials: 10_000,
        board: [],
        seed: expect.any(Number),
      }),
    );
  });
});

describe('control: analyzer.ev.cancel', () => {
  it('calls onCancel while a job is running', () => {
    const props = renderPanel({ jobState: jobState({ status: 'running', kind: 'ev' }) });
    fireEvent.click(control('analyzer.ev.cancel'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('control: analyzer.ev.hint', () => {
  it('explains why no decision can be built', () => {
    renderFor(preflopState());
    expect(output('analyzer.ev.hint')).toHaveTextContent('Deal the flop before running EV.');
    expect(control('analyzer.ev.run')).toBeDisabled();
  });
});

describe('control: analyzer.ev.decision', () => {
  it('describes the street, pot, and legal option count at a decision', () => {
    renderPanel();
    const decision = output('analyzer.ev.decision');
    expect(decision).toHaveTextContent('Decision: preflop');
    expect(decision).toHaveTextContent('pot 30');
    expect(decision).toHaveTextContent('legal options');
  });
});

describe('control: analyzer.ev.progress', () => {
  it('projects the trial count and elapsed time of a running job', () => {
    renderPanel({
      jobState: jobState({
        status: 'running',
        kind: 'ev',
        progress: { done: 300, total: 1000, elapsedMs: 250 },
      }),
    });
    expect(output('analyzer.ev.progress')).toHaveTextContent('300 / 1,000 trials · 250 ms');
  });
});

describe('control: analyzer.ev.error', () => {
  it('renders the terminal job error code and message', () => {
    renderPanel({
      jobState: jobState({
        status: 'error',
        kind: 'ev',
        error: { code: 'NO_VALID_COMBOS', message: 'Too many rejected trials' },
      }),
    });
    const error = output('analyzer.ev.error');
    expect(error).toHaveTextContent('NO_VALID_COMBOS');
    expect(error).toHaveTextContent('Too many rejected trials');
  });
});

describe('control: analyzer.ev.headline', () => {
  it('names the best candidate and its required equity', () => {
    renderPanel({ jobState: doneJob });
    const headline = output('analyzer.ev.headline');
    expect(headline).toHaveTextContent('Best:');
    expect(headline).toHaveTextContent('EV 12.3');
    expect(headline).toHaveTextContent('required 25.0%');
  });

  it('qualifies a size ranking when aggressive candidates share fold probability', () => {
    const larger = {
      ...evResult.candidates[0]!,
      candidate: { kind: 'bet' as const, amount: 20 },
      ev: 11.5,
      ci95: 1.2,
      foldEquity: 0.4,
    };
    const result = { ...evResult, candidates: [...evResult.candidates, larger] };
    renderPanel({ jobState: { ...doneJob, result } });
    const headline = output('analyzer.ev.headline');
    expect(headline).toHaveTextContent('Highest EV under a fixed response');
    expect(headline).toHaveTextContent('size ranking assumes equal fold probability');
  });

  it('states the margin over the runner-up', () => {
    const runnerUp = {
      ...evResult.candidates[0]!,
      candidate: { kind: 'check' as const },
      ev: 10,
      ci95: 1,
      requiredEquity: undefined,
    };
    const result = { ...evResult, candidates: [...evResult.candidates, runnerUp] };
    renderPanel({ jobState: { ...doneJob, result } });
    expect(output('analyzer.ev.headline')).toHaveTextContent('2.3 chips ahead');
  });
});

describe('control: analyzer.ev.table', () => {
  it('renders candidate EV, fold equity, called EV, required equity, and confidence', () => {
    renderPanel({ jobState: doneJob });
    const table = output('analyzer.ev.table');
    expect(table).toHaveTextContent('bet 10');
    expect(table).toHaveTextContent('12.3');
    expect(table).toHaveTextContent('40.0%');
    expect(table).toHaveTextContent('8.2');
    expect(table).toHaveTextContent('25.0%');
    expect(table).toHaveTextContent('±1.5');
  });
});

describe('control: analyzer.ev.meta', () => {
  it('renders trials, elapsed time, seed, and the range assumption', () => {
    renderPanel({ jobState: doneJob });
    const meta = output('analyzer.ev.meta');
    expect(meta).toHaveTextContent(`${evResult.trials.toLocaleString()} trials`);
    expect(meta).toHaveTextContent('1.23 s');
    expect(meta).toHaveTextContent('seed 7');
    expect(meta).toHaveTextContent('averaged over your range');
    expect(meta).not.toHaveTextContent('Inputs changed');
  });

  it('flags a result captured under a different input signature', () => {
    renderPanel({ jobState: doneJob, signature: 'other-signature' });
    expect(output('analyzer.ev.meta')).toHaveTextContent('Inputs changed — rerun');
  });
});

describe('control: analyzer.ev.warnings', () => {
  it('renders each result warning', () => {
    renderPanel({ jobState: doneJob });
    const warnings = outputs('analyzer.ev.warnings');
    expect(warnings).toHaveLength(evResult.warnings.length);
    evResult.warnings.forEach((warning, index) => {
      expect(warnings[index]).toHaveTextContent(warning);
    });
  });
});

describe('control: analyzer.ev.breakdown', () => {
  it('renders the outcome probabilities and average payoff', () => {
    renderPanel({ jobState: doneJob });
    const breakdown = output('analyzer.ev.breakdown');
    expect(breakdown).toHaveTextContent('all-fold');
    expect(breakdown).toHaveTextContent('40.0%');
    expect(breakdown).toHaveTextContent('avg 10.0 chips');
  });
});

describe('control: analyzer.ev.footer', () => {
  it('always renders the chips-from-decision note with a result', () => {
    renderPanel({ jobState: doneJob });
    expect(output('analyzer.ev.footer')).toHaveTextContent(
      'Seat colors are only identities; EV numbers are in chips from the decision point.',
    );
  });
});

describe('control: analyzer.ev.empty', () => {
  it('prompts for a run before any result exists', () => {
    renderPanel();
    expect(output('analyzer.ev.empty')).toHaveTextContent('Run EV when it is your turn.');
  });
});
