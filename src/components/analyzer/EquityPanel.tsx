import type { ConditioningResult } from '../../engine/belief/conditioning';
import type { SidePotEquityResult } from '../../engine/equity/sidePotEquity';
import type { Replay } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { seatColor } from '../../lib/colors';
import { elapsed, pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { selectJobStale } from '../../state/jobReducer';
import { buildHoldemEquityConfig, trialsForHoldemEquity } from '../../state/jobConfigs';
import type { SerializedSidePotConfig } from '../../workers/protocol';

function isSidePotResult(result: unknown): result is SidePotEquityResult {
  return (
    typeof result === 'object' && result !== null && 'totalPot' in result && 'players' in result
  );
}

/**
 * Hold'em equity panel driven by the worker job cell.
 *
 * Design: Run captures the analyzer signature and dispatches `JOB_START`; Cancel triggers the
 * client's cooperative cancellation. Every rendered number is a projection of
 * `jobState` (`P-REIFY`); staleness is `selectJobStale`, never local state.
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, P-REIFY, P-GUARD, P-CANCEL
 * @control analyzer.equity.run, analyzer.equity.cancel, analyzer.equity.progress,
 * analyzer.equity.error, analyzer.equity.headline, analyzer.equity.table, analyzer.equity.meta,
 * analyzer.equity.multi-pot, analyzer.equity.warnings, analyzer.equity.empty
 */
export function EquityPanel({
  state,
  replay,
  conditioning,
  signature,
  jobState,
  onRun,
  onCancel,
}: {
  state: AnalyzerState;
  replay: Replay;
  conditioning: ConditioningResult;
  signature: string;
  jobState: WorkerJobState;
  onRun: (config: SerializedSidePotConfig) => void;
  onCancel: () => void;
}) {
  const board = [
    ...state.board.flop,
    ...(state.board.turn !== null ? [state.board.turn] : []),
    ...(state.board.river !== null ? [state.board.river] : []),
  ];
  const liveSeats = replay.seats.filter((seat) => !seat.folded);
  const running = jobState.status === 'running';
  const result = isSidePotResult(jobState.result) ? jobState.result : null;
  const boardValid =
    board.length === 0 || board.length === 3 || board.length === 4 || board.length === 5;
  const canRun = liveSeats.length >= 2 && boardValid && replay.errors.length === 0;
  const anyAllIn = liveSeats.some((seat) => seat.allIn);
  const multiPot = anyAllIn && replay.pot.layers.length > 1;

  const run = (): void => {
    onRun(
      buildHoldemEquityConfig(state, replay, conditioning, {
        trials: trialsForHoldemEquity(state.ui.precision),
        seed: state.ui.seed ?? randomSeed(),
      }),
    );
  };

  const stale = selectJobStale(jobState, signature);

  return (
    <div className="equity-panel">
      <div className="inspector-subhead">
        <div>
          <h3>Equity and side pots</h3>
          <p className="muted small">
            Samples every live player from their current posterior range. Side pots are used when a
            player is all-in; otherwise this is range equity for the current pot.
          </p>
        </div>
        <div className="head-actions">
          {running ? (
            <button
              type="button"
              className="button ghost small"
              data-control-id="analyzer.equity.cancel"
              onClick={onCancel}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="button primary small"
              data-control-id="analyzer.equity.run"
              onClick={run}
              disabled={!canRun}
            >
              Run equity
            </button>
          )}
        </div>
      </div>
      {!boardValid && (
        <p className="muted small" data-output-id="analyzer.equity.board-warning">
          Board must be empty or have 3, 4, or 5 cards.
        </p>
      )}
      {liveSeats.length < 2 && (
        <p className="muted small" data-output-id="analyzer.equity.live-warning">
          At least two live players are needed.
        </p>
      )}

      {running && (
        <div className="progress" data-output-id="analyzer.equity.progress">
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${
                  jobState.progress
                    ? (jobState.progress.done / Math.max(1, jobState.progress.total)) * 100
                    : 0
                }%`,
              }}
            />
          </div>
          <span className="muted small">
            {jobState.progress
              ? `${jobState.progress.done.toLocaleString()} / ${jobState.progress.total.toLocaleString()} trials · ${elapsed(jobState.progress.elapsedMs)}`
              : 'Starting…'}
          </span>
        </div>
      )}

      {jobState.status === 'error' && (
        <div className="notice error" role="alert" data-output-id="analyzer.equity.error">
          <strong>{jobState.error?.code}</strong>
          <span>{jobState.error?.message}</span>
        </div>
      )}

      {result && (
        <>
          {(() => {
            if (result.players.length === 0) return null;
            const leader = result.players.reduce(
              (best, player) => (player.equity > best.equity ? player : best),
              result.players[0]!,
            );
            return (
              <p className="decision-headline" data-output-id="analyzer.equity.headline">
                Leader: <strong>{leader.label}</strong> · {pct(leader.equity, 2)} equity ·{' '}
                {leader.chipsEv.toFixed(1)} chips · ±{(leader.ci95 * 100).toFixed(2)}pp
              </p>
            );
          })()}
          <table className="data-table" data-output-id="analyzer.equity.table">
            <thead>
              <tr>
                <th>Player</th>
                <th>Equity</th>
                <th>Chips</th>
                {!multiPot && <th>Win</th>}
                {!multiPot && <th>Tie</th>}
                <th>±95% CI (pp)</th>
              </tr>
            </thead>
            <tbody>
              {result.players.map((player) => (
                <tr key={player.id}>
                  <td>
                    <span
                      className="seat-dot"
                      style={{ background: seatColor(player.id) }}
                      aria-hidden="true"
                    />{' '}
                    {player.label}
                  </td>
                  <td>{pct(player.equity, 2)}</td>
                  <td>{player.chipsEv.toFixed(1)}</td>
                  {!multiPot && <td>{pct(player.win, 1)}</td>}
                  {!multiPot && <td>{pct(player.tie, 1)}</td>}
                  <td>{(player.ci95 * 100).toFixed(2)}pp</td>
                </tr>
              ))}
            </tbody>
          </table>
          {multiPot && (
            <p className="muted small" data-output-id="analyzer.equity.multi-pot">
              Multi-pot hand: equity is the share of the whole pot; use the chips and the Pots tab
              to see how each layer settles.
            </p>
          )}
          <div className="meta-row" data-output-id="analyzer.equity.meta">
            <span className="badge">{result.trials.toLocaleString()} trials</span>
            <span className="badge">{elapsed(result.elapsedMs)}</span>
            <span className="badge">seed {result.seed}</span>
            <span className="badge">
              {anyAllIn ? 'settled pot' : 'pot'} {result.totalPot}
            </span>
            {stale && <span className="badge warn">Inputs changed — rerun</span>}
          </div>
          {result.warnings.map((warning) => (
            <p className="muted small" key={warning} data-output-id="analyzer.equity.warnings">
              {warning}
            </p>
          ))}
        </>
      )}

      {!result && !running && (
        <p className="muted small" data-output-id="analyzer.equity.empty">
          Run an equity calculation after recording actions to see each player&apos;s posterior
          range equity and side-pot share.
        </p>
      )}
    </div>
  );
}
