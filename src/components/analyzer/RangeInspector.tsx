import { useEffect, useMemo, useState } from 'react';
import {
  classAverageWeight,
  classShares,
  classSharesFromWeights,
} from '../../engine/belief/comboRange';
import type { BeliefNode, SeatBeliefTimeline } from '../../engine/belief/conditioning';
import type {
  ActionRangeState,
  ActionRecord,
  Position,
  RangeSource,
} from '../../engine/hand/types';
import { rangeSourceOf } from '../../engine/hand/actionRange';
import type { PriorAction } from '../../engine/range/priorModel';
import { PRESETS } from '../../engine/presets';
import { classLabel, weightedComboCount, type RangeWeights } from '../../engine/range';
import type { VariantId } from '../../engine/variant/types';
import { rangeCellColors } from '../../lib/colors';
import type { AnalyzerSeatState, GridMode, RangeDisplayMode } from '../../state/analyzerReducer';
import { presetIdForPosition, type PriorBasis } from '../../state/prior';
import { resolvePriorMeta } from '../../state/rangeDefaults';
import { HandNotationInput } from '../HandNotationInput';
import { RangeGrid } from '../RangeGrid';
import {
  PRIOR_BASES,
  PRIOR_BASE_LABELS,
  ROLE_OPTIONS,
  positionLabel,
  roleLabel,
  roleValue,
} from './priorOptions';

const BRUSHES = [0, 25, 50, 75, 100];

const SOURCE_LABELS: Record<string, string> = {
  carry: 'Carried',
  model: 'Model',
  preset: 'Chart',
  manual: 'Pinned',
};

/**
 * Range tab: prior/posterior grid, paint weights, source selection, and notation import.
 *
 * Design: the grid is editable only for the starting range or a manually pinned posterior;
 * otherwise it displays posterior inclusion weights read-only (`L-PROJ`). The brush slider
 * previews its weight on a selected cell without dispatching a paint; the starting grid
 * commits `PAINT_STARTING` and the posterior grid commits `PAINT_MANUAL`. Source changes
 * dispatch `SET_ACTION_RANGE`.
 * The selection is local (`U-LOCAL`) and reset when the seat, action, mode, or editability changes.
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, U-RESPONSE, L-PROJ, L-AID, L-PRIOR, U-LOCAL
 * @control analyzer.range.prior-kind, analyzer.range.prior-role, analyzer.range.display-mode,
 * analyzer.range.preset, analyzer.range.source, analyzer.range.chart,
 * analyzer.range.grid-mode, analyzer.range.brush, analyzer.range.brush-slider,
 * analyzer.range.combos, analyzer.range.prior-summary,
 * analyzer.range.prior-mix, analyzer.range.share, analyzer.range.brush-readout,
 * analyzer.range.brush-preview, analyzer.range.selected-cell,
 * analyzer.range.readonly-note, analyzer.range.node-summary
 */
