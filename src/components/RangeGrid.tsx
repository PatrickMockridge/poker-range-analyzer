import { useCallback, useEffect, useRef } from 'react';
import { RANKS_DESC, RANK_CHARS } from '../engine/cards';
import { classLabel, gridCellToClassId } from '../engine/range';
import type { RangeDisplayMode } from '../state/analyzerReducer';
import { rangeCellColors } from '../lib/colors';

const GRID_RANKS = RANKS_DESC.map((rank) => RANK_CHARS[rank]);

function formatShare(percent: number): string {
  if (percent <= 0) return '0%';
  return `${percent.toFixed(1)}%`;
}

/**
 * 13x13 weighted range grid.
 *
 * Design: one button per class (169 cells). The host selects the control family and paint
 * transition (`range.grid.cell` → `PAINT_STARTING`, `range.grid.manual-cell` → `PAINT_MANUAL`);
 * a read-only grid emits nothing. A selected cell can preview the current brush weight without
 * changing the stored range. Painting state is refs, not state (`U-LOCAL`, `U-RESPONSE`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-LOCAL, U-RESPONSE
 * @control range.grid.cell, range.grid.manual-cell, range.grid.weight, range.grid.share
 */
export function RangeGrid({
  weights,
  brush,
  onPaint = () => undefined,
  readOnly = false,
  selectedClassId = null,
  previewWeight,
  onSelect,
  shares,
  displayMode = 'frequency',
  controlId = 'range.grid.cell',
}: {
  weights: ArrayLike<number>;
  brush: number;
  onPaint?: (classIds: number[], weight: number) => void;
  readOnly?: boolean;
  selectedClassId?: number | null;
  previewWeight?: number;
  onSelect?: (classId: number) => void;
  /** Share of range mass per class, 0..1. */
  shares?: ArrayLike<number>;
  displayMode?: RangeDisplayMode;
  controlId?: string;
}) {
  let maxShare = 0;
  if (shares) {
    for (let id = 0; id < weights.length; id++) {
      if ((shares[id] ?? 0) > maxShare) maxShare = shares[id] ?? 0;
    }
  }
  const shareMode = displayMode === 'share' && shares !== undefined;
  const painting = useRef(false);
  const erasing = useRef(false);

  useEffect(() => {
    const stop = (): void => {
      painting.current = false;
    };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, []);

  const apply = useCallback(
    (row: number, col: number, erase: boolean): void => {
      if (readOnly) return;
      onPaint([gridCellToClassId(row, col)], erase ? 0 : brush);
    },
    [brush, onPaint, readOnly],
  );

  return (
    <div className="range-grid-scroll">
      <div
        className={`range-grid${readOnly ? ' read-only' : ''}`}
        role="grid"
        aria-label="Range grid"
        aria-readonly={readOnly}
        data-selected-class-id={selectedClassId ?? undefined}
      >
        <div className="rg-row" role="row">
          <span className="rg-corner" />
          {GRID_RANKS.map((rank) => (
            <span key={rank} className="rg-head" role="columnheader">
              {rank}
            </span>
          ))}
        </div>
        {GRID_RANKS.map((rowLabel, row) => (
          <div className="rg-row" role="row" key={rowLabel}>
            <span className="rg-head" role="rowheader">
              {rowLabel}
            </span>
            {GRID_RANKS.map((_, col) => {
              const id = gridCellToClassId(row, col);
              const weight = weights[id];
              const weightLabel = Math.round(weight);
              const share = shares?.[id] ?? 0;
              const sharePercent = share * 100;
              const shareColor = maxShare > 0 ? (share / maxShare) * 100 : 0;
              const label = classLabel(id);
              const selected = selectedClassId === id;
              const preview =
                selected && previewWeight !== undefined ? Math.round(previewWeight) : null;
              const shownWeight = preview ?? weight;
              const colors = rangeCellColors(
                shareMode && preview === null ? shareColor : shownWeight,
              );
              const sharePart = shares ? `, ${sharePercent.toFixed(1)} percent of range` : '';
              const ariaLabel =
                preview !== null && preview !== weightLabel
                  ? `${label}, stored ${weightLabel} percent${sharePart}, preview ${preview} percent`
                  : `${label}, ${weightLabel} percent${sharePart}`;
              const outputValue = shareMode ? sharePercent : weightLabel;
              const hasOutput = shareMode ? share > 0 : weight > 0;
              return (
                <button
                  type="button"
                  role="gridcell"
                  key={col}
                  id={`rg-${row}-${col}`}
                  className={`rg-cell${selected ? ' rg-cell-selected' : ''}`}
                  style={{ background: colors.background, color: colors.color }}
                  aria-label={ariaLabel}
                  aria-selected={selected || undefined}
                  data-control-id={controlId}
                  data-class-id={id}
                  data-preview-weight={preview ?? undefined}
                  onPointerDown={(event) => {
                    if (readOnly) return;
                    onSelect?.(id);
                    if (event.button === 2) {
                      event.preventDefault();
                      erasing.current = true;
                    } else if (event.button === 0) {
                      erasing.current = brush === 0;
                    } else {
                      return;
                    }
                    painting.current = true;
                    apply(row, col, erasing.current);
                  }}
                  onPointerEnter={() => {
                    if (!readOnly && painting.current) apply(row, col, erasing.current);
                  }}
                  onFocus={() => {
                    if (!readOnly) onSelect?.(id);
                  }}
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={(event) => {
                    if (!readOnly && event.detail === 0) {
                      onSelect?.(id);
                      apply(row, col, brush === 0);
                    }
                  }}
                  onKeyDown={(event) => {
                    let nextRow = row;
                    let nextCol = col;
                    if (event.key === 'ArrowUp') nextRow = Math.max(0, row - 1);
                    else if (event.key === 'ArrowDown') nextRow = Math.min(12, row + 1);
                    else if (event.key === 'ArrowLeft') nextCol = Math.max(0, col - 1);
                    else if (event.key === 'ArrowRight') nextCol = Math.min(12, col + 1);
                    else if (event.key === 'Backspace' || event.key === 'Delete') {
                      event.preventDefault();
                      if (!readOnly) apply(row, col, true);
                      return;
                    } else {
                      return;
                    }
                    event.preventDefault();
                    document.getElementById(`rg-${nextRow}-${nextCol}`)?.focus();
                  }}
                >
                  <span className="rg-label">{label}</span>
                  {hasOutput && (
                    <span
                      className="rg-weight"
                      data-output-id={shareMode ? 'range.grid.share' : 'range.grid.weight'}
                      data-share={shareMode ? share.toFixed(4) : undefined}
                    >
                      {shareMode ? formatShare(outputValue) : `${weightLabel}%`}
                    </span>
                  )}
                  {preview !== null && preview !== weightLabel && (
                    <span className="rg-preview">→{preview}%</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
