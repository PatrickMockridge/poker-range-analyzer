import { useState } from 'react';
import type { ConditioningResult } from '../../engine/belief/conditioning';
import type { CandidateEvReport } from '../../engine/ev/candidateEv';
import type { Replay } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { elapsed, pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { buildDecision, buildHoldemEvConfig, trialsForHoldemEv } from '../../state/jobConfigs';
import type { SerializedEvConfig } from '../../workers/protocol';

function isEvReport(result: unknown): result is CandidateEvReport {
  return (
    typeof result === 'object' &&
    result !== null &&
    'candidates' in result &&
    Array.isArray((result as CandidateEvReport).candidates)
  );
}

export function EvPanel({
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
  onRun: (config: SerializedEvConfig) => void;
  onCancel: () => void;
}) {
  const [lastSignature, setLastSignature] = useState<string | null>(null);
  const { decision, hint } = buildDecision(state, replay);
  const running = jobState.status === 'running';
  const result = isEvReport(jobState.result) ? jobState.result : null;
  const liveSeats = replay.seats.filter((seat) => !seat.folded);
  const liveCount = liveSeats.length;

  const run = (): void => {
    if (!decision) return;
    setLastSignature(signature);
    onRun(
      buildHoldemEvConfig(state, replay, conditioning, decision, {
        trials: trialsForHoldemEv(state.ui.precision, liveCount),
        seed: randomSeed(),
      }),
    );
  };

  const stale = result !== null && lastSignature !== null && lastSignature !== signature;
  const bestEv =
    result && result.candidates.length > 0
      ? Math.max(...result.candidates.map((candidate) => candidate.ev))
      : null;

  return (
    <div className="ev-panel">
      <div className="inspector-subhead">
        <div>
          <h3>Your EV and fold equity</h3>
          <p className="muted small">
            One-street showdown model: opponents may only fold or call. Future betting and re-raises
            are excluded.
          </p>
        </div>
        <div className="head-actions">
          {running ? (
            <button type="button" className="button ghost small" onClick={onCancel}>
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="button primary small"
              onClick={run}
              disabled={!decision}
            >
              Run EV
            </button>
          )}
        </div>
      </div>

      {!decision && <p className="muted small">{hint}</p>}

      {decision && (
        <p className="muted small">
          Decision: {decision.street} · pot{' '}
          {replay.contributions.reduce((sum, chips) => sum + chips, 0)} · {decision.legal.length}{' '}
          legal options
        </p>
      )}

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
                <th>Action</th>
                <th>EV</th>
                <th>Fold equity</th>
                <th>Called EV</th>
                <th>Required</th>
                <th>±95% chips</th>
              </tr>
            </thead>
            <tbody>
              {result.candidates.map((candidate, index) => (
                <tr
                  key={`${candidate.candidate.kind}-${candidate.candidate.amount ?? index}`}
                  className={candidate.ev === bestEv ? 'best-row' : ''}
                >
                  <td>
                    {candidate.candidate.label ??
                      `${candidate.candidate.kind} ${candidate.candidate.amount ?? ''}`}
                  </td>
                  <td>{candidate.ev.toFixed(1)}</td>
                  <td>{pct(candidate.foldEquity, 1)}</td>
                  <td>{candidate.calledEv.toFixed(1)}</td>
                  <td>
                    {candidate.requiredEquity !== undefined
                      ? pct(candidate.requiredEquity, 1)
                      : '—'}
                  </td>
                  <td>±{candidate.ci95.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="meta-row">
            <span className="badge">{result.trials.toLocaleString()} trials</span>
            <span className="badge">{elapsed(result.elapsedMs)}</span>
            <span className="badge">seed {result.seed}</span>
            {state.seats[0].fixedHand ? (
              <span className="badge">your exact hand</span>
            ) : (
              <span className="badge">averaged over your range</span>
            )}
            {stale && <span className="badge warn">Inputs changed — rerun</span>}
          </div>
          {result.warnings.map((warning) => (
            <p className="muted small" key={warning}>
              {warning}
            </p>
          ))}
          {result.candidates
            .filter((candidate) => candidate.breakdown.length > 0)
            .slice(0, 1)
            .map((candidate) => (
              <div className="ev-breakdown" key={candidate.candidate.kind}>
                <h4>{candidate.candidate.label ?? candidate.candidate.kind}</h4>
                {candidate.breakdown.map((entry) => (
                  <p className="muted small" key={entry.outcome}>
                    {entry.outcome}: {pct(entry.probability, 1)} · avg{' '}
                    {entry.averagePayoff.toFixed(1)} chips
                  </p>
                ))}
              </div>
            ))}
          <p className="muted small">
            Seat colors are only identities; EV numbers are in chips from the decision point.
          </p>
        </>
      )}

      {!result && !running && (
        <p className="muted small">
          Run EV when it is your turn. Fold equity comes from the selected opponents&apos; profiles
          and their sampled hands.
        </p>
      )}
    </div>
  );
}
