import { weightedComboCount } from '../engine/range';
import type { SeatState } from '../state/appReducer';
import { seatColor } from '../lib/colors';
import { pct } from '../lib/format';

export function SeatStrip({
  seats,
  selectedSeat,
  equities,
  onSelect,
  onAdd,
  onRemove,
}: {
  seats: readonly SeatState[];
  selectedSeat: number;
  equities?: readonly number[];
  onSelect: (index: number) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <div className="seat-strip">
      <div className="seat-chips" role="tablist" aria-label="Players">
        {seats.map((seat, index) => {
          const equity = equities?.[index];
          return (
            <div
              key={`${seat.label}-${index}`}
              className={`seat-chip${index === selectedSeat ? ' selected' : ''}`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={index === selectedSeat}
                className="seat-select"
                onClick={() => onSelect(index)}
              >
                <span
                  className="seat-dot"
                  style={{ background: seatColor(index) }}
                  aria-hidden="true"
                />
                <span className="seat-name">{seat.label}</span>
                <span className="seat-meta">
                  {weightedComboCount(seat.weights).toFixed(0)} combos
                  {equity !== undefined ? ` · ${pct(equity)}` : ''}
                </span>
              </button>
              {index > 0 && (
                <button
                  type="button"
                  className="seat-remove"
                  aria-label={`Remove ${seat.label}`}
                  onClick={() => onRemove(index)}
                >
                  ×
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          className="button ghost seat-add"
          onClick={onAdd}
          disabled={seats.length >= 10}
        >
          + Add villain
        </button>
      </div>
      <span className="muted small">
        {seats.length} of 10 players · hero + {seats.length - 1} villain
        {seats.length - 1 === 1 ? '' : 's'}
      </span>
    </div>
  );
}
