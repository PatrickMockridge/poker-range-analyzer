import { useEffect, useMemo, useState } from 'react';
import type { DrawBeliefNode } from '../../engine/belief/conditioningDraw';
import type { VariantBeliefNode } from '../../engine/belief/conditioningVariant';
import type { ActionRecord, RangeSource } from '../../engine/hand/types';
import { classLabel } from '../../engine/variant/classes';
import { formatVariantRange, parseVariantRange } from '../../engine/variant/notation';
import { variantPresetsFor } from '../../engine/variant/presets';
import {
  expandVariantRange,
  sparseEquivalentCombos,
  sparseRankShares,
} from '../../engine/variant/sparseRange';
import type { VariantRange } from '../../engine/variant/types';
import type { AnalyzerSeatState, AnalyzerState } from '../../state/analyzerReducer';

type AnyNode = VariantBeliefNode | DrawBeliefNode;

const SOURCE_LABELS: Record<string, string> = {
  carry: 'Carried',
  model: 'Model',
  preset: 'Chart',
  manual: 'Pinned',
};

function holeSizeFor(state: AnalyzerState): number {
  return state.variant === 'omaha-hilo' ? 4 : 5;
}

/**
 * Variant range editor: class weights, notation import, presets, and posterior pinning.
 *
 * Design: starting ranges edit class weights; action ranges are read-only unless pinned. All
 * edits emit one denormalized action (`SET_VARIANT_RANGE`,
 * `SET_VARIANT_CLASS_WEIGHT`, `SET_ACTION_SOURCE`, or `SET_ACTION_MANUAL_VARIANT_RANGE`).
 * Notation, manual notation, errors, query, and preset choice are draft cells (`U-LOCAL`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-LOCAL, L-VARIANT, L-PROFILE
 * @control variant.range.preset, variant.range.notation, variant.range.apply-notation,
 * variant.range.search, variant.range.class-weight, variant.range.source,
 * variant.range.chart, variant.range.pin, variant.range.clear-pin,
 * variant.range.manual-notation, variant.range.apply-manual, variant.range.combos,
 * variant.range.pins, variant.range.errors, variant.range.node-summary,
 * variant.range.rank-shares
 */
