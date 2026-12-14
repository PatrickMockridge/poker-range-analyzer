import { useEffect, useMemo, useState } from 'react';
import {
  classAverageWeight,
  classShares,
  classSharesFromWeights,
} from '../../engine/belief/comboRange';
import type { BeliefNode, SeatBeliefTimeline } from '../../engine/belief/conditioning';
import type { ActionRecord, Position, RangeSource } from '../../engine/hand/types';
import type { PriorAction } from '../../engine/range/priorModel';
import { PRESETS, presetRange } from '../../engine/presets';
import { classLabel, weightedComboCount, type RangeWeights } from '../../engine/range';
import type { VariantId } from '../../engine/variant/types';
import { rangeCellColors } from '../../lib/colors';
import type { AnalyzerSeatState, GridMode, RangeDisplayMode } from '../../state/analyzerReducer';
import { presetIdForPosition } from '../../state/prior';
import { seatPriorMeta } from '../../state/rangeDefaults';
import { HandNotationInput } from '../HandNotationInput';
import { RangeGrid } from '../RangeGrid';
import { PRIOR_KINDS, ROLE_OPTIONS, positionLabel, roleLabel, roleValue } from './priorOptions';

const BRUSHES = [0, 25, 50, 75, 100];
const PRESET_WEIGHTS = PRESETS.map((preset) => ({
  id: preset.id,
  weights: presetRange(preset.id),
}));

function matchingPreset(range: RangeWeights): string {
  for (const preset of PRESET_WEIGHTS) {
    if (preset.weights.length !== range.length) continue;
    let matches = true;
    for (let index = 0; index < preset.weights.length; index++) {
      if (preset.weights[index] !== range[index]) {
        matches = false;
        break;
      }
    }
    if (matches) return preset.id;
  }
  return '';
}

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
 * previews its weight on a selected cell without dispatching a paint; clicking or dragging
 * commits `PAINT_STARTING` or `PAINT_MANUAL`. Source changes dispatch `SET_ACTION_SOURCE`.
 * The selection is local (`U-LOCAL`) and reset when the seat, action, mode, or editability changes.
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, U-RESPONSE, L-PROJ, L-AID, L-PRIOR, U-LOCAL
 * @control analyzer.range.prior-kind, analyzer.range.prior-role, analyzer.range.display-mode,
 * analyzer.range.preset, analyzer.range.source, analyzer.range.chart,
 * analyzer.range.grid-mode, analyzer.range.brush, analyzer.range.brush-slider,
 * analyzer.range.grid, analyzer.range.combos, analyzer.range.prior-summary,
 * analyzer.range.prior-mix, analyzer.range.share, analyzer.range.brush-readout,
 * analyzer.range.brush-preview, analyzer.range.selected-cell,
 * analyzer.range.readonly-note, analyzer.range.node-summary
 */
