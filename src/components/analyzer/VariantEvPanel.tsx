import type { VariantEvReport } from '../../engine/ev/variantCandidateEv';
import { firstActionOnStreet, getLegalActions, nextActorContext } from '../../engine/hand/replay';
import type { Replay } from '../../engine/hand/types';
import { randomSeed } from '../../engine/rng';
import { variantSpec } from '../../engine/variant/registry';
import type { SparseBelief } from '../../engine/variant/types';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import { pct } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import { selectJobStale } from '../../state/jobReducer';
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

/**
 * Omaha/draw candidate-EV panel driven by the worker job cell.
 *
 * Design: Run captures the analyzer signature and dispatches `JOB_START`; outputs project
 * `jobState` and readiness from the replay/beliefs. Stale is a selector (`P-GUARD`).
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, P-REIFY, P-GUARD, P-CANCEL
 * @control variant.ev.run, variant.ev.cancel, variant.ev.hero-badge, variant.ev.notes,
 * variant.ev.stale, variant.ev.progress, variant.ev.error, variant.ev.table,
 * variant.ev.result-notes
 */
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
  const running = jobState.status === 'running';
  const result = isVariantEvReport(jobState.result) ? jobState.result : null;
  const spec = variantSpec(state.variant);
  const hand = toHandState(state);
  const next = nextActorContext(spec, replay, state.buttonSeatId);
  const heroId = next.seatId;
  const live = replay.seats.filter((seat) => !seat.folded);
  const beliefsReady = live.every((seat) => (beliefs[seat.id]?.comboIds.length ?? 0) > 0);
  const drawReady = state.variant !== 'five-card-draw' || next.street === 'postdraw';
  const legal =
    heroId !== null && replay.errors.length === 0 && drawReady
      ? next.street === replay.street
        ? getLegalActions(hand, replay, heroId)
        : firstActionOnStreet(hand, replay, heroId, next.street)
      : [];
  const canRun =
    heroId !== null && legal.length > 0 && beliefsReady && replay.errors.length === 0 && drawReady;
  const candidates =
    canRun && heroId !== null ? buildVariantCandidates(state, replay, heroId, legal) : [];

  const run = (): void => {
    if (heroId === null || candidates.length === 0) return;
    onRun(
      buildVariantEvConfig(state, replay, beliefs, heroId, candidates, {
        trials: trialsForVariantEv(state.variant, state.ui.precision),
        seed: state.ui.seed ?? randomSeed(),
      }),
    );
  };

  const stale = selectJobStale(jobState, signature);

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
            <span className="badge" data-output-id="variant.ev.hero-badge">
              EV for {state.seats[heroId]?.label ?? `seat ${heroId}`}
            </span>
          )}
          {running ? (
            <button
              type="button"
              className="button ghost small"
              data-control-id="variant.ev.cancel"
              onClick={onCancel}
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              className="button primary small"
              data-control-id="variant.ev.run"
              onClick={run}
              disabled={!canRun}
            >
              Run EV
            </button>
          )}
        </div>
      </div>

      {heroId === null && (
        <p className="notice small" data-output-id="variant.ev.notes">
          {replay.handOver
            ? 'The hand is over.'
            : 'Record actions until it is a live player’s turn.'}
        </p>
      )}
      {!drawReady && (
        <p className="notice small" data-output-id="variant.ev.notes">
          Post-draw EV only. Pre-draw EV needs the draw and a second betting round.
        </p>
      )}
      {!beliefsReady && (
        <p className="notice small" data-output-id="variant.ev.notes">
          Every live player needs a non-empty range.
        </p>
      )}
      {stale && (
        <p className="notice warn small" data-output-id="variant.ev.stale">
          Inputs changed — rerun EV.
        </p>
      )}

      {running && jobState.progress && (
        <div className="progress-line" data-output-id="variant.ev.progress">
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
        <p className="notice error small" data-output-id="variant.ev.error">
          {jobState.error.code}: {jobState.error.message}
        </p>
      )}

      {result && (
        <>
          <table className="data-table" data-output-id="variant.ev.table">
            <thead>
              <tr>
                <th>Candidate</th>
                <th>EV</th>
                <th>±95%</th>
                <th>Sampled all-fold</th>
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
          <ul className="note-list" data-output-id="variant.ev.result-notes">
            {result.notes.map((note) => (
              <li className="muted small" key={note}>
                {note}
              </li>
            ))}
          </ul>
        </>
      )}

      {state.variant === 'five-card-draw' && (
        <p className="muted small" data-output-id="variant.ev.bucket-note">
          Draw response buckets: any pair is Medium here; Composition treats queens or better as
          Value. The two scales are documented in the worked-draw chapter.
        </p>
      )}
    </div>
  );
}
