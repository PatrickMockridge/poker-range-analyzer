import { useState } from 'react';
import type { ConditioningResult } from '../../engine/belief/conditioning';
import type { SidePotEquityResult } from '../../engine/equity/sidePotEquity';
import type { Replay } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { seatColor } from '../../lib/colors';
import { elapsed, pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import type { SerializedSidePotConfig } from '../../workers/protocol';

function isSidePotResult(result: unknown): result is SidePotEquityResult {
  return (
    typeof result === 'object' && result !== null && 'totalPot' in result && 'players' in result
  );
}

function trialsFor(precision: 'fast' | 'standard' | 'precise'): number {
  if (precision === 'fast') return 5000;
  if (precision === 'precise') return 100_000;
  return 20_000;
}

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
  const [lastSignature, setLastSignature] = useState<string | null>(null);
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
  const grossPot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
  const anyAllIn = liveSeats.some((seat) => seat.allIn);
  const liveIds = liveSeats.map((seat) => seat.id);
  const layers = anyAllIn
    ? replay.pot.layers.map((layer) => ({
        amount: layer.amount,
        eligiblePlayerIds: layer.eligibleSeatIds,
      }))
    : [{ amount: grossPot, eligiblePlayerIds: liveIds }];

  const run = (): void => {
    // Folded players are not in the side-pot player list, so their known
    // cards must be passed as dead. Live fixed hands are added by the engine.
    const dead: number[] = [];
    state.seats.forEach((seat, index) => {
      if (seat.fixedHand && replay.seats[index]?.folded) {
        dead.push(seat.fixedHand[0], seat.fixedHand[1]);
      }
    });
    const players = liveSeats.map((seat) => {
      const source = state.seats[seat.id];
      const timeline = conditioning.seats[seat.id];
      if (source.fixedHand) {
        return {
          id: seat.id,
          label: seat.label,
          fixedHand: [source.fixedHand[0], source.fixedHand[1]] as [number, number],
        };
      }
      return {
        id: seat.id,
        label: seat.label,
        belief: timeline?.current ?? new Float32Array(1326),
      };
    });
    setLastSignature(signature);
    onRun({
      players,
      board,
      deadCards: dead,
      potLayers: layers,
      trials: trialsFor(state.ui.precision),
      seed: randomSeed(),
    });
  };

  const stale = result !== null && lastSignature !== null && lastSignature !== signature;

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
            <button type="button" className="button ghost small" onClick={onCancel}>
              Cancel
            </button>
          ) : (
            <button type="button" className="button primary small" onClick={run} disabled={!canRun}>
              Run equity
            </button>
          )}
        </div>
      </div>
      {!boardValid && <p className="muted small">Board must be empty or have 3, 4, or 5 cards.</p>}
      {liveSeats.length < 2 && <p className="muted small">At least two live players are needed.</p>}

      {running && (
        <div className="progress">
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
        <div className="notice error" role="alert">
          <strong>{jobState.error?.code}</strong>
          <span>{jobState.error?.message}</span>
        </div>
      )}

      {result && (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>Player</th>
                <th>Equity</th>
                <th>Chips</th>
                <th>Win</th>
                <th>Tie</th>
                <th>±95%</th>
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
                  <td>{pct(player.win, 1)}</td>
                  <td>{pct(player.tie, 1)}</td>
                  <td>{(player.ci95 * 100).toFixed(2)}pp</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="meta-row">
            <span className="badge">{result.trials.toLocaleString()} trials</span>
            <span className="badge">{elapsed(result.elapsedMs)}</span>
            <span className="badge">seed {result.seed}</span>
            <span className="badge">
              {anyAllIn ? 'settled pot' : 'pot'} {result.totalPot}
            </span>
            {stale && <span className="badge warn">Inputs changed — rerun</span>}
          </div>
          {result.warnings.map((warning) => (
            <p className="muted small" key={warning}>
              {warning}
            </p>
          ))}
        </>
      )}

      {!result && !running && (
        <p className="muted small">
          Run an equity calculation after recording actions to see each player&apos;s posterior
          range equity and side-pot share.
        </p>
      )}
    </div>
  );
}
