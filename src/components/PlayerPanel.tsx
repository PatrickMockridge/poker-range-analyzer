import { PRESETS } from '../engine/presets';
import { nonzeroClassCount, weightedComboCount, type RangeWeights } from '../engine/range';
import { seatColor } from '../lib/colors';
import type { SeatState } from '../state/appReducer';
import { HandNotationInput } from './HandNotationInput';
import { RangeGrid } from './RangeGrid';

const BRUSHES = [0, 25, 50, 75, 100];

export function PlayerPanel({
  seat,
  index,
  brush,
  onBrushChange,
  onPaint,
  onImport,
  onApplyPreset,
}: {
  seat: SeatState;
  index: number;
  brush: number;
  onBrushChange: (brush: number) => void;
  onPaint: (classIds: number[], weight: number) => void;
  onImport: (weights: RangeWeights) => void;
  onApplyPreset: (presetId: string) => void;
}) {
  return (
    <section className="panel range-panel">
      <div className="panel-head">
        <h2>
          <span className="seat-dot" style={{ background: seatColor(index) }} aria-hidden="true" />
          {seat.label}&apos;s range
        </h2>
        <span className="muted small">
          {nonzeroClassCount(seat.weights)}{' '}
          {nonzeroClassCount(seat.weights) === 1 ? 'class' : 'classes'} ·{' '}
          {weightedComboCount(seat.weights).toFixed(1)} combos
        </span>
      </div>

      <div className="range-toolbar">
        <label className="field">
          <span className="field-label">Preset</span>
          <select
            className="select"
            value=""
            onChange={(event) => {
              const presetId = event.target.value;
              if (presetId) onApplyPreset(presetId);
            }}
          >
            <option value="">Apply 10-handed baseline…</option>
            {PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </label>

        <div className="brush" role="group" aria-label="Paint weight">
          <span className="field-label">Brush</span>
          <div className="brush-buttons">
            {BRUSHES.map((value) => (
              <button
                key={value}
                type="button"
                className={`brush-button${brush === value ? ' active' : ''}`}
                aria-pressed={brush === value}
                onClick={() => onBrushChange(value)}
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
              aria-label="Custom brush weight"
              onChange={(event) => onBrushChange(Number(event.target.value))}
            />
            <span className="brush-readout">{brush}%</span>
          </div>
        </div>
      </div>

      <RangeGrid weights={seat.weights} brush={brush} onPaint={onPaint} />
      <p className="muted small help">
        Drag to paint · right-click erases · arrow keys move · Space paints · Delete erases
      </p>
      <HandNotationInput key={index} weights={seat.weights} onImport={onImport} />
    </section>
  );
}