export function VariantRangePanel({
  state,
  seat,
  action,
  node,
  onSetStartingRange,
  onSetClassWeight,
  onApplyPreset,
  onSetSource,
  onSetManualRange,
}: {
  state: AnalyzerState;
  seat: AnalyzerSeatState;
  action: ActionRecord | null;
  node: AnyNode | null;
  onSetStartingRange: (seatId: number, range: VariantRange) => void;
  onSetClassWeight: (seatId: number, classKey: string, weight: number) => void;
  onApplyPreset: (seatId: number, presetId: string) => void;
  onSetSource: (
    actionId: number,
    source: RangeSource,
    presetId?: string,
    range?: VariantRange,
  ) => void;
  onSetManualRange: (actionId: number, range: VariantRange | undefined) => void;
}) {
  const starting = action === null;
  const presets = variantPresetsFor(state.variant);
  const holeSize = holeSizeFor(state);
  const [presetChoice, setPresetChoice] = useState('');
  const [notation, setNotation] = useState('');
  const [manualNotation, setManualNotation] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    setPresetChoice('');
    setErrors([]);
    setManualNotation('');
  }, [seat.id, starting]);
  useEffect(() => {
    setNotation(seat.variantRange ? formatVariantRange(seat.variantRange) : '');
  }, [seat.id, seat.variantRange]);

  const expanded = useMemo(() => {
    if (!seat.variantRange) return null;
    try {
      return expandVariantRange(seat.variantRange, holeSize);
    } catch {
      return null;
    }
  }, [seat.variantRange, holeSize]);

  const classes = useMemo(() => {
    if (!seat.variantRange) return [];
    const weights = new Map<string, number>();
    for (const entry of seat.variantRange.entries) {
      if (entry.kind !== 'class') continue;
      weights.set(entry.classKey, Math.max(weights.get(entry.classKey) ?? 0, entry.weight));
    }
    return [...weights.entries()]
      .map(([classKey, weight]) => ({ classKey, weight, label: classLabel(classKey) }))
      .sort((a, b) => b.weight - a.weight || a.classKey.localeCompare(b.classKey));
  }, [seat.variantRange]);

  const pins = seat.variantRange?.entries.filter((entry) => entry.kind === 'combo').length ?? 0;
  const filteredClasses = classes.filter((entry) => {
    const needle = query.trim().toUpperCase();
    return (
      needle.length === 0 ||
      entry.classKey.toUpperCase().includes(needle) ||
      entry.label.toUpperCase().includes(needle)
    );
  });
  const shownClasses = filteredClasses.slice(0, 200);
  const rankShares = useMemo(() => (node ? sparseRankShares(node.posterior) : []), [node]);
  const priorRankShares = useMemo(() => (node ? sparseRankShares(node.prior) : []), [node]);

  const applyNotation = (text: string, target: 'starting' | 'manual'): void => {
    const parsed = parseVariantRange(text, state.variant, holeSize, { mode: 'replace' });
    if (parsed.errors.length > 0) {
      setErrors(parsed.errors.map((error) => `${error.token}: ${error.message}`));
      return;
    }
    setErrors([]);
    if (target === 'starting') {
      setPresetChoice('');
      onSetStartingRange(seat.id, parsed.range);
    } else if (action) {
      onSetManualRange(action.id, parsed.range);
    }
  };

  const pinPosterior = (): void => {
    if (!action || !node) return;
    let max = 0;
    for (let i = 0; i < node.posterior.weights.length; i++) {
      if (node.posterior.weights[i] > max) max = node.posterior.weights[i];
    }
    if (max <= 0) return;
    const entries: VariantRange['entries'] = [];
    for (let i = 0; i < node.posterior.comboIds.length; i++) {
      const weight = Math.round((node.posterior.weights[i] / max) * 100);
      if (weight > 0) {
        entries.push({
          kind: 'combo',
          comboId: node.posterior.comboIds[i],
          weight,
        });
      }
    }
    onSetManualRange(action.id, { variant: state.variant, entries });
  };

  if (starting) {
    return (
      <div className="variant-range-panel">
        <div className="inspector-subhead">
          <div>
            <h3>{seat.label} · starting range</h3>
            <p className="muted small">
              Edit the class list directly or import notation. The range is the set of hands this
              player can hold before the recorded actions.
            </p>
          </div>
          <span className="badge" data-output-id="variant.range.combos">
            {expanded ? sparseEquivalentCombos(expanded).toFixed(1) : 0} combos
          </span>
        </div>

        <div className="range-toolbar">
          <label className="field">
            <span className="field-label">Preset</span>
            <select
              className="select"
              data-control-id="variant.range.preset"
              value={presetChoice}
              onChange={(event) => {
                const presetId = event.target.value;
                setPresetChoice(presetId);
                if (presetId) onApplyPreset(seat.id, presetId);
              }}
            >
              <option value="">Custom / choose a baseline…</option>
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
          <span className="muted small" data-output-id="variant.range.pins">
            {pins} exact pin{pins === 1 ? '' : 's'}
          </span>
        </div>

        <label className="field">
          <span className="field-label">Notation</span>
          <textarea
            className="input notation-input"
            rows={3}
            value={notation}
            data-control-id="variant.range.notation"
            onChange={(event) => setNotation(event.target.value)}
            placeholder={
              state.variant === 'omaha-hilo'
                ? 'AA**, A2**, AKQJ/ds, 99-22**'
                : 'AAK**, AKQJ9/flush, A234*/4flush'
            }
          />
        </label>
        <button
          type="button"
          className="button primary small"
          data-control-id="variant.range.apply-notation"
          onClick={() => applyNotation(notation, 'starting')}
        >
          Replace starting range
        </button>
        {errors.length > 0 && (
          <p className="notice error small" data-output-id="variant.range.errors">
            {errors.join(' · ')}
          </p>
        )}

        <h4>Classes</h4>
        {classes.length === 0 ? (
          <p className="muted small">No class entries yet. Apply a preset or paste notation.</p>
        ) : (
          <>
            <input
              className="input compact-input"
              type="search"
              placeholder="Search classes (AAKK, ds, 4flush…)"
              value={query}
              data-control-id="variant.range.search"
              onChange={(event) => setQuery(event.target.value)}
            />
            <p className="muted small">
              Showing {shownClasses.length} of {classes.length} classes.
            </p>
            <div className="variant-class-list">
              {shownClasses.map((entry) => (
                <div className="variant-class-row" key={entry.classKey}>
                  <span className="variant-class-label" title={entry.classKey}>
                    {entry.label}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={entry.weight}
                    aria-label={`${entry.label} weight`}
                    data-control-id="variant.range.class-weight"
                    data-class-key={entry.classKey}
                    onChange={(event) => {
                      setPresetChoice('');
                      onSetClassWeight(seat.id, entry.classKey, Number(event.target.value));
                    }}
                  />
                  <span className="muted small">{entry.weight}%</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  const source = action?.source ?? 'carry';
  return (
    <div className="variant-range-panel">
      <div className="inspector-subhead">
        <div>
          <h3>{seat.label} · range after action</h3>
          <p className="muted small">
            Posterior = the range left after the recorded action under the selected profile. Variant
            ranges are stored per concrete hand.
          </p>
        </div>
        <span className={`badge source-${source}`}>{SOURCE_LABELS[source] ?? source}</span>
      </div>

      <div className="source-controls">
        <label className="field">
          <span className="field-label">Source</span>
          <select
            className="select compact"
            data-control-id="variant.range.source"
            value={source}
            onChange={(event) => {
              if (!action) return;
              const next = event.target.value as RangeSource;
              if (next === 'manual') pinPosterior();
              else if (next === 'preset') onSetSource(action.id, 'preset', presets[0]?.id);
              else onSetSource(action.id, next);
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
              data-control-id="variant.range.chart"
              value={action?.presetId ?? presets[0]?.id ?? ''}
              onChange={(event) => action && onSetSource(action.id, 'preset', event.target.value)}
            >
              {presets.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {node && (
        <>
          <div className="node-summary" data-output-id="variant.range.node-summary">
            <span className="badge">
              {sparseEquivalentCombos(node.posterior).toFixed(1)} combos
            </span>
            <span className="badge">prior {sparseEquivalentCombos(node.prior).toFixed(1)}</span>
            {node.warnings.map((warning) => (
              <span className="badge warn" key={warning}>
                {warning}
              </span>
            ))}
          </div>
          <h4>Posterior rank classes</h4>
          <div className="variant-class-list" data-output-id="variant.range.rank-shares">
            {rankShares.slice(0, 40).map((entry) => {
              const before =
                priorRankShares.find((prior) => prior.rankKey === entry.rankKey)?.share ?? 0;
              return (
                <div className="variant-class-row" key={entry.rankKey}>
                  <span className="variant-class-label" title={entry.rankKey}>
                    {entry.rankKey}
                  </span>
                  <span className="class-share-bar" aria-hidden="true">
                    <span style={{ width: `${entry.share * 100}%` }} />
                  </span>
                  <span className="muted small">
                    {(entry.share * 100).toFixed(1)}% ({(before * 100).toFixed(1)}%)
                  </span>
                </div>
              );
            })}
          </div>
          <h4>Manual override</h4>
          <p className="muted small">
            Pin the exact posterior combos, or paste notation to replace the range for this action.
          </p>
          <div className="head-actions">
            <button
              type="button"
              className="button ghost small"
              data-control-id="variant.range.pin"
              onClick={pinPosterior}
            >
              Pin posterior range
            </button>
            <button
              type="button"
              className="button ghost small"
              data-control-id="variant.range.clear-pin"
              onClick={() => action && onSetManualRange(action.id, undefined)}
            >
              Clear pin
            </button>
          </div>
          <textarea
            className="input notation-input"
            rows={2}
            value={manualNotation}
            data-control-id="variant.range.manual-notation"
            onChange={(event) => setManualNotation(event.target.value)}
            placeholder="Manual notation for this action"
          />
          <button
            type="button"
            className="button primary small"
            data-control-id="variant.range.apply-manual"
            onClick={() => applyNotation(manualNotation, 'manual')}
          >
            Set manual range
          </button>
        </>
      )}
    </div>
  );
}
