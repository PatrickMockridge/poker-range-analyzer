import { useState } from 'react';
import type { VariantEquityResult } from '../../engine/equity/variantEquity';
import type { Replay } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import { variantSpec } from '../../engine/variant/registry';
import type { SparseBelief } from '../../engine/variant/types';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import {
  boardCards,
  buildVariantEquityConfig,
  trialsForVariantEquity,
} from '../../state/jobConfigs';
import type { SerializedVariantEquityConfig } from '../../workers/protocol';

function isVariantEquityResult(result: unknown): result is VariantEquityResult {
  return (
    typeof result === 'object' &&
    result !== null &&
    'variant' in result &&
    'hiLo' in result &&
    'players' in result
  );
}

export function VariantEquityPanel({
  state,
  replay,
  beliefs,
  signature,
  jobState,
  onRun,
  onCancel,
}: {
  state: AnalyzerState;
  replay: Replay;
  beliefs: SparseBelief[];
  signature: string;
  jobState: WorkerJobState;
  onRun: (config: SerializedVariantEquityConfig) => void;
  onCancel: () => void;
}) {
  const [lastSignature, setLastSignature] = useState<string | null>(null);
  const running = jobState.status === 'running';
  const result = isVariantEquityResult(jobState.result) ? jobState.result : null;
  const spec = variantSpec(state.variant);
  const board = boardCards(state);
  const live = replay.seats.filter((seat) => !seat.folded);
  const beliefsReady = live.every((seat) => (beliefs[seat.id]?.comboIds.length ?? 0) > 0);
  const boardValid =
    state.variant === 'five-card-draw' ? true : [0, 3, 4, 5].includes(board.length);
  const drawReady =
    state.variant !== 'five-card-draw' ||
    replay.street === 'postdraw' ||
    (replay.street === 'draw' && replay.roundClosed);
  const canRun =
    live.length >= 2 && beliefsReady && boardValid && drawReady && replay.errors.length === 0;

  const run = (): void => {
    setLastSignature(signature);
    onRun(
      buildVariantEquityConfig(state, replay, beliefs, {
        trials: trialsForVariantEquity(state.variant, state.ui.precision),
        seed: randomSeed(),
      }),
    );
  };

  const stale = result !== null && lastSignature !== null && lastSignature !== signature;

  return (
    <div className="equity-panel">
      <div className="inspector-subhead">
        <div>
          <h3>{spec.hiLo ? 'Hi-lo equity' : 'Equity'}</h3>
          <p className="muted small">
            Samples every live player from their current posterior range and splits each side pot.
            {spec.hiLo
              ? ' High and low halves are settled separately, including quartering.'
              : ' The best five-card hand takes the pot.'}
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

      {!drawReady && (
        <p className="notice small">
          Run equity after the draw round. Pre-draw equity requires simulating the draw and the
          second betting round.
        </p>
      )}
      {!beliefsReady && <p className="notice small">Every live player needs a non-empty range.</p>}
      {stale && <p className="notice warn small">Inputs changed — rerun equity.</p>}

      {running && jobState.progress && (
        <div className="progress-line">
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${jobState.progress.total > 0 ? (jobState.progress.done / jobState.progress.total) * 100 : 0}%`,
              }}
            />
          </div>
          <span className="muted small">
            {jobState.progress.done} / {jobState.progress.total} trials
          </span>
        </div>
      )}

      {jobState.status === 'error' && jobState.error && (
        <p className="notice error small">
          {jobState.error.code}: {jobState.error.message}
        </p>
      )}

      {result && (
        <>
          <table className="data-table">
            <thead>
              <tr>
                <th>Player</th>
                <th>Equity</th>
                {result.hiLo && <th>High</th>}
                {result.hiLo && <th>Low</th>}
                {result.hiLo && <th>Scoop</th>}
                {result.hiLo && <th>Quartered</th>}
                <th>Chips</th>
                <th>±95%</th>
              </tr>
            </thead>
            <tbody>
              {result.players.map((player) => (
                <tr key={player.id}>
                  <td>{player.label}</td>
                  <td>{pct(player.equity)}</td>
                  {result.hiLo && <td>{pct(player.highEquity)}</td>}
                  {result.hiLo && <td>{pct(player.lowEquity)}</td>}
                  {result.hiLo && <td>{pct(player.scoop)}</td>}
                  {result.hiLo && <td>{pct(player.quartered)}</td>}
                  <td>{player.chipsEv.toFixed(1)}</td>
                  <td className="muted small">{(player.ci95 * 100).toFixed(1)}pp</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="note-list">
            {result.notes.map((note) => (
              <li className="muted small" key={note}>
                {note}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
