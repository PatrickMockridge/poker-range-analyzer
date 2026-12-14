import { RANKS_DESC, RANK_CHARS, SUIT_SYMBOLS, makeCard } from '../../engine/cards';
import type { CoverageCell, CoverageResult } from '../../engine/coverage/types';
import type { VariantId } from '../../engine/variant/types';
import { cardLabel, pct } from '../../lib/format';
import { rangeCellColors } from '../../lib/colors';
import type { CoverageMetric } from '../../state/analyzerReducer';

const METRIC_OPTIONS: Record<VariantId, Array<{ value: CoverageMetric; label: string }>> = {
  holdem: [
    { value: 'improve', label: 'Improve' },
    { value: 'strong', label: 'Two pair+' },
    { value: 'pairPlus', label: 'Pair+' },
    { value: 'draw', label: 'Strong draw' },
  ],
  'omaha-hilo': [
    { value: 'strong', label: 'High two pair+' },
    { value: 'pairPlus', label: 'High pair+' },
    { value: 'twoWay', label: 'Two-way' },
    { value: 'lowMade', label: 'Low made' },
    { value: 'draw', label: 'High/low draw' },
  ],
  'five-card-draw': [
    { value: 'improve', label: 'Improve' },
    { value: 'strong', label: 'Two pair+' },
    { value: 'pairPlus', label: 'Pair+' },
    { value: 'draw', label: 'Complete draw' },
  ],
};

function metricValue(cell: CoverageCell, metric: CoverageMetric): number {
  if (metric === 'improve') return cell.shares.improve;
  if (metric === 'strong') return cell.shares.strong;
  if (metric === 'pairPlus') return cell.shares.pairPlus;
  if (metric === 'draw') return cell.shares.draw;
  if (metric === 'twoWay') return cell.shares.twoWay ?? 0;
  return cell.shares.lowMade ?? 0;
}

/**
 * Coverage tab: how the selected range connects with the next board card (Hold'em/Omaha) or
 * each replacement card (5-card draw).
 *
 * Design: a pure projection of `CoverageResult` and worker status. Every card cell carries its
 * exact percentages in text, the table view repeats them, and sampled results state their sample
 * size (`U-COVERAGE`).
 *
 * @spec U-COVERAGE
 * @control coverage.metric, coverage.cancel, coverage.grid, coverage.card, coverage.summary,
 * coverage.legend, coverage.table, coverage.current-board, coverage.sampled, coverage.progress,
 * coverage.error, coverage.empty, coverage.draw-note
 */
