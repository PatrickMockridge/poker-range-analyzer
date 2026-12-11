import type { SimHand } from '../../sim/types';
import { CardView } from '../CardView';

/**
 * Completed-hand result: winners, net, pot layers, showdown, and review actions.
 *
 * Design: a pure projection of `hand.result`. Review buttons request hidden or revealed
 * conversion; Next hand requires the result (`S-BUTTON`); New session opens setup.
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, S-CHIPS, S-BUTTON, L-REVEAL
 * @control sim.result.review-hidden, sim.result.review-revealed, sim.result.next,
 * sim.result.new-session, sim.result.heading, sim.result.net, sim.result.pots,
 * sim.result.showdown, sim.result.footer
 */
export function SimResultPanel({
  hand,
  onReview,
  onNext,
  onNewSession,
  showHands,
}: {
  hand: SimHand;
  onReview: (revealOpponents: boolean) => void;
  onNext: () => void;
  onNewSession: () => void;
  showHands: boolean;
}) {
  const result = hand.result;
  if (!result) return null;
  const winnerLabels = result.winners
    .map((seatId) => hand.seats[seatId]?.label ?? `Seat ${seatId}`)
    .join(', ');

  return (
    <section className="panel sim-result">
      <div className="panel-head">
        <div>
          <h2>{result.reason === 'fold' ? 'Hand won by fold' : 'Showdown'}</h2>
          <p className="muted small" data-output-id="sim.result.heading">
            {winnerLabels || 'No winner'} · pot {result.pot} chips
          </p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="button small"
            data-control-id="sim.result.review-hidden"
            onClick={() => onReview(false)}
          >
            Review hidden
          </button>
          <button
            type="button"
            className="button small"
            data-control-id="sim.result.review-revealed"
            onClick={() => onReview(true)}
          >
            Review revealed
          </button>
          <button
            type="button"
            className="button primary small"
            data-control-id="sim.result.next"
            onClick={onNext}
          >
            Next hand
          </button>
          <button
            type="button"
            className="button ghost small"
            data-control-id="sim.result.new-session"
            onClick={onNewSession}
          >
            New session
          </button>
        </div>
      </div>

      <div className="sim-result-grid">
        <div>
          <h3>Net</h3>
          <div className="sim-result-rows" data-output-id="sim.result.net">
            {hand.seats.map((seat, seatId) => (
              <div className="sim-result-row" key={seat.id}>
                <span>{seat.label}</span>
                <strong className={result.net[seatId] >= 0 ? 'good' : 'critical'}>
                  {result.net[seatId] >= 0 ? '+' : ''}
                  {result.net[seatId]}
                </strong>
                <span className="muted small">
                  {result.finalStacks[seatId] <= 0
                    ? `rebuy ${seat.startingStack}`
                    : `${result.finalStacks[seatId]} stack`}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h3>Pots</h3>
          <div className="sim-result-rows" data-output-id="sim.result.pots">
            {result.layers.map((layer, index) => (
              <div className="sim-result-row" key={index}>
                <span>{layer.amount} chips</span>
                <span className="muted small">
                  {layer.eligibleSeatIds
                    .map((seatId) => hand.seats[seatId]?.label ?? `Seat ${seatId}`)
                    .join(', ')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {result.showdown && result.showdown.length > 0 && (
        <div className="sim-showdown" data-output-id="sim.result.showdown">
          <h3>Showdown hands</h3>
          <div className="sim-showdown-grid">
            {result.showdown.map((entry) => (
              <div className="sim-showdown-card" key={entry.seatId}>
                <strong>{hand.seats[entry.seatId]?.label}</strong>
                <span className="sim-showdown-cards">
                  {entry.holeCards.map((card) => (
                    <CardView key={card} card={card} />
                  ))}
                </span>
                <span className="muted small">
                  {entry.highLabel}
                  {entry.lowLabel ? ` · ${entry.lowLabel}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <p className="muted small" data-output-id="sim.result.footer">
        {showHands
          ? 'Cards are shown at the table.'
          : 'Cards stay hidden at the table; use “Show cards” to reveal them.'}
      </p>
    </section>
  );
}
