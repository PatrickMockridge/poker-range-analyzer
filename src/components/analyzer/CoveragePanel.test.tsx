// @spec U-COVERAGE
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { classWeightsToComboWeights } from '../../engine/belief/comboRange';
import { parseCards } from '../../engine/cards';
import { drawCoverage } from '../../engine/coverage/draw';
import { holdemCoverage } from '../../engine/coverage/holdem';
import type { CoverageDeadCards, CoverageResult } from '../../engine/coverage/types';
import { emptyRange } from '../../engine/range';
import { UsedCards } from '../../engine/sampling';
import { comboRank } from '../../engine/variant/combinadics';
import type { SparseBelief } from '../../engine/variant/types';
import { control, outputs } from '../../test/dom';
import { CoveragePanel } from './CoveragePanel';

function dead(cards: string): CoverageDeadCards {
  const candidates = new UsedCards();
  const range = new UsedCards();
  for (const card of parseCards(cards)) {
    candidates.add(card);
    range.add(card);
  }
  return { candidates, range };
}

function holdemResult(): CoverageResult {
  const range = emptyRange();
  range[12] = 100;
  return holdemCoverage(
    classWeightsToComboWeights(range),
    parseCards('Ks 7d 2c'),
    dead('Ks 7d 2c'),
  );
}

function drawResult(): CoverageResult {
  const belief: SparseBelief = {
    holeSize: 5,
    comboIds: Uint32Array.from([comboRank(parseCards('Ah Kh Qh Jh 2c'))]),
    weights: Float32Array.from([100]),
  };
  return drawCoverage(belief, dead(''));
}

function renderPanel(result: CoverageResult | null, overrides: Record<string, unknown> = {}) {
  const props = {
    variant: 'holdem' as const,
    coverage: result,
    status: 'done' as const,
    progress: null,
    error: null,
    metric: 'improve' as const,
    onMetric: vi.fn(),
    onCancel: vi.fn(),
    rangeLabel: 'You · current range',
    ...overrides,
  };
  render(<CoveragePanel {...props} />);
  return props;
}

describe('control: coverage.card', () => {
  it('renders 52 accessible cards with exact shares', () => {
    renderPanel(holdemResult());
    expect(outputs('coverage.card')).toHaveLength(52);
    const aceOfHearts = outputs('coverage.card').find(
      (cell) => cell.getAttribute('data-card') === String(parseCards('Ah')[0]),
    )!;
    expect(aceOfHearts).toHaveAttribute('data-available', 'true');
    expect(aceOfHearts.getAttribute('aria-label')).toContain('100.0%');
    expect(aceOfHearts.getAttribute('aria-label')).toContain('Improve');
  });
});

describe('control: coverage.metric', () => {
  it('changes the selected metric', () => {
    const props = renderPanel(holdemResult());
    const select = control('coverage.metric') as HTMLSelectElement;
    expect(select.value).toBe('improve');
    fireEvent.change(select, { target: { value: 'strong' } });
    expect(props.onMetric).toHaveBeenCalledWith('strong');
  });
});

describe('control: coverage.cancel', () => {
  it('cancels a running job', () => {
    const props = renderPanel(holdemResult(), {
      status: 'running',
      progress: { done: 1, total: 4 },
    });
    fireEvent.click(control('coverage.cancel'));
    expect(props.onCancel).toHaveBeenCalled();
  });
});

describe('control: coverage.grid', () => {
  it('renders the role grid', () => {
    renderPanel(holdemResult());
    expect(outputs('coverage.grid')).toHaveLength(1);
    expect(outputs('coverage.grid')[0]).toHaveAttribute('role', 'table');
  });
});

describe('control: coverage.summary', () => {
  it('states the range, card count, and metric', () => {
    renderPanel(holdemResult());
    const summary = outputs('coverage.summary')[0]!;
    expect(summary).toHaveTextContent('49 cards');
    expect(summary).toHaveTextContent('Improve');
  });
});

describe('control: coverage.legend', () => {
  it('explains the colour and table encoding', () => {
    renderPanel(holdemResult());
    expect(outputs('coverage.legend')[0]).toHaveTextContent('Colour intensity');
  });
});

describe('control: coverage.table', () => {
  it('repeats the exact shares with non-overlapping headers', () => {
    renderPanel(holdemResult());
    const table = outputs('coverage.table')[0]!;
    expect(table).toHaveTextContent('Card');
    expect(table).toHaveTextContent('Improve');
    const headers = [...table.querySelectorAll('thead th')].map((node) => node.textContent);
    expect(new Set(headers).size).toBe(headers.length);
  });
});

describe('control: coverage.current-board', () => {
  it('shows the board card rank and suit match', () => {
    renderPanel(holdemResult());
    expect(outputs('coverage.current-board')[0]).toHaveTextContent('K♠');
  });
});

describe('control: coverage.sampled', () => {
  it('states used and total combos', () => {
    renderPanel({ ...holdemResult(), sampled: { used: 100, total: 1000 } });
    const sampled = outputs('coverage.sampled')[0]!;
    expect(sampled).toHaveTextContent('100');
    expect(sampled).toHaveTextContent('1,000');
  });
});

describe('control: coverage.progress', () => {
  it('shows job progress', () => {
    renderPanel(holdemResult(), { status: 'running', progress: { done: 1, total: 4 } });
    expect(outputs('coverage.progress')[0]).toHaveTextContent('1 / 4');
  });
});

describe('control: coverage.error', () => {
  it('shows a worker error', () => {
    renderPanel(holdemResult(), { status: 'error', error: 'worker failed' });
    expect(outputs('coverage.error')[0]).toHaveTextContent('worker failed');
  });
});

describe('control: coverage.empty', () => {
  it('asks for a flop before covering', () => {
    renderPanel(holdemCoverage(new Float32Array(1326), [], dead('')));
    expect(outputs('coverage.empty')[0]).toHaveTextContent('flop');
  });
});

describe('control: coverage.draw-note', () => {
  it('renders replacement-card coverage and says there is no board', () => {
    renderPanel(drawResult(), { variant: 'five-card-draw', metric: 'improve' });
    expect(outputs('coverage.card')).toHaveLength(52);
    expect(outputs('coverage.draw-note')[0]).toHaveTextContent('no public board');
    expect(control('coverage.metric')).toBeInTheDocument();
  });
});