export function CoveragePanel({
  variant,
  coverage,
  status,
  progress,
  error,
  metric,
  onMetric,
  onCancel,
  rangeLabel,
}: {
  variant: VariantId;
  coverage: CoverageResult | null;
  status: 'idle' | 'running' | 'done' | 'error' | 'cancelled';
  progress: { done: number; total: number } | null;
  error: string | null;
  metric: CoverageMetric;
  onMetric: (metric: CoverageMetric) => void;
  onCancel?: () => void;
  rangeLabel: string;
}) {
  const options = METRIC_OPTIONS[variant];
  const selectedMetric = options.some((option) => option.value === metric)
    ? metric
    : options[0]!.value;
  const metricLabel =
    options.find((option) => option.value === selectedMetric)?.label ?? selectedMetric;
  const cells = coverage?.cells ?? [];
  const byCard = new Map(cells.map((cell) => [cell.card, cell]));
  const available = cells.filter((cell) => cell.available);
  const ranked = available
    .slice()
    .sort((a, b) => metricValue(b, selectedMetric) - metricValue(a, selectedMetric))
    .slice(0, 10);
  const isDraw = variant === 'five-card-draw';

  return (
    <div className="coverage-panel">
      <div className="inspector-subhead">
        <div>
          <h3>Coverage</h3>
          <p className="muted small">
            {isDraw
              ? 'Share of the range improved by each replacement card. Draw has no public board.'
              : 'Share of the range improved by, or connected with, each possible next card.'}
          </p>
        </div>
        <label className="field">
          <span className="field-label">Metric</span>
          <select
            className="select compact"
            data-control-id="coverage.metric"
            value={selectedMetric}
            onChange={(event) => onMetric(event.target.value as CoverageMetric)}
          >
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="muted small" data-output-id="coverage.summary">
        Range: {rangeLabel} · {available.length} cards · showing {metricLabel}
      </p>
      <p className="muted small" data-output-id="coverage.legend">
        Colour intensity tracks the selected metric; the percentage is printed in every cell. Hover
        or use the table for the full breakdown.
      </p>

      {status === 'running' && (
        <div className="coverage-progress">
          <div className="progress" data-output-id="coverage.progress">
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{
                  width: `${progress && progress.total > 0 ? (progress.done / progress.total) * 100 : 0}%`,
                }}
              />
            </div>
            <span className="muted small">
              {progress && progress.total > 0
                ? `${progress.done} / ${progress.total}`
                : 'Calculating…'}
            </span>
          </div>
          {onCancel && (
            <button
              type="button"
              className="button ghost small"
              data-control-id="coverage.cancel"
              onClick={onCancel}
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {status === 'error' && error && (
        <div className="notice error" role="alert" data-output-id="coverage.error">
          <strong>Coverage failed</strong>
          <span>{error}</span>
        </div>
      )}

      {coverage?.sampled && (
        <p className="muted small" data-output-id="coverage.sampled">
          Sampled {coverage.sampled.used.toLocaleString()} of{' '}
          {coverage.sampled.total.toLocaleString()} active combos.
        </p>
      )}

      {!coverage && status === 'running' ? (
        <p className="muted small">Calculating coverage…</p>
      ) : !coverage || coverage.cells.length === 0 ? (
        <p className="muted small" data-output-id="coverage.empty">
          {coverage?.warnings[0] ??
            (isDraw ? 'Load a range to see replacement-card coverage.' : 'Add a flop.')}
        </p>
      ) : (
        <>
          <div
            className="coverage-grid"
            role="grid"
            aria-label={`Coverage for ${metricLabel}`}
            data-output-id="coverage.grid"
          >
            <div className="coverage-row" role="row">
              <span className="coverage-corner" />
              {RANKS_DESC.map((rank) => (
                <span key={rank} className="coverage-head" role="columnheader">
                  {RANK_CHARS[rank]}
                </span>
              ))}
            </div>
            {SUIT_SYMBOLS.map((symbol, suit) => (
              <div className="coverage-row" role="row" key={symbol}>
                <span className={`coverage-suit suit-${suit}`} role="rowheader">
                  {symbol}
                </span>
                {RANKS_DESC.map((rank) => {
                  const card = makeCard(rank, suit);
                  const cell = byCard.get(card);
                  const value = cell ? metricValue(cell, selectedMetric) : 0;
                  const colors = cell?.available ? rangeCellColors(value * 100) : null;
                  const label = `${cardLabel(card)}: ${cell?.available ? pct(value) : 'unavailable'} ${metricLabel}`;
                  return (
                    <div
                      key={card}
                      role="gridcell"
                      className={`coverage-card${cell?.available ? '' : ' unavailable'}`}
                      style={
                        colors ? { background: colors.background, color: colors.color } : undefined
                      }
                      aria-label={label}
                      title={label}
                      data-output-id="coverage.card"
                      data-card={card}
                      data-available={cell?.available ? 'true' : 'false'}
                      data-value={value.toFixed(4)}
                      data-improve={(cell?.shares.improve ?? 0).toFixed(4)}
                      data-strong={(cell?.shares.strong ?? 0).toFixed(4)}
                      data-pair-plus={(cell?.shares.pairPlus ?? 0).toFixed(4)}
                      data-draw={(cell?.shares.draw ?? 0).toFixed(4)}
                    >
                      <span className="coverage-rank">{RANK_CHARS[rank]}</span>
                      {cell?.available && (
                        <span className="coverage-value">{Math.round(value * 100)}%</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="coverage-table-scroll">
            <table className="data-table" data-output-id="coverage.table">
              <caption className="visually-hidden">
                Top cards by {metricLabel}; exact shares of the current range.
              </caption>
              <thead>
                <tr>
                  <th>Card</th>
                  <th>{metricLabel}</th>
                  <th>Improve</th>
                  <th>Strong</th>
                  <th>Pair+</th>
                  <th>Draw</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((cell) => (
                  <tr key={cell.card}>
                    <td>{cardLabel(cell.card)}</td>
                    <td>{pct(metricValue(cell, selectedMetric))}</td>
                    <td>{pct(cell.shares.improve)}</td>
                    <td>{pct(cell.shares.strong)}</td>
                    <td>{pct(cell.shares.pairPlus)}</td>
                    <td>{pct(cell.shares.draw)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {coverage && coverage.boardCards.length > 0 && (
        <div className="coverage-board" data-output-id="coverage.current-board">
          <strong>Board connection</strong>
          {coverage.boardCards.map((entry) => (
            <span key={entry.card} className="badge">
              {cardLabel(entry.card)} · rank {pct(entry.rankMatch, 0)} · suit{' '}
              {pct(entry.suitMatch, 0)}
            </span>
          ))}
        </div>
      )}

      {isDraw && (
        <p className="muted small" data-output-id="coverage.draw-note">
          Draw coverage asks which replacement card improves the range. There is no public board;
          each card is evaluated as a replacement for every sampled hand.
        </p>
      )}
    </div>
  );
}
