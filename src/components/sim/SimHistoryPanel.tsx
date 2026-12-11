import { reviewTitle } from '../../sim/review';
import type { SimHandSummary } from '../../sim/types';

export function SimHistoryPanel({
  history,
  incognito,
  open,
  onClose,
  onToggleIncognito,
  onClear,
  onReview,
}: {
  history: readonly SimHandSummary[];
  incognito: boolean;
  open: boolean;
  onClose: () => void;
  onToggleIncognito: () => void;
  onClear: () => void;
  onReview: (hand: SimHandSummary, reveal: boolean) => void;
}) {
  if (!open) return null;
  return (
    <section className="panel sim-history">
      <div className="panel-head">
        <div>
          <h2>Hand history</h2>
          <p className="muted small">
            Stored in this browser only. Incognito skips saving new hands.
          </p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className={`button ghost small${incognito ? ' primary' : ''}`}
            aria-pressed={incognito}
            onClick={onToggleIncognito}
          >
            {incognito ? 'Incognito: on' : 'Incognito'}
          </button>
          <button type="button" className="button ghost small" onClick={onClear}>
            Clear
          </button>
          <button type="button" className="button small" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
      {history.length === 0 ? (
        <p className="muted small">No completed hands yet.</p>
      ) : (
        <div className="sim-history-list">
          {history.map((hand) => (
            <div className="sim-history-row" key={hand.id}>
              <div>
                <strong>{reviewTitle(hand)}</strong>
                <div className="muted small">
                  {new Date(hand.savedAt).toLocaleString()} · pot {hand.result.pot} ·{' '}
                  {hand.result.reason === 'fold' ? 'won by fold' : 'showdown'}
                </div>
              </div>
              <div className="head-actions">
                <button
                  type="button"
                  className="button ghost small"
                  onClick={() => onReview(hand, false)}
                >
                  Review hidden
                </button>
                <button
                  type="button"
                  className="button ghost small"
                  onClick={() => onReview(hand, true)}
                >
                  Review revealed
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
