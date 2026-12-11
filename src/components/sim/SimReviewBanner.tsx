import { reviewTitle } from '../../sim/review';
import type { SimHandSummary } from '../../sim/types';

/**
 * Review banner shown while a simulated hand is loaded in the analyzer.
 *
 * Design: the banner is the only place that toggles display-only opponent reveal. Toggling
 * rebuilds the review scenario with `revealedHoleCards`; it never pins a belief (`L-REVEAL`).
 *
 * @spec U-CONTROL, U-DISPATCH, L-REVEAL
 * @control review.toggle-reveal, review.exit, review.status
 */
export function SimReviewBanner({
  hand,
  revealed,
  onToggle,
  onExit,
}: {
  hand: SimHandSummary;
  revealed: boolean;
  onToggle: (revealed: boolean) => void;
  onExit: () => void;
}) {
  return (
    <div className="sim-review-banner" data-review-reveal={revealed ? 'true' : 'false'}>
      <div data-output-id="review.status">
        <strong>{reviewTitle(hand)}</strong>
        <span className="muted small">
          {' '}
          · opponent cards {revealed ? 'revealed for display only' : 'hidden'} · the range posterior
          still comes from the action line
        </span>
      </div>
      <div className="head-actions">
        <button
          type="button"
          className="button ghost small"
          data-control-id="review.toggle-reveal"
          onClick={() => onToggle(!revealed)}
        >
          {revealed ? 'Hide opponents' : 'Reveal opponents'}
        </button>
        <button
          type="button"
          className="button small"
          data-control-id="review.exit"
          onClick={onExit}
        >
          Back to simulator
        </button>
      </div>
    </div>
  );
}
