import type { ConditioningResult } from '../../engine/belief/conditioning';
import type { CandidateEvReport } from '../../engine/ev/candidateEv';
import type { Replay } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { elapsed, pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { selectJobStale } from '../../state/jobReducer';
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

/**
 * Hold'em candidate-EV panel driven by the worker job cell.
 *
 * Design: the decision gate is `buildDecision`; Run dispatches `JOB_START` with the analyzer
 * signature, and every number is a projection of `jobState`. Staleness is a selector, not local
 * state (`P-REIFY`, `P-GUARD`).
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, P-REIFY, P-GUARD, P-CANCEL
 * @control analyzer.ev.run, analyzer.ev.cancel, analyzer.ev.hint, analyzer.ev.decision,
 * analyzer.ev.progress, analyzer.ev.error, analyzer.ev.headline, analyzer.ev.table,
 * analyzer.ev.meta, analyzer.ev.warnings, analyzer.ev.breakdown, analyzer.ev.footer,
 * analyzer.ev.empty
 */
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
  const { decision, hint } = buildDecision(state, replay);
  const heroLabel =
    decision !== null ? (state.seats[decision.heroId]?.label ?? `Seat ${decision.heroId}`) : null;
  const heroSeat = decision !== null ? state.seats[decision.heroId] : state.seats[0];
  const running = jobState.status === 'running';
  const result = isEvReport(jobState.result) ? jobState.result : null;
  const liveSeats = replay.seats.filter((seat) => !seat.folded);
  const liveCount = liveSeats.length;

  const run = (): void => {
    if (!decision) return;
    onRun(
      buildHoldemEvConfig(state, replay, conditioning, decision, {
        trials: trialsForHoldemEv(state.ui.precision, liveCount),
        seed: state.ui.seed ?? randomSeed(),
      }),
    );
  };

  const stale = selectJobStale(jobState, signature);
  const bestEv =
    result && result.candidates.length > 0
      ? Math.max(...result.candidates.map((candidate) => candidate.ev))
      : null;

  return (
    <div className="ev-panel">
      <div className="inspector-subhead">
        <div>
          <h3>{decision ? `EV for ${heroLabel}` : 'Candidate EV'}</h3>
          <p className="muted small">
            One-street showdown model: opponents may only fold or call. Future betting and re-raises
            are excluded.
          </p>
        </div>
        <div className="head-actions">
          {running ? (
            <button
              type="button"
              className="button ghost small"
              data-control-id="analyzer.ev.cancel"
              onClick={onCancel}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="button primary small"
              data-control-id="analyzer.ev.run"
              onClick={run}
              disabled={!decision}
            >
              Run EV
            </button>
          )}
        </div>
      </div>

      {!decision && (
        <p className="muted small" data-output-id="analyzer.ev.hint">
          {hint}
        </p>
      )}

      {decision && (
        <p className="muted small" data-output-id="analyzer.ev.decision">
          Decision: {decision.street} · pot{' '}
          {replay.contributions.reduce((sum, chips) => sum + chips, 0)} · {decision.legal.length}{' '}
          legal options
        </p>
      )}

      {running && (
        <div className="progress" data-output-id="analyzer.ev.progress">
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
        <div className="notice error" role="alert" data-output-id="analyzer.ev.error">
          <strong>{jobState.error?.code}</strong>
          <span>{jobState.error?.message}</span>
        </div>
      )}

      {result && (
        <>
          {(() => {
            const ranked = [...result.candidates].sort((a, b) => b.ev - a.ev);
            const best = ranked[0];
            const second = ranked[1];
            if (!best) return null;
            const label =
              best.candidate.label ??
              `${best.candidate.kind} ${best.candidate.amount ?? ''}`.trim();
            const margin = second ? best.ev - second.ev : null;
            const close = margin !== null && margin <= Math.hypot(best.ci95, second!.ci95);
            const aggressive = result.candidates.filter(
              (candidate) =>
                candidate.candidate.kind === 'bet' || candidate.candidate.kind === 'raise',
            );
            const bestIsAggressive =
              best.candidate.kind === 'bet' || best.candidate.kind === 'raise';
            const fixedResponse =
              bestIsAggressive &&
              aggressive.length > 1 &&
              new Set(aggressive.map((candidate) => candidate.foldEquity)).size === 1;
            return (
              <p className="decision-headline" data-output-id="analyzer.ev.headline">
                {fixedResponse ? <>Highest EV under a fixed response: </> : <>Best: </>}
                <strong>{label}</strong> · EV {best.ev.toFixed(1)}
                {margin !== null && (
                  <>
                    {' '}
                    ·{' '}
                    <span className={close ? 'close' : ''}>
                      {margin.toFixed(1)} chips ahead
                      {close ? ' — within model noise' : ''}
                    </span>
                  </>
                )}
                {best.requiredEquity !== undefined && (
                  <> · required {pct(best.requiredEquity, 1)}</>
                )}
                {fixedResponse && <> · size ranking assumes equal fold probability</>}
              </p>
            );
          })()}
          <table className="data-table" data-output-id="analyzer.ev.table">
            <thead>
              <tr>
                <th>Action</th>
                <th>EV</th>
                <th>Expected all-fold</th>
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
          <div className="meta-row" data-output-id="analyzer.ev.meta">
            <span className="badge">{result.trials.toLocaleString()} trials</span>
            <span className="badge">{elapsed(result.elapsedMs)}</span>
            <span className="badge">seed {result.seed}</span>
            {heroSeat?.fixedHand ? (
              <span className="badge">{heroLabel} · exact hand</span>
            ) : (
              <span className="badge">{heroLabel} · averaged over range</span>
            )}
            {stale && <span className="badge warn">Inputs changed — rerun</span>}
          </div>
          {result.warnings.map((warning) => (
            <p className="muted small" key={warning} data-output-id="analyzer.ev.warnings">
              {warning}
            </p>
          ))}
          {result.candidates
            .filter((candidate) => candidate.breakdown.length > 0)
            .slice(0, 1)
            .map((candidate) => (
              <div
                className="ev-breakdown"
                key={candidate.candidate.kind}
                data-output-id="analyzer.ev.breakdown"
              >
                <h4>{candidate.candidate.label ?? candidate.candidate.kind}</h4>
                {candidate.breakdown.map((entry) => (
                  <p className="muted small" key={entry.outcome}>
                    {entry.outcome}: {pct(entry.probability, 1)} · avg{' '}
                    {entry.averagePayoff.toFixed(1)} chips
                  </p>
                ))}
              </div>
            ))}
          <p className="muted small" data-output-id="analyzer.ev.footer">
            Seat colors are only identities; EV numbers are in chips from the decision point.
          </p>
        </>
      )}

      {!result && !running && (
        <p className="muted small" data-output-id="analyzer.ev.empty">
          Run EV when a player is to act. Fold equity comes from the selected opponents&apos;
          profiles and their sampled hands.
        </p>
      )}
    </div>
  );
}
