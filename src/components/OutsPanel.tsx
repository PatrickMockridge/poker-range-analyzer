import type { OutsVsFieldReport } from '../engine/draws';
import { cardLabel, pct } from '../lib/format';
import type { WorkerJobState } from '../hooks/useEquityWorker';

function isOutsReport(result: unknown): result is OutsVsFieldReport {
  return typeof result === 'object' && result !== null && 'baseline' in result && 'outs' in result;
}

export function OutsPanel({
  state,
  canRun,
  stale = false,
  hint,
  onRun,
  onCancel,
}: {
  state: WorkerJobState;
  canRun: boolean;
  stale?: boolean;
  hint: string | null;
  onRun: () => void;
  onCancel: () => void;
}) {
  const report = isOutsReport(state.result) ? state.result : null;
  const running = state.status === 'running';

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Outs vs field</h2>
        <div className="head-actions">
          {stale && <span className="badge warn">Inputs changed — rerun</span>}
          {running ? (
            <button type="button" className="button ghost small" onClick={onCancel}>
              Cancel
            </button>
          ) : (
            <button type="button" className="button small" onClick={onRun} disabled={!canRun}>
              Estimate outs
            </button>
          )}
        </div>
      </div>
      {hint && <p className="muted small">{hint}</p>}
      {running && <p className="muted small">Sampling next cards against every villain range…</p>}
      {state.status === 'error' && (
        <div className="notice error" role="alert">
          {state.error?.message}
        </div>
      )}
      {report && (
        <>
          <p className="muted small">
            Baseline hero equity {pct(report.baseline)} · {report.trialsPerCandidate} trials per
            candidate · sampled
          </p>
          {report.outs.length === 0 ? (
            <p className="muted small">No next card improves hero equity by the threshold.</p>
          ) : (
            <table className="outs-table">
              <thead>
                <tr>
                  <th>Card</th>
                  <th>Delta</th>
                  <th>Resulting hand</th>
                  <th>Why</th>
                </tr>
              </thead>
              <tbody>
                {report.outs.map((out) => (
                  <tr key={out.card}>
                    <td>
                      <strong>{cardLabel(out.card)}</strong>
                    </td>
                    <td className="delta">+{(out.delta * 100).toFixed(1)}pp</td>
                    <td>{out.label}</td>
                    <td className="muted">{out.tags.join(', ') || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {report.notes.map((note) => (
            <p className="muted small" key={note}>
              {note}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
