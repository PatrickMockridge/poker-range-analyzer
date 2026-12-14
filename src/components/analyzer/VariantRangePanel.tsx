import { useEffect, useMemo, useState } from 'react';
import type { DrawBeliefNode } from '../../engine/belief/conditioningDraw';
import type { VariantBeliefNode } from '../../engine/belief/conditioningVariant';
import { formatCard, RANK_CHARS } from '../../engine/cards';
import type {
  ActionRangeState,
  ActionRecord,
  Position,
  RangeSource,
} from '../../engine/hand/types';
import { rangeSourceOf } from '../../engine/hand/actionRange';
import type { PriorAction } from '../../engine/range/priorModel';
import { comboCardsOf, comboCountFor } from '../../engine/variant/combinadics';
import {
  canonicalRankPattern,
  classLabel,
  expandClass,
  expandPattern,
  shapeLabel,
  SHAPE_LABELS,
} from '../../engine/variant/classes';
import {
  formatVariantRange,
  parseVariantRange,
  patternEntryKey,
} from '../../engine/variant/notation';
import { variantPresetsFor } from '../../engine/variant/presets';
import {
  expandVariantRange,
  sparseEquivalentCombos,
  sparseRankShares,
} from '../../engine/variant/sparseRange';
import {
  MAX_ACTIVE_COMBOS,
  type VariantPatternEntry,
  type VariantRange,
  type VariantRangeEntry,
} from '../../engine/variant/types';
import type { AnalyzerSeatState, AnalyzerState } from '../../state/analyzerReducer';
import { resolvePriorMeta } from '../../state/rangeDefaults';
import {
  PRIOR_BASES,
  PRIOR_BASE_LABELS,
  ROLE_OPTIONS,
  positionLabel,
  roleLabel,
  roleValue,
} from './priorOptions';

type AnyNode = VariantBeliefNode | DrawBeliefNode;

const SOURCE_LABELS: Record<string, string> = {
  carry: 'Carried',
  model: 'Model',
  preset: 'Chart',
  manual: 'Pinned',
};

const SOURCE_TITLES: Record<string, string> = {
  carry: 'Carried: no profile reweighting (the draw model still samples hidden replacements).',
  model: 'Model: reweighted by the selected profile.',
  preset: 'Chart: a starting preset, not a posterior.',
  manual: 'Pinned: a manually edited range.',
};

const RANK_OPTIONS = RANK_CHARS.split('')
  .reverse()
  .map((rank) => ({ value: rank, label: rank === 'T' ? '10' : rank }));

function holeSizeFor(state: AnalyzerState): number {
  return state.variant === 'omaha-hilo' ? 4 : 5;
}

function defaultBuilderRanks(holeSize: number): string[] {
  return Array.from({ length: holeSize }, (_, index) => (index < 2 ? 'A' : ''));
}

function formatCount(value: number): string {
  return Math.round(value).toLocaleString('en-US');
}

function shapeDisplay(holeSize: number, shape: string): string {
  const label = shapeLabel(holeSize, shape);
  const duplicates = Object.values(SHAPE_LABELS[holeSize] ?? {}).filter(
    (candidate) => candidate === label,
  ).length;
  return duplicates > 1 ? `${label} (${shape.replaceAll(',', '+')})` : label;
}

/**
 * Variant range editor: pattern rows, an add-pattern builder, notation, and posterior pinning.
 *
 * Design: the starting range is edited as pattern entries. Sliders update one entry in place
 * and keep zero-weight rows visible; adding or removing a row rewrites the entry list. All
 * starting edits dispatch `SET_VARIANT_RANGE`. The starting rank-share chart and the posterior
 * rank-share chart share one output family but are distinguished by `data-mode`
 * (`U-RESPONSE`). Notation, builder drafts, and errors are local cells (`U-LOCAL`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-RESPONSE, U-LOCAL, L-VARIANT, L-PROFILE, L-PRIOR
 * @control variant.range.prior-kind, variant.range.prior-role,
 * variant.range.prior-summary, variant.range.prior-mix,
 * variant.range.preset, variant.range.notation, variant.range.apply-notation,
 * variant.range.pattern-weight, variant.range.remove-pattern, variant.range.pattern-ranks,
 * variant.range.pattern-shape, variant.range.add-pattern, variant.range.source,
 * variant.range.chart, variant.range.pin, variant.range.clear-pin,
 * variant.range.manual-notation, variant.range.apply-manual, variant.range.combos,
 * variant.range.pins, variant.range.errors, variant.range.node-summary,
 * variant.range.rank-shares
 */
