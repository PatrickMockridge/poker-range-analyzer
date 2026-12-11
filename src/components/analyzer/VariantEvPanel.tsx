import { useState } from 'react';
import type { VariantEvReport } from '../../engine/ev/variantCandidateEv';
import { getLegalActions } from '../../engine/hand/replay';
import type { Replay } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import { variantSpec } from '../../engine/variant/registry';
import type { SparseBelief } from '../../engine/variant/types';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import {
  buildVariantCandidates,
  buildVariantEvConfig,
  trialsForVariantEv,
} from '../../state/jobConfigs';
import type { SerializedVariantEvConfig } from '../../workers/protocol';

function isVariantEvReport(result: unknown): result is VariantEvReport {
  return (
    typeof result === 'object' &&
    result !== null &&
    'candidates' in result &&
    'heroId' in result &&
    'hiLo' in result
  );
}

export function VariantEvPanel({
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
  onRun: (config: SerializedVariantEvConfig) => void;
  onCancel: () => void;
}) {
  const [lastSignature, setLastSignature] = useState<string | null>(null);
  const running = jobState.status === 'running';
  const result = isVariantEvReport(jobState.result) ? jobState.result : null;
  const spec = variantSpec(state.variant);
  const heroId = replay.toAct;
  const live = replay.seats.filter((seat) => !seat.folded);
  const beliefsReady = live.every((seat) => (beliefs[seat.id]?.comboIds.length ?? 0) > 0);
  const drawReady = state.variant !== 'five-card-draw' || replay.street === 'postdraw';
  const legal =
    heroId !== null && replay.errors.length === 0 && drawReady
      ? getLegalActions(toHandState(state), replay, heroId)
      : [];
  const canRun =
    heroId !== null && legal.length > 0 && beliefsReady && replay.errors.length === 0 && drawReady;
  const candidates = canRun && heroId !== null ? buildVariantCandidates(state, replay, heroId) : [];

  const run = (): void => {
    if (heroId === null || candidates.length === 0) return;
    setLastSignature(signature);
    onRun(
      buildVariantEvConfig(state, replay, beliefs, heroId, candidates, {
        trials: trialsForVariantEv(state.variant, state.ui.precision),
        seed: randomSeed(),
      }),
    );
  };

  const stale = result !== null && lastSignature !== null && lastSignature !== signature;

  return (
    <div className="ev-panel">
      <div className="inspector-subhead">
        <div>
          <h3>Fold equity and EV</h3>
          <p className="muted small">
            One-street model: opponents fold or call; no future betting or re-raises.
            {spec.hiLo ? ' Showdown shares include high and low halves.' : ''}
          </p>
        </div>
        <div className="head-actions">
          {heroId !== null && (
            <span className="badge">EV for {state.seats[heroId]?.label ?? `seat ${heroId}`}</span>
          )}
          {running ? (
            <button type="button" className="button ghost small" onClick={onCancel}>
              Cancel
            </button>
          ) : (
            <button type="button" className="button primary small" onClick={run} disabled={!canRun}>
              Run EV
            </button>
          )}
        </div>
      </div>

      {heroId === null && (
        <p className="notice small">Record actions until it is a live player&apos;s turn.</p>
      )}
      {!drawReady && (
        <p className="notice small">
          Post-draw EV only. Pre-draw EV needs the draw and a second betting round.
        </p>
      )}
      {!beliefsReady && <p className="notice small">Every live player needs a non-empty range.</p>}
      {stale && <p className="notice warn small">Inputs changed — rerun EV.</p>}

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
                <th>Candidate</th>
                <th>EV</th>
                <th>±95%</th>
                <th>Fold eq.</th>
                <th>Called EV</th>
                <th>Req. eq.</th>
                {result.hiLo && <th>High/Low</th>}
              </tr>
            </thead>
            <tbody>
              {result.candidates.map((candidate) => (
                <tr key={candidate.id}>
                  <td>{candidate.label}</td>
                  <td>{candidate.ev.toFixed(2)}</td>
                  <td className="muted small">±{candidate.ci95.toFixed(2)}</td>
                  <td>{pct(candidate.foldEquity)}</td>
                  <td>{candidate.calledEv.toFixed(2)}</td>
                  <td>
                    {candidate.requiredEquity !== undefined ? pct(candidate.requiredEquity) : '—'}
                  </td>
                  {result.hiLo && (
                    <td className="muted small">
                      {candidate.heroHighShare.toFixed(1)} / {candidate.heroLowShare.toFixed(1)}
                    </td>
                  )}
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
