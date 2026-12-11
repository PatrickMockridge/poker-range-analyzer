import type { DrawReport, DrawTag } from '../engine/draws';
import { cardLabel } from '../lib/format';

const STRAIGHT_LABELS: Record<DrawReport['straightDraw'], string> = {
  none: 'No straight draw',
  gutshot: 'Gutshot',
  oesd: 'Open-ended straight draw',
  'double-gutshot': 'Double gutshot',
  complete: 'Straight complete',
};

const TAG_LABELS: Record<DrawTag, string> = {
  flush: 'flush',
  straight: 'straight',
  overcard: 'overcard',
  improvement: 'made-hand improvement',
};

export function MadeHandPanel({ report }: { report: DrawReport }) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Hand strength</h2>
        {report.madeHand && <span className="badge">{report.madeHand.label}</span>}
      </div>

      <div className="stat-grid">
        <div className="stat">
          <span className="stat-label">Flush draw</span>
          <span className="stat-value">
            {report.flushDraw
              ? `${report.flushOuts} outs`
              : report.backdoorFlushDraw
                ? 'Backdoor'
                : '—'}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">{STRAIGHT_LABELS[report.straightDraw]}</span>
          <span className="stat-value">
            {report.straightOuts > 0
              ? `${report.straightOuts} outs`
              : report.backdoorStraightDraw
                ? 'Backdoor'
                : '—'}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Overcards</span>
          <span className="stat-value">
            {report.overcards.length > 0
              ? `${report.overcards.length} · ${report.overcardOuts} outs`
              : '—'}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Distinct outs</span>
          <span className="stat-value">{report.totalDistinctOuts}</span>
        </div>
      </div>

      {report.outCards.length > 0 && (
        <div className="out-chips">
          {report.outCards.map((out) => (
            <span className="out-chip" key={out.card} title={out.label}>
              <strong>{cardLabel(out.card)}</strong>
              <span className="out-tags">{out.tags.map((tag) => TAG_LABELS[tag]).join(', ')}</span>
            </span>
          ))}
        </div>
      )}

      <ul className="note-list">
        {report.notes.map((note) => (
          <li key={note} className="muted small">
            {note}
          </li>
        ))}
      </ul>
    </section>
  );
}