export function RangeInspector({
  seat,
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
  onSetSource,
  onPaintManual,
  variant = 'holdem',
  position = 'BTN',
  bigBlind = 20,
  players = 2,
  displayMode = 'frequency',
  onPriorKind = () => undefined,
  onPriorRole = () => undefined,
  onDisplayMode = () => undefined,
}: {
  seat: AnalyzerSeatState;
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
  onSetSource: (
    actionId: number,
    source: RangeSource,
    presetId?: string,
    manualRange?: Float32Array,
  ) => void;
  onPaintManual: (actionId: number, classIds: number[], weight: number) => void;
  variant?: VariantId;
  position?: Position;
  bigBlind?: number;
  players?: number;
  displayMode?: RangeDisplayMode;
  onPriorKind?: (seatId: number, kind: 'computed' | 'chart' | 'manual') => void;
  onPriorRole?: (seatId: number, action: PriorAction, vs?: Position) => void;
  onDisplayMode?: (mode: RangeDisplayMode) => void;
}) {
  const starting = action === null;
  const [selectedClassId, setSelectedClassId] = useState<number | null>(null);

  const displayWeights = useMemo<ArrayLike<number>>(() => {
    if (starting) return seat.startingRange;
    if (!node) return seat.startingRange;
    const averages = classAverageWeight(gridMode === 'prior' ? node.prior : node.posterior);
    let max = 0;
    for (let i = 0; i < averages.length; i++) if (averages[i] > max) max = averages[i];
    if (max <= 100) return averages;
    const factor = 100 / max;
    const scaled = new Float32Array(averages.length);
    for (let i = 0; i < averages.length; i++) scaled[i] = averages[i] * factor;
    return scaled;
  }, [starting, seat.startingRange, node, gridMode]);

  const displayShares = useMemo<Float32Array>(() => {
    if (starting || !node) return classSharesFromWeights(seat.startingRange);
    return classShares(gridMode === 'prior' ? node.prior : node.posterior);
  }, [starting, seat.startingRange, node, gridMode]);

  const meta = useMemo(
    () => seatPriorMeta({ variant, seat, position, bigBlind, players }),
    [variant, seat, position, bigBlind, players],
  );

  const startingStats = useMemo(() => {
    let full = 0;
    let mixed = 0;
    let off = 0;
    for (let id = 0; id < seat.startingRange.length; id++) {
      const weight = seat.startingRange[id]!;
      if (weight === 100) full += 1;
      else if (weight > 0) mixed += 1;
      else off += 1;
    }
    return { full, mixed, off, combos: weightedComboCount(seat.startingRange) };
  }, [seat.startingRange]);

  const rangeCombos = starting
    ? startingStats.combos
    : node
      ? gridMode === 'prior'
        ? node.compositionBefore.equivalentCombos
        : node.compositionAfter.equivalentCombos
      : 0;

  const source = action?.source ?? 'carry';
  const editable = starting || source === 'manual';
  const brushColors = rangeCellColors(brush);
  const selectedWeight =
    selectedClassId === null ? 0 : Math.round(Number(displayWeights[selectedClassId] ?? 0));
  const selectedShare = selectedClassId === null ? 0 : Number(displayShares[selectedClassId] ?? 0);
  const stackBb = Math.round(seat.stack / Math.max(1, bigBlind));

  useEffect(() => {
    setSelectedClassId(null);
  }, [seat.id, action?.id, starting, gridMode, editable]);

  const paint = (classIds: number[], weight: number): void => {
    if (starting) {
      onPaintStarting(seat.id, classIds, weight);
    } else if (action) {
      onPaintManual(action.id, classIds, weight);
    }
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
            {PRIOR_KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                className={seat.prior.kind === kind ? 'active' : ''}
                aria-pressed={seat.prior.kind === kind}
                data-control-id="analyzer.range.prior-kind"
                data-kind={kind}
                onClick={() => onPriorKind(seat.id, kind)}
              >
                {kind === 'computed' ? 'Computed' : kind === 'chart' ? 'Chart' : 'Manual'}
              </button>
            ))}
          </div>
          {seat.prior.kind === 'computed' && (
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
            {seat.prior.kind === 'chart' && (
              <label className="field">
                <span className="field-label">Chart</span>
                <select
                  className="select"
                  data-control-id="analyzer.range.preset"
                  value={matchingPreset(seat.startingRange)}
                  onChange={(event) => {
                    const presetId = event.target.value;
                    if (presetId) onApplyStartingPreset(seat.id, presetId);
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
          {seat.prior.kind === 'computed' && meta && (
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
          {seat.prior.kind === 'scenario' && (
            <p className="muted small" data-output-id="analyzer.range.prior-summary">
              Scenario range: explicit weights from the loaded example.
            </p>
          )}
          {seat.prior.kind === 'manual' && (
            <p className="muted small">
              Manual range. Paint the grid or import notation; the computed baseline is still
              available from the source buttons above.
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
                  onSetSource(action.id, 'manual', undefined, new Float32Array(node.posterior));
                } else if (next === 'preset') {
                  onSetSource(
                    action.id,
                    'preset',
                    action.presetId ?? presetIdForPosition(position),
                  );
                } else {
                  onSetSource(action.id, next);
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
                value={action?.presetId ?? presetIdForPosition(position)}
                onChange={(event) => {
                  if (action) onSetSource(action.id, 'preset', event.target.value);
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
      <div id="range-grid" data-control-id="analyzer.range.grid">
        <RangeGrid
          weights={displayWeights}
          brush={brush}
          onPaint={paint}
          readOnly={!editable}
          selectedClassId={editable ? selectedClassId : null}
          previewWeight={editable ? brush : undefined}
          onSelect={editable ? setSelectedClassId : undefined}
          shares={displayShares}
          displayMode={displayMode}
        />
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
          weights={seat.startingRange}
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