export function VariantRangePanel({
  state,
  seat,
  variantRange,
  action,
  node,
  onSetStartingRange,
  onApplyPreset,
  onSetRange,
  position = 'BTN',
  bigBlind = 20,
  onPriorKind = () => undefined,
  onPriorRole = () => undefined,
}: {
  state: AnalyzerState;
  seat: AnalyzerSeatState;
  variantRange: VariantRange | null;
  action: ActionRecord | null;
  node: AnyNode | null;
  onSetStartingRange: (seatId: number, range: VariantRange) => void;
  onApplyPreset: (seatId: number, presetId: string) => void;
  onSetRange: (actionId: number, range: ActionRangeState) => void;
  position?: Position;
  bigBlind?: number;
  onPriorKind?: (seatId: number, basis: 'model' | 'chart' | 'manual') => void;
  onPriorRole?: (seatId: number, action: PriorAction, vs?: Position) => void;
}) {
  const starting = action === null;
  const presets = variantPresetsFor(state.variant);
  const holeSize = holeSizeFor(state);
  const priorMeta = useMemo(
    () =>
      resolvePriorMeta({
        variant: state.variant,
        prior: seat.prior,
        position,
        stack: seat.stack,
        bigBlind,
      }),
    [state.variant, seat.prior, seat.stack, position, bigBlind],
  );
  const stackBb = Math.round(seat.stack / Math.max(1, bigBlind));
  const [notation, setNotation] = useState('');
  const [manualNotation, setManualNotation] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [builderRanks, setBuilderRanks] = useState<string[]>(() => defaultBuilderRanks(holeSize));
  const [builderShape, setBuilderShape] = useState('');
  const [builderError, setBuilderError] = useState('');

  useEffect(() => {
    setErrors([]);
    setManualNotation('');
    setBuilderRanks(defaultBuilderRanks(holeSize));
    setBuilderShape('');
    setBuilderError('');
  }, [seat.id, starting, holeSize]);

  useEffect(() => {
    setNotation(variantRange ? formatVariantRange(variantRange) : '');
  }, [seat.id, variantRange]);

  const expanded = useMemo(() => {
    if (!variantRange) return null;
    try {
      return expandVariantRange(variantRange, holeSize);
    } catch {
      return null;
    }
  }, [variantRange, holeSize]);

  const rows = useMemo(() => {
    if (!variantRange) return [];
    return variantRange.entries.map((entry, index) => {
      if (entry.kind === 'pattern') {
        let combos = 0;
        try {
          combos = expandPattern(entry.pattern, entry.shape).length;
        } catch {
          combos = 0;
        }
        const shape = entry.shape ? shapeDisplay(holeSize, entry.shape) : 'any suit shape';
        return {
          index,
          entry,
          label: `${canonicalRankPattern(entry.pattern)} · ${shape}`,
          combos: combos as number | null,
        };
      }
      if (entry.kind === 'class') {
        let combos = 0;
        try {
          combos = expandClass(entry.classKey).length;
        } catch {
          combos = 0;
        }
        return { index, entry, label: classLabel(entry.classKey), combos: combos as number | null };
      }
      return {
        index,
        entry,
        label: comboCardsOf(entry.comboId, holeSize)
          .map((card) => formatCard(card))
          .join(''),
        combos: null as number | null,
      };
    });
  }, [variantRange, holeSize]);

  const patternRows = rows.filter((row) => row.entry.kind !== 'combo');
  const pins = rows.filter((row) => row.entry.kind === 'combo');
  const startingWeightRows = patternRows.filter((row) => row.entry.weight > 0).slice(0, 20);
  const activeRawCombos = patternRows
    .filter((row) => row.entry.weight > 0)
    .reduce((sum, row) => sum + (row.combos ?? 0), 0);
  const overlap = expanded !== null && activeRawCombos > expanded.comboIds.length;

  const totalCombos = expanded ? sparseEquivalentCombos(expanded) : 0;
  const totalHands = comboCountFor(holeSize);
  const sharePct = totalHands > 0 ? (totalCombos / totalHands) * 100 : 0;
  const shareText = sharePct > 0 && sharePct < 0.01 ? '<0.01' : sharePct.toFixed(2);
  const totalText = totalCombos.toLocaleString('en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const shapeOptions = useMemo(() => Object.entries(SHAPE_LABELS[holeSize] ?? {}), [holeSize]);
  const builderPattern = useMemo(() => {
    try {
      return canonicalRankPattern(builderRanks.map((rank) => rank || '*').join(''));
    } catch {
      return '';
    }
  }, [builderRanks]);
  const builderPreview = useMemo(() => {
    if (!builderPattern) return { count: 0, error: 'Invalid rank pattern.' };
    try {
      const count = expandPattern(builderPattern, builderShape || undefined).length;
      if (count === 0) return { count, error: 'No hands match this pattern and suit shape.' };
      if (count > MAX_ACTIVE_COMBOS) {
        const fullSpace = holeSize === 4 ? 270_725 : 2_598_960;
        const game = holeSize === 4 ? 'Omaha' : 'draw';
        return {
          count,
          error: `This pattern has ${formatCount(
            count,
          )} combos; the active-combination limit is ${formatCount(
            MAX_ACTIVE_COMBOS,
          )}. Narrow the ranks or suit shape. A full ${game} range is ${formatCount(
            fullSpace,
          )} hands, above the cap.`,
        };
      }
      return { count, error: '' };
    } catch (error) {
      return { count: 0, error: (error as Error).message };
    }
  }, [builderPattern, builderShape]);

  const rankShares = useMemo(() => (node ? sparseRankShares(node.posterior) : []), [node]);
  const priorRankShares = useMemo(() => (node ? sparseRankShares(node.prior) : []), [node]);
  const startingRankShares = useMemo(
    () => (expanded && expanded.comboIds.length <= 20_000 ? sparseRankShares(expanded) : []),
    [expanded],
  );

  const applyNotation = (text: string, target: 'starting' | 'manual'): void => {
    const parsed = parseVariantRange(text, state.variant, holeSize, { mode: 'replace' });
    if (parsed.errors.length > 0) {
      setErrors(parsed.errors.map((error) => `${error.token}: ${error.message}`));
      return;
    }
    setErrors([]);
    if (target === 'starting') {
      onSetStartingRange(seat.id, parsed.range);
    } else if (action) {
      onSetRange(action.id, {
        kind: 'manual',
        value: {
          kind: state.variant === 'holdem' ? 'omaha-hilo' : state.variant,
          range: parsed.range,
        },
      });
    }
  };

  const setRowWeight = (index: number, weight: number): void => {
    if (!variantRange) return;
    const entries: VariantRangeEntry[] = variantRange.entries.map((entry, rowIndex) =>
      rowIndex === index ? { ...entry, weight } : entry,
    );
    onSetStartingRange(seat.id, { variant: variantRange.variant, entries });
  };

  const removeRow = (index: number): void => {
    if (!variantRange) return;
    const entries = variantRange.entries.filter((_, rowIndex) => rowIndex !== index);
    onSetStartingRange(seat.id, { variant: variantRange.variant, entries });
  };

  const addPattern = (): void => {
    if (!builderPattern || builderPreview.error) return;
    const current = variantRange ?? { variant: state.variant, entries: [] };
    const key = patternEntryKey(builderPattern, builderShape || undefined);
    const existing = current.entries.findIndex(
      (entry) => entry.kind === 'pattern' && patternEntryKey(entry.pattern, entry.shape) === key,
    );
    const entry: VariantPatternEntry = builderShape
      ? { kind: 'pattern', pattern: builderPattern, shape: builderShape, weight: 100 }
      : { kind: 'pattern', pattern: builderPattern, weight: 100 };
    const entries: VariantRangeEntry[] = current.entries.slice();
    if (existing >= 0) {
      const previous = entries[existing] as VariantPatternEntry;
      entries[existing] = { ...entry, weight: previous.weight };
    } else {
      entries.push(entry);
    }
    const next: VariantRange = { variant: current.variant, entries };
    try {
      expandVariantRange(next, holeSize);
    } catch (error) {
      setBuilderError((error as Error).message);
      return;
    }
    setBuilderError('');
    onSetStartingRange(seat.id, next);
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
    onSetRange(action.id, {
      kind: 'manual',
      value: {
        kind: state.variant === 'holdem' ? 'omaha-hilo' : state.variant,
        range: { variant: state.variant, entries },
      },
    });
  };

  if (starting) {
    return (
      <div className="variant-range-panel">
        <div className="inspector-subhead">
          <div>
            <h3>{seat.label} · starting range</h3>
            <p className="muted small">
              The prior: the hands this player can hold before the recorded actions.
            </p>
          </div>
          <span
            className="badge"
            data-output-id="variant.range.combos"
            title="Equivalent combos: distinct five-card hands after weighting."
          >
            ≈ {totalText} effective combos · {shareText}% of {formatCount(totalHands)} hands
          </span>
        </div>

        <p className="muted small range-explainer">
          Each row is a hand pattern. The slider sets its weight from 0 (off) to 100 (full). Weights
          are relative, not shares, so 50 means half the normal density. The analyzer reweights
          these hands by the recorded action and the Profile tab&rsquo;s trust to produce the
          posterior.
          {state.variant === 'omaha-hilo'
            ? ' Omaha Hi-Lo scores high and low from these same hands; there is no separate low range.'
            : ''}
        </p>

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
                data-control-id="variant.range.prior-kind"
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
                data-control-id="variant.range.prior-role"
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
          {seat.prior.basis === 'model' && priorMeta && (
            <div className="prior-summary">
              <span className="badge source-computed" data-output-id="variant.range.prior-summary">
                Computed · {positionLabel(position)} {roleLabel(seat.prior)} · {stackBb} BB · model
                v1
              </span>
              <span className="muted small" data-output-id="variant.range.prior-mix">
                core {Math.round((priorMeta.core ?? priorMeta.threshold) * 100)}% · taper{' '}
                {Math.round(priorMeta.band * 100)}% · {priorMeta.mixed} mixed patterns
              </span>
            </div>
          )}
          {seat.prior.basis === 'chart' && priorMeta && (
            <div className="prior-summary">
              <span className="badge source-computed" data-output-id="variant.range.prior-summary">
                Chart ·{' '}
                {presets.find((preset) => preset.id === seat.prior.chartId)?.label ??
                  seat.prior.chartId ??
                  'default chart'}{' '}
                · exact support, tapered · {stackBb} BB · model v1
              </span>
              <span className="muted small" data-output-id="variant.range.prior-mix">
                core {Math.round((priorMeta.core ?? priorMeta.threshold) * 100)}% · taper{' '}
                {Math.round(priorMeta.band * 100)}% · {priorMeta.mixed} mixed patterns
              </span>
            </div>
          )}
          {seat.prior.basis === 'scenario' && (
            <p className="muted small" data-output-id="variant.range.prior-summary">
              Scenario range: explicit pattern weights from a loaded scenario or review.
            </p>
          )}
        </div>

        <div className="range-toolbar">
          {seat.prior.basis === 'chart' && (
            <label className="field">
              <span className="field-label">Preset</span>
              <select
                className="select"
                data-control-id="variant.range.preset"
                value={seat.prior.chartId ?? ''}
                onChange={(event) => {
                  const presetId = event.target.value;
                  if (presetId) onApplyPreset(seat.id, presetId);
                }}
              >
                <option value="">Current range (position baseline or your edits)</option>
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <span className="muted small" data-output-id="variant.range.pins">
            {pins.length} exact pin{pins.length === 1 ? '' : 's'}
          </span>
        </div>
        <p className="muted small" data-output-id="variant.range.preset-note">
          {seat.prior.basis === 'chart'
            ? 'Choosing a preset replaces the current range; editing a row below makes it manual.'
            : 'The source buttons choose between a computed baseline, a tapered chart, and your manual edits.'}
        </p>

        <section className="pattern-builder">
          <h4>Add a pattern</h4>
          <p className="muted small">
            Choose ranks (Any = wildcard) and an optional suit shape, then add the pattern at full
            weight. <span className="mono">*</span> means any rank.
          </p>
          <div className="pattern-builder-row">
            {builderRanks.map((rank, index) => (
              <select
                key={index}
                className="select compact"
                aria-label={`Rank slot ${index + 1}`}
                data-control-id="variant.range.pattern-ranks"
                data-rank-slot={index}
                value={rank}
                onChange={(event) => {
                  const next = builderRanks.slice();
                  next[index] = event.target.value;
                  setBuilderRanks(next);
                  setBuilderError('');
                }}
              >
                <option value="">Any</option>
                {RANK_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            ))}
            <select
              className="select compact"
              aria-label="Suit shape"
              data-control-id="variant.range.pattern-shape"
              value={builderShape}
              onChange={(event) => {
                setBuilderShape(event.target.value);
                setBuilderError('');
              }}
            >
              <option value="">Any suit shape</option>
              {shapeOptions.map(([shape, label]) => (
                <option key={shape} value={shape}>
                  {label} ({shape.replaceAll(',', '+')})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="button primary small"
              data-control-id="variant.range.add-pattern"
              onClick={addPattern}
              disabled={builderPreview.error !== ''}
            >
              Add pattern
            </button>
          </div>
          <p className={`muted small${builderPreview.error ? ' error-text' : ''}`}>
            {builderPreview.error || `${formatCount(builderPreview.count)} combos`}
          </p>
          {builderError && <p className="notice error small">{builderError}</p>}
        </section>

        <h4>
          {startingRankShares.length > 0 ? 'Starting rank classes' : 'Starting pattern weights'}
        </h4>
        <div
          className="variant-class-list"
          id="variant-range-rank-shares"
          data-output-id="variant.range.rank-shares"
          data-mode={startingRankShares.length > 0 ? 'starting' : 'starting-weights'}
        >
          {startingRankShares.length > 0 ? (
            startingRankShares.slice(0, 20).map((entry) => (
              <div
                className="variant-class-row variant-share-row"
                key={entry.rankKey}
                data-rank-key={entry.rankKey}
                data-share={entry.share.toFixed(4)}
              >
                <span className="variant-class-label" title={entry.rankKey}>
                  {entry.rankKey}
                </span>
                <span className="class-share-bar" aria-hidden="true">
                  <span style={{ width: `${(entry.share * 100).toFixed(2)}%` }} />
                </span>
                <span className="muted small">{(entry.share * 100).toFixed(1)}%</span>
              </div>
            ))
          ) : startingWeightRows.length > 0 ? (
            startingWeightRows.map((row) => (
              <div
                className="variant-class-row variant-share-row"
                key={row.index}
                data-weight-key={row.index}
                data-share={(row.entry.weight / 100).toFixed(4)}
              >
                <span className="variant-class-label" title={row.label}>
                  {row.label}
                </span>
                <span className="class-share-bar" aria-hidden="true">
                  <span style={{ width: `${row.entry.weight}%` }} />
                </span>
                <span className="muted small">{row.entry.weight}%</span>
              </div>
            ))
          ) : (
            <p className="muted small">No weighted hands in the starting range yet.</p>
          )}
        </div>
        {startingRankShares.length > 20 && (
          <p className="muted small">Top 20 rank classes shown.</p>
        )}

        <h4>Range patterns</h4>
        {patternRows.length === 0 ? (
          <p className="muted small">
            No patterns yet. Add a pattern, apply a preset, or use the notation editor.
          </p>
        ) : (
          <div className="variant-class-list">
            {patternRows.map((row) => (
              <div className="variant-class-row" key={`${row.entry.kind}-${row.index}`}>
                <span className="variant-class-label" title={row.label}>
                  {row.label}
                </span>
                <span className="muted small variant-class-combos">
                  {row.combos === null ? '—' : `${formatCount(row.combos)} combos`}
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={row.entry.weight}
                  aria-label={`${row.label} weight`}
                  aria-valuetext={`${row.entry.weight} out of 100`}
                  aria-controls="variant-range-rank-shares"
                  data-control-id="variant.range.pattern-weight"
                  data-entry-index={row.index}
                  onChange={(event) => setRowWeight(row.index, Number(event.target.value))}
                />
                <span className="muted small variant-class-weight">{row.entry.weight}/100</span>
                <button
                  type="button"
                  className="button ghost small"
                  data-control-id="variant.range.remove-pattern"
                  data-entry-index={row.index}
                  aria-label={`Remove ${row.label}`}
                  onClick={() => removeRow(row.index)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {overlap && (
          <p className="muted small">
            Some patterns overlap; overlapping hands use the highest weight.
          </p>
        )}

        {pins.length > 0 && (
          <>
            <h4>Exact hands</h4>
            <div className="variant-pin-list">
              {pins.map((pin) => (
                <span className="variant-pin" key={`combo-${pin.index}`}>
                  <span className="mono">{pin.label}</span>
                  <span className="muted small">{pin.entry.weight}/100</span>
                  <button
                    type="button"
                    className="button ghost small"
                    data-control-id="variant.range.remove-pattern"
                    data-entry-index={pin.index}
                    aria-label={`Remove ${pin.label}`}
                    onClick={() => removeRow(pin.index)}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </>
        )}

        <details className="advanced-notation">
          <summary>Advanced: notation</summary>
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
        </details>
      </div>
    );
  }

  const source = action ? rangeSourceOf(action.range) : 'carry';
  return (
    <div className="variant-range-panel">
      <div className="inspector-subhead">
        <div>
          <h3>{seat.label} · range after action</h3>
          <p className="muted small">
            Posterior = the same hands reweighted by the recorded action under the selected profile.
            {state.variant === 'omaha-hilo'
              ? ' Omaha Hi-Lo scores high and low from these same hands; the range is not split into a separate low range.'
              : ''}
          </p>
        </div>
        <span className={`badge source-${source}`} title={SOURCE_TITLES[source]}>
          {SOURCE_LABELS[source] ?? source}
        </span>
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
              else if (next === 'preset') {
                onSetRange(action.id, {
                  kind: 'chart',
                  presetId:
                    action.range.kind === 'chart' ? action.range.presetId : (presets[0]?.id ?? ''),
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
              data-control-id="variant.range.chart"
              value={
                action?.range.kind === 'chart' ? action.range.presetId : (presets[0]?.id ?? '')
              }
              onChange={(event) =>
                action && onSetRange(action.id, { kind: 'chart', presetId: event.target.value })
              }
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
          <div
            className="variant-class-list"
            data-output-id="variant.range.rank-shares"
            data-mode="posterior"
          >
            {rankShares.slice(0, 40).map((entry) => {
              const before =
                priorRankShares.find((prior) => prior.rankKey === entry.rankKey)?.share ?? 0;
              return (
                <div className="variant-class-row variant-share-row" key={entry.rankKey}>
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
              onClick={() => action && onSetRange(action.id, { kind: 'carry' })}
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
