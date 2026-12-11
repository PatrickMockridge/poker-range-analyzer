// @spec U-CONTROL U-DISPATCH U-DISABLED U-OUTPUT P-REIFY P-GUARD
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { parseCard } from '../../engine/cards';
import type { SidePotEquityResult } from '../../engine/equity/sidePotEquity';
import type { Replay } from '../../engine/hand/types';
import { control, output, outputs, within } from '../../test/dom';
import { derived, jobState, preflopState } from '../../test/fixtures/analyzer';
import { EquityPanel } from './EquityPanel';

type Props = Parameters<typeof EquityPanel>[0];

const state = preflopState();
const { replay, conditioning } = derived(state);

const equityResult: SidePotEquityResult = {
  method: 'monte-carlo',
  trials: 12_345,
  totalPot: 120,
  seed: 42,
  elapsedMs: 1500,
  players: [
    {
      id: 0,
      label: 'You',
      equity: 0.62,
      chipsEv: 74.4,
      win: 0.58,
      tie: 0.08,
      ci95: 0.0123,
      byLayer: [24.8],
    },
    {
      id: 1,
      label: 'Opponent 1',
      equity: 0.38,
      chipsEv: 45.6,
      win: 0.34,
      tie: 0.08,
      ci95: 0.0123,
      byLayer: [15.2],
    },
  ],
  warnings: ['Equities are approximate', 'Sampling is noisy'],
};