export function RangeInspector({
  seat,
  startingRange,
  action,
  node,
  timeline,
  gridMode,
  brush,
  onBrush,
  onGridMode,
  onPaintStarting,
  onImportStarting,
  onApplyStartingPreset,
  onSetRange,
  onPaintManual,
  variant = 'holdem',
  position = 'BTN',
  bigBlind = 20,
  displayMode = 'frequency',
  onPriorKind = () => undefined,
  onPriorRole = () => undefined,
  onDisplayMode = () => undefined,
}: {
  seat: AnalyzerSeatState;
  startingRange: RangeWeights;
  action: ActionRecord | null;
  node: BeliefNode | null;
  timeline: SeatBeliefTimeline | null;
  gridMode: GridMode;
  brush: number;
  onBrush: (weight: number) => void;
  onGridMode: (mode: GridMode) => void;
  onPaintStarting: (seatId: number, classIds: number[], weight: number) => void;
  onImportStarting: (seatId: number, weights: RangeWeights) => void;
  onApplyStartingPreset: (seatId: number, presetId: string) => void;
  onSetRange: (actionId: number, range: ActionRangeState) => void;
  onPaintManual: (actionId: number, classIds: number[], weight: number) => void;
  variant?: VariantId;
  position?: Position;
  bigBlind?: number;
  displayMode?: RangeDisplayMode;
  onPriorKind?: (seatId: number, basis: Exclude<PriorBasis, 'scenario'>) => void;
  onPriorRole?: (seatId: number, action: PriorAction, vs?: Position) => void;
  onDisplayMode?: (mode: RangeDisplayMode) => void;
}) {
  const starting = action === null;
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  const displayWeights = useMemo<ArrayLike<number>>(() => {
    if (starting) return startingRange;
    if (!node) return startingRange;
    const averages = classAverageWeight(gridMode === 'prior' ? node.prior : node.posterior);
    let max = 0;
    for (let i = 0; i < averages.length; i++) if (averages[i] > max) max = averages[i];
    if (max <= 100) return averages;
    const factor = 100 / max;
    const scaled = new Float32Array(averages.length);
    for (let i = 0; i < averages.length; i++) scaled[i] = averages[i] * factor;
    return scaled;
  }, [starting, startingRange, node, gridMode]);

  const displayShares = useMemo<Float32Array>(() => {
    if (starting || !node) return classSharesFromWeights(startingRange);
    return classShares(gridMode === 'prior' ? node.prior : node.posterior);
  }, [starting, startingRange, node, gridMode]);

  const meta = useMemo(
    () =>
      resolvePriorMeta({
        variant,
        prior: seat.prior,
        position,
        stack: seat.stack,
        bigBlind,
      }),
    [variant, seat.prior, seat.stack, position, bigBlind],
  );

  const startingStats = useMemo(() => {
    let full = 0;
    let mixed = 0;
    let off = 0;
    for (let id = 0; id < startingRange.length; id++) {
      const weight = startingRange[id]!;
      if (weight === 100) full += 1;
      else if (weight > 0) mixed += 1;
      else off += 1;
    }
    return { full, mixed, off, combos: weightedComboCount(startingRange) };
  }, [startingRange]);

  const rangeCombos = starting
    ? startingStats.combos
    : node
      ? gridMode === 'prior'
        ? node.compositionBefore.equivalentCombos
        : node.compositionAfter.equivalentCombos
      : 0;

  const source = action ? rangeSourceOf(action.range) : 'carry';
  const editable = starting || source === 'manual';
  const brushColors = rangeCellColors(brush);
  const selectedWeight =
    selectedClassId === null ? 0 : Math.round(Number(displayWeights[selectedClassId] ?? 0));
  const selectedShare = selectedClassId === null ? 0 : Number(displayShares[selectedClassId] ?? 0);
  const stackBb = Math.round(seat.stack / Math.max(1, bigBlind));

  useEffect(() => {
    setSelectedClassId(null);
  }, [seat.id, action?.id, starting, gridMode, editable]);

  const paintStarting = (classIds: number[], weight: number): void => {
    onPaintStarting(seat.id, classIds, weight);
  };
  const paintManual = (classIds: number[], weight: number): void => {
    if (action) onPaintManual(action.id, classIds, weight);
  };
  const gridProps = {
    weights: displayWeights,
    brush,
    readOnly: !editable,
    selectedClassId: editable ? selectedClassId : null,
    previewWeight: editable ? brush : undefined,
    onSelect: editable ? setSelectedClassId : undefined,
    shares: displayShares,
    displayMode,
  };

  return (
    <div className="range-inspector">
      <div className="inspector-subhead">
        <div>
          <h3>
            {starting ? `${seat.label} · starting range` : `${seat.label} · range after action`}
          </h3>
          <p className="muted small">
            Range = the hands this player can hold, each with a weight. Posterior = the range left
            after the recorded action under the selected profile.
          </p>
        </div>
        {!starting && (
          <span className={`badge source-${source}`}>{SOURCE_LABELS[source] ?? source}</span>
        )}
      </div>

      {seat.fixedHand && (
        <p className="notice">
          This player&apos;s hand is known. Actions condition the opponents, not this hand.
        </p>
      )}

      {starting && (
        <div className="range-prior">
          <div className="segmented" role="group" aria-label="Starting range source">
            {(seat.prior.basis === 'scenario'
              ? ([...PRIOR_BASES, 'scenario'] as const)
              : PRIOR_BASES
            ).map((basis) => (
              <button
                key={basis}
                type="button"
                className={seat.prior.basis === basis ? 'active' : ''}
                aria-pressed={seat.prior.basis === basis}
                data-control-id="analyzer.range.prior-kind"
                data-kind={basis}
                disabled={basis === 'scenario'}
                onClick={() => {
                  if (basis !== 'scenario') onPriorKind(seat.id, basis);
                }}
              >
                {PRIOR_BASE_LABELS[basis]}
              </button>
            ))}
          </div>
          {seat.prior.basis === 'model' && (
            <label className="field">
              <span className="field-label">Preflop role</span>
              <select
                className="select compact"
                data-control-id="analyzer.range.prior-role"
                value={roleValue(seat.prior)}
                onChange={(event) => {
                  const option = ROLE_OPTIONS.find((entry) => entry.value === event.target.value);
                  if (option) onPriorRole(seat.id, option.action, option.vs);
                }}
              >
                {ROLE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="range-toolbar">
            {seat.prior.basis === 'chart' && (
              <label className="field">
                <span className="field-label">Chart</span>
                <select
                  className="select"
                  data-control-id="analyzer.range.preset"
                  value={seat.prior.chartId ?? ''}
                  onChange={(event) => {
                    const chartId = event.target.value;
                    if (chartId) onApplyStartingPreset(seat.id, chartId);
                  }}
                >
                  <option value="">Custom / choose a 10-handed baseline…</option>
                  {PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <span className="muted small" data-output-id="analyzer.range.combos">
              {startingStats.combos.toFixed(1)} combos
            </span>
          </div>
          {seat.prior.basis === 'model' && meta && (
            <div className="prior-summary">
              <span className="badge source-computed" data-output-id="analyzer.range.prior-summary">
                Computed · {positionLabel(position)} {roleLabel(seat.prior)} · {stackBb} BB · model
                v1
              </span>
              <span className="muted small" data-output-id="analyzer.range.prior-mix">
                threshold {meta.threshold.toFixed(2)} · band {meta.band.toFixed(2)} ·{' '}
                {startingStats.full} full / {startingStats.mixed} mixed / {startingStats.off} off
              </span>
            </div>
          )}
          {seat.prior.basis === 'chart' && meta && (
            <div className="prior-summary">
              <span className="badge source-computed" data-output-id="analyzer.range.prior-summary">
                Chart ·{' '}
                {PRESETS.find((preset) => preset.id === seat.prior.chartId)?.label ??
                  seat.prior.chartId ??
                  'default chart'}{' '}
                · exact support, mixed boundary · {stackBb} BB · model v1
              </span>
              <span className="muted small" data-output-id="analyzer.range.prior-mix">
                core {Math.round((meta.core ?? 0.6) * 100)}% · taper {Math.round(meta.band * 100)}%
                · {startingStats.full} full / {startingStats.mixed} mixed / {startingStats.off} off
              </span>
            </div>
          )}
          {seat.prior.basis === 'scenario' && (
            <p className="muted small" data-output-id="analyzer.range.prior-summary">
              Scenario range: explicit weights from a loaded scenario or review.
            </p>
          )}
          {seat.prior.basis === 'manual' && (
            <p className="muted small">
              Manual range. Paint the grid or import notation; role, chart, and manual inputs stay
              in the single prior state when you switch source.
            </p>
          )}
        </div>
      )}

      {!starting && (
        <div className="source-controls">
          <label className="field">
            <span className="field-label">Source</span>
            <select
              className="select compact"
              data-control-id="analyzer.range.source"
              value={source}
              onChange={(event) => {
                if (!action) return;
                const next = event.target.value as RangeSource;
                if (next === 'manual' && node) {
                  onSetRange(action.id, {
                    kind: 'manual',
                    value: { kind: 'holdem', combos: new Float32Array(node.posterior) },
                  });
                } else if (next === 'preset') {
                  onSetRange(action.id, {
                    kind: 'chart',
                    presetId:
                      action.range.kind === 'chart'
                        ? action.range.presetId
                        : presetIdForPosition(position),
                  });
                } else {
                  onSetRange(action.id, { kind: next === 'model' ? 'model' : 'carry' });
                }
              }}
            >
              <option value="model">Model (profile)</option>
              <option value="carry">Carry</option>
              <option value="preset">Chart</option>
              <option value="manual">Pinned range</option>
            </select>
          </label>
          {source === 'preset' && (
            <label className="field">
              <span className="field-label">Chart</span>
              <select
                className="select compact"
                data-control-id="analyzer.range.chart"
                value={
                  action?.range.kind === 'chart'
                    ? action.range.presetId
                    : presetIdForPosition(position)
                }
                onChange={(event) => {
                  if (action)
                    onSetRange(action.id, { kind: 'chart', presetId: event.target.value });
                }}
              >
                {PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="segmented" role="group" aria-label="Grid mode">
            <button
              type="button"
              className={gridMode === 'prior' ? 'active' : ''}
              data-control-id="analyzer.range.grid-mode"
              data-mode="prior"
              onClick={() => onGridMode('prior')}
            >
              Prior
            </button>
            <button
              type="button"
              className={gridMode === 'posterior' ? 'active' : ''}
              data-control-id="analyzer.range.grid-mode"
              data-mode="posterior"
              onClick={() => onGridMode('posterior')}
            >
              Posterior
            </button>
          </div>
        </div>
      )}

      {editable && (
        <div className="brush" role="group" aria-label="Paint weight">
          <span className="field-label">Paint weight</span>
          <div className="brush-buttons">
            {BRUSHES.map((value) => (
              <button
                key={value}
                type="button"
                className={`brush-button${brush === value ? ' active' : ''}`}
                aria-pressed={brush === value}
                data-control-id="analyzer.range.brush"
                data-weight={value}
                onClick={() => onBrush(value)}
              >
                {value}
              </button>
            ))}
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={brush}
              aria-label="Custom weight"
              aria-controls="range-grid"
              aria-describedby="range-brush-hint"
              data-control-id="analyzer.range.brush-slider"
              onChange={(event) => onBrush(Number(event.target.value))}
            />
            <span
              className="brush-preview"
              data-output-id="analyzer.range.brush-preview"
              data-weight={brush}
              style={{ background: brushColors.background, color: brushColors.color }}
              title={`Paint weight preview: ${brush}%`}
              aria-label={`Paint weight preview: ${brush} percent`}
            />
            <span
              className="brush-readout"
              data-output-id="analyzer.range.brush-readout"
              data-weight={brush}
            >
              {brush}%
            </span>
          </div>
          <span className="muted small" id="range-brush-hint">
            {selectedClassId === null
              ? 'Select a cell to preview this weight; click or drag the grid to paint.'
              : `Previewing ${brush}% on ${classLabel(selectedClassId)}; click the cell to paint it.`}
          </span>
          {selectedClassId !== null && (
            <span
              className="brush-selected"
              data-output-id="analyzer.range.selected-cell"
              data-class-id={selectedClassId}
              data-preview-weight={brush}
              data-share={selectedShare.toFixed(4)}
            >
              {classLabel(selectedClassId)}: {selectedWeight}% freq ·{' '}
              {(selectedShare * 100).toFixed(1)}% of range → {brush}%
            </span>
          )}
        </div>
      )}

      <div className="range-display-mode">
        <span className="field-label">Grid value</span>
        <div className="segmented" role="group" aria-label="Grid value">
          {(['frequency', 'share'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={displayMode === mode ? 'active' : ''}
              aria-pressed={displayMode === mode}
              data-control-id="analyzer.range.display-mode"
              data-mode={mode}
              onClick={() => onDisplayMode(mode)}
            >
              {mode === 'frequency' ? 'Frequency' : 'Share'}
            </button>
          ))}
        </div>
        <span className="muted small" data-output-id="analyzer.range.share">
          {rangeCombos.toFixed(1)} combos · {((rangeCombos / 1326) * 100).toFixed(1)}% of all combos
        </span>
      </div>
      <div id="range-grid">
        {starting ? (
          <RangeGrid {...gridProps} controlId="range.grid.cell" onPaint={paintStarting} />
        ) : (
          <RangeGrid {...gridProps} controlId="range.grid.manual-cell" onPaint={paintManual} />
        )}
      </div>
      {!editable && (
        <p className="muted small" data-output-id="analyzer.range.readonly-note">
          This range comes from the {SOURCE_LABELS[source] ?? source} source. Posterior weights are
          retained inclusion weights: the action removes weight from hands it is unlikely to take.
          Switch to “Pinned range” to edit the posterior, or select the starting range to edit it.
        </p>
      )}

      {starting && (
        <HandNotationInput
          key={`starting-${seat.id}`}
          weights={startingRange}
          onImport={(weights) => {
            onImportStarting(seat.id, weights);
          }}
        />
      )}

      {!starting && node && (
        <div className="node-summary" data-output-id="analyzer.range.node-summary">
          <span className={`badge source-${node.source}`}>
            {SOURCE_LABELS[node.source] ?? node.source}
          </span>
          <span className="badge">{node.compositionAfter.equivalentCombos.toFixed(1)} combos</span>
          <span className="badge">value {(node.compositionAfter.value * 100).toFixed(0)}%</span>
          <span className="badge">air {(node.compositionAfter.air * 100).toFixed(0)}%</span>
          {timeline && action && (
            <span className="badge">
              {action.kind === 'fold' ? 'folded' : `action #${action.id}`}
            </span>
          )}
          {node.warnings.map((warning) => (
            <span className="badge warn" key={warning}>
              {warning}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
