import { reviewTitle } from '../../sim/review';
import type { SimHandSummary } from '../../sim/types';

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
      <div>
        <strong>{reviewTitle(hand)}</strong>
        <span className="muted small">
          {' '}
          · opponent cards {revealed ? 'revealed for display only' : 'hidden'} · the range posterior
          still comes from the action line
        </span>
      </div>
      <div className="head-actions">
        <button type="button" className="button ghost small" onClick={() => onToggle(!revealed)}>
          {revealed ? 'Hide opponents' : 'Reveal opponents'}
        </button>
        <button type="button" className="button small" onClick={onExit}>
          Back to simulator
        </button>
      </div>
    </div>
  );
}