const doneJob = jobState({
  status: 'done',
  kind: 'sidepot',
  signature: 'sig',
  progress: null,
  result: equityResult,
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
  render(<EquityPanel {...props} />);
  return props;
}

describe('control: analyzer.equity.run', () => {
  it('dispatches a serialized side-pot config when Run is clicked', () => {
    const props = renderPanel();
    const run = control('analyzer.equity.run');
    expect(run).toBeEnabled();
    fireEvent.click(run);
    expect(props.onRun).toHaveBeenCalledTimes(1);
    expect(props.onRun).toHaveBeenCalledWith(
      expect.objectContaining({
        trials: 20_000,
        board: [],
        seed: expect.any(Number),
      }),
    );
  });
});

describe('control: analyzer.equity.cancel', () => {
  it('calls onCancel while a job is running', () => {
    const props = renderPanel({
      jobState: jobState({ status: 'running', kind: 'sidepot' }),
    });
    fireEvent.click(control('analyzer.equity.cancel'));
    expect(props.onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('control: analyzer.equity.board-warning', () => {
  it('warns and disables Run for an invalid board size', () => {
    const badBoard = {
      ...state,
      board: { flop: [parseCard('As')], turn: null, river: null },
    };
    const badDerived = derived(badBoard);
    renderPanel({
      state: badBoard,
      replay: badDerived.replay,
      conditioning: badDerived.conditioning,
    });
    expect(output('analyzer.equity.board-warning')).toHaveTextContent(
      'Board must be empty or have 3, 4, or 5 cards.',
    );
    expect(control('analyzer.equity.run')).toBeDisabled();
  });
});

describe('control: analyzer.equity.live-warning', () => {
  it('warns and disables Run when fewer than two players are live', () => {
    const foldedReplay: Replay = {
      ...replay,
      seats: replay.seats.map((seat, index) => (index === 1 ? { ...seat, folded: true } : seat)),
    };
    renderPanel({ replay: foldedReplay });
    expect(output('analyzer.equity.live-warning')).toHaveTextContent(
      'At least two live players are needed.',
    );
    expect(control('analyzer.equity.run')).toBeDisabled();
  });
});

describe('control: analyzer.equity.progress', () => {
  it('projects the trial count and elapsed time of a running job', () => {
    renderPanel({
      jobState: jobState({
        status: 'running',
        kind: 'sidepot',
        progress: { done: 500, total: 2000, elapsedMs: 500 },
      }),
    });
    expect(output('analyzer.equity.progress')).toHaveTextContent('500 / 2,000 trials · 500 ms');
  });
});

describe('control: analyzer.equity.error', () => {
  it('renders the terminal job error code and message', () => {
    renderPanel({
      jobState: jobState({
        status: 'error',
        kind: 'sidepot',
        error: { code: 'INVALID_BOARD', message: 'Board must be empty or have 3, 4, or 5 cards' },
      }),
    });
    const error = output('analyzer.equity.error');
    expect(error).toHaveTextContent('INVALID_BOARD');
    expect(error).toHaveTextContent('Board must be empty or have 3, 4, or 5 cards');
  });
});

describe('control: analyzer.equity.headline', () => {
  it('names the equity leader with chips and interval', () => {
    renderPanel({ jobState: doneJob });
    const headline = output('analyzer.equity.headline');
    expect(headline).toHaveTextContent('Leader:');
    expect(headline).toHaveTextContent('You');
    expect(headline).toHaveTextContent('62.00% equity');
    expect(headline).toHaveTextContent('74.4 chips');
    expect(headline).toHaveTextContent('±1.23pp');
  });
});

describe('control: analyzer.equity.table', () => {
  it('renders posterior equity, chips, win/tie, and confidence per player', () => {
    renderPanel({ jobState: doneJob });
    const table = output('analyzer.equity.table');
    expect(table).toHaveTextContent('You');
    expect(table).toHaveTextContent('Opponent 1');
    expect(table).toHaveTextContent('62.00%');
    expect(table).toHaveTextContent('38.00%');
    expect(table).toHaveTextContent('74.4');
    expect(table).toHaveTextContent('45.6');
    expect(table).toHaveTextContent('58.0%');
    expect(table).toHaveTextContent('8.0%');
    expect(table).toHaveTextContent('1.23pp');
  });
});

describe('control: analyzer.equity.multi-pot', () => {
  it('explains multi-pot settlement and hides the per-player win columns', () => {
    const multiReplay: Replay = {
      ...replay,
      seats: replay.seats.map((seat) => ({ ...seat, allIn: true })),
      pot: {
        ...replay.pot,
        layers: [
          { amount: 20, eligibleSeatIds: [0, 1] },
          { amount: 100, eligibleSeatIds: [0, 1] },
        ],
      },
    };
    renderPanel({ replay: multiReplay, jobState: doneJob });
    expect(output('analyzer.equity.multi-pot')).toHaveTextContent('Multi-pot hand');
    const table = output('analyzer.equity.table');
    expect(within(table).queryByText('Win')).toBeNull();
    expect(within(table).queryByText('Tie')).toBeNull();
    expect(output('analyzer.equity.meta')).toHaveTextContent('settled pot 120');
  });
});

describe('control: analyzer.equity.meta', () => {
  it('renders trials, elapsed time, seed, pot, and a clean stale badge', () => {
    renderPanel({ jobState: doneJob });
    const meta = output('analyzer.equity.meta');
    expect(meta).toHaveTextContent(`${equityResult.trials.toLocaleString()} trials`);
    expect(meta).toHaveTextContent('1.50 s');
    expect(meta).toHaveTextContent('seed 42');
    expect(meta).toHaveTextContent('pot 120');
    expect(meta).not.toHaveTextContent('Inputs changed');
  });

  it('flags a result captured under a different input signature', () => {
    renderPanel({ jobState: doneJob, signature: 'other-signature' });
    expect(output('analyzer.equity.meta')).toHaveTextContent('Inputs changed — rerun');
  });
});

describe('control: analyzer.equity.warnings', () => {
  it('renders each result warning', () => {
    renderPanel({ jobState: doneJob });
    const warnings = outputs('analyzer.equity.warnings');
    expect(warnings).toHaveLength(equityResult.warnings.length);
    equityResult.warnings.forEach((warning, index) => {
      expect(warnings[index]).toHaveTextContent(warning);
    });
  });
});

describe('control: analyzer.equity.empty', () => {
  it('prompts for a run before any result exists', () => {
    renderPanel();
    expect(output('analyzer.equity.empty')).toHaveTextContent('Run an equity calculation');
  });
});
