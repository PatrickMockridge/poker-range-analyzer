import { reviewTitle } from '../../sim/review';
import type { SimHandSummary } from '../../sim/types';

/**
 * Completed-hand history with incognito, clear, close, and review actions.
 *
 * Design: a pure projection of the capped history list (`S-HISTORY`). Review converts a stored
 * summary back into an analyzer scenario; incognito controls future saves only.
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, S-HISTORY, L-REVEAL
 * @control sim.history.incognito, sim.history.clear, sim.history.close,
 * sim.history.review, sim.history.empty, sim.history.rows
 */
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
            data-control-id="sim.history.incognito"
            onClick={onToggleIncognito}
          >
            {incognito ? 'Incognito: on' : 'Incognito'}
          </button>
          <button
            type="button"
            className="button ghost small"
            data-control-id="sim.history.clear"
            onClick={onClear}
          >
            Clear
          </button>
          <button
            type="button"
            className="button small"
            data-control-id="sim.history.close"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
      {history.length === 0 ? (
        <p className="muted small" data-output-id="sim.history.empty">
          No completed hands yet.
        </p>
      ) : (
        <div className="sim-history-list" data-output-id="sim.history.rows">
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
                  data-control-id="sim.history.review"
                  data-reveal="false"
                  onClick={() => onReview(hand, false)}
                >
                  Review hidden
                </button>
                <button
                  type="button"
                  className="button ghost small"
                  data-control-id="sim.history.review"
                  data-reveal="true"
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
