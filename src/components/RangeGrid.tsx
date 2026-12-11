import { useCallback, useEffect, useRef } from 'react';
import { RANKS_DESC, RANK_CHARS } from '../engine/cards';
import { classLabel, gridCellToClassId } from '../engine/range';
import { rangeCellColors } from '../lib/colors';

const GRID_RANKS = RANKS_DESC.map((rank) => RANK_CHARS[rank]);

/**
 * 13x13 weighted range grid.
 *
 * Design: one button per class (169 cells). Painting emits `PAINT_STARTING` or `PAINT_MANUAL`
 * through `onPaint`; a read-only grid emits nothing. Painting state is refs, not state
 * (`U-DISABLED`, `U-LOCAL`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-DISABLED, U-LOCAL
 * @control range.grid.cell, range.grid.weight
 */
export function RangeGrid({
  weights,
  brush,
  onPaint = () => undefined,
  readOnly = false,
}: {
  weights: ArrayLike<number>;
  brush: number;
  onPaint?: (classIds: number[], weight: number) => void;
  readOnly?: boolean;
}) {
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
              const label = classLabel(id);
              const colors = rangeCellColors(weight);
              return (
                <button
                  type="button"
                  role="gridcell"
                  key={col}
                  id={`rg-${row}-${col}`}
                  className="rg-cell"
                  style={{ background: colors.background, color: colors.color }}
                  aria-label={`${label}, ${weightLabel} percent`}
                  data-control-id="range.grid.cell"
                  data-class-id={id}
                  onPointerDown={(event) => {
                    if (readOnly) return;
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
                  onContextMenu={(event) => event.preventDefault()}
                  onClick={(event) => {
                    if (!readOnly && event.detail === 0) apply(row, col, brush === 0);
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
                  {weight > 0 && (
                    <span className="rg-weight" data-output-id="range.grid.weight">
                      {weightLabel}%
                    </span>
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
