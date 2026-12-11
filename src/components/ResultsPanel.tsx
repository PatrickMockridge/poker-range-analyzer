import type { EquityResult } from '../engine/equity';
import type { SeatState } from '../state/appReducer';
import { seatColor } from '../lib/colors';
import { elapsed, pct } from '../lib/format';
import type { WorkerJobState } from '../hooks/useEquityWorker';

function isEquityResult(result: unknown): result is EquityResult {
  return typeof result === 'object' && result !== null && 'players' in result;
}

export function ResultsPanel({
  state,
  seats,
  stale,
  canRun,
  precision,
  onPrecisionChange,
  runHint,
  onRun,
  onCancel,
}: {
  state: WorkerJobState;
  seats: readonly SeatState[];
  stale: boolean;
  canRun: boolean;
  precision: 'fast' | 'standard' | 'precise';
  onPrecisionChange: (precision: 'fast' | 'standard' | 'precise') => void;
  runHint: string | null;
  onRun: () => void;
  onCancel: () => void;
}) {
  const running = state.status === 'running';
  const result = isEquityResult(state.result) ? state.result : null;
  const liveEquities = running ? state.progress?.equities : undefined;
  const equities = result?.players.map((player) => player.equity) ?? liveEquities;

  return (
    <section className="panel results-panel">
      <div className="panel-head">
        <h2>Equity</h2>
        <div className="head-actions">
          <select
            className="select compact"
            aria-label="Trial count precision"
            value={precision}
            disabled={running}
            onChange={(event) =>
              onPrecisionChange(event.target.value as 'fast' | 'standard' | 'precise')
            }
          >
            <option value="fast">Fast</option>
            <option value="standard">Standard</option>
            <option value="precise">Precise</option>
          </select>
          {running ? (
            <button type="button" className="button ghost small" onClick={onCancel}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="button primary small"
              onClick={onRun}
              disabled={!canRun}
            >
              Run equity
            </button>
          )}
        </div>
      </div>

      {runHint && <p className="muted small">{runHint}</p>}

      {running && (
        <div className="progress">
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${state.progress ? Math.min(100, (state.progress.done / Math.max(1, state.progress.total)) * 100) : 0}%`,
              }}
            />
          </div>
          <span className="muted small">
            {state.progress
              ? `${state.progress.done.toLocaleString()} / ${state.progress.total.toLocaleString()} trials · ${elapsed(state.progress.elapsedMs)}`
              : 'Starting…'}
          </span>
        </div>
      )}

      {state.status === 'error' && (
        <div className="notice error" role="alert">
          <strong>{state.error?.code ?? 'Error'}</strong>
          <span>{state.error?.message}</span>
          {state.error?.playerIndex !== undefined && seats[state.error.playerIndex] && (
            <span className="muted small">Seat: {seats[state.error.playerIndex].label}</span>
          )}
        </div>
      )}

      {state.status === 'cancelled' && <div className="notice">Run cancelled.</div>}

      {equities && (
        <div className="equity-bars">
          {equities.map((equity, index) => {
            const player = result?.players[index];
            return (
              <div
                className={`equity-row${index === 0 ? ' hero' : ''}`}
                key={seats[index]?.label ?? index}
              >
                <div className="equity-row-head">
                  <span className="row-name">
                    <span
                      className="seat-dot"
                      style={{ background: seatColor(index) }}
                      aria-hidden="true"
                    />
                    {player?.label ?? seats[index]?.label ?? `Player ${index + 1}`}
                  </span>
                  <span className="row-value">{pct(equity, 2)}</span>
                </div>
                <div
                  className="bar-track"
                  role="img"
                  aria-label={`${player?.label ?? seats[index]?.label}: ${pct(equity, 2)} equity`}
                >
                  <div
                    className="bar-fill"
                    style={{ width: `${equity * 100}%`, background: seatColor(index) }}
                  />
                </div>
                {player && (
                  <span className="muted small">
                    win {pct(player.win, 1)} · tie {pct(player.tie, 1)}
                    {player.ci95 > 0 ? ` · ±${(player.ci95 * 100).toFixed(2)}pp` : ''}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}

      {result && (
        <div className="meta-row">
          <span className="badge">
            {result.method === 'exact' ? 'exact enumeration' : 'Monte Carlo'}
          </span>
          <span className="badge">{result.trials.toLocaleString()} trials</span>
          <span className="badge">{elapsed(result.elapsedMs)}</span>
          <span className="badge" title="Deterministic run seed">
            seed {result.seed}
          </span>
          {stale && <span className="badge warn">Inputs changed — rerun</span>}
        </div>
      )}

      {result?.warnings.map((warning) => (
        <p className="muted small" key={warning}>
          {warning}
        </p>
      ))}
    </section>
  );
}
