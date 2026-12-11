import type { Replay } from '../../engine/hand/types';
import { seatColor } from '../../lib/colors';
import type { AnalyzerState } from '../../state/analyzerReducer';

/**
 * Pot and side-pot breakdown from the replay.
 *
 * Design: contributions, layers, returns, and dead chips are projections of the replay's pot
 * model; the panel has no controls and performs no settlement.
 *
 * @spec U-OUTPUT, L-PROJ
 * @control pots.gross, pots.contributions, pots.layers, pots.returns, pots.dead
 */
export function PotBreakdownPanel({ state, replay }: { state: AnalyzerState; replay: Replay }) {
  return (
    <div className="pot-panel">
      <div className="inspector-subhead">
        <div>
          <h3>Pot and side pots</h3>
          <p className="muted small">
            Contributions settle into layers. Folded chips stay in the pot as dead money; an
            unmatched top level is returned.
          </p>
        </div>
        <span className="badge" data-output-id="pots.gross">
          gross {replay.grossPot}
        </span>
      </div>

      <table className="data-table" data-output-id="pots.contributions">
        <thead>
          <tr>
            <th>Player</th>
            <th>Committed</th>
            <th>Stack</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {state.seats.map((seat, index) => {
            const replaySeat = replay.seats[index];
            return (
              <tr key={seat.id}>
                <td>
                  <span
                    className="seat-dot"
                    style={{ background: seatColor(index) }}
                    aria-hidden="true"
                  />{' '}
                  {seat.label}
                </td>
                <td>{replay.contributions[index]}</td>
                <td>{replaySeat?.stack ?? 0}</td>
                <td>{replaySeat?.folded ? 'folded' : replaySeat?.allIn ? 'all-in' : 'live'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h4>Settled layers</h4>
      {replay.pot.layers.length === 0 ? (
        <p className="muted small">No pot yet.</p>
      ) : (
        <table className="data-table" data-output-id="pots.layers">
          <thead>
            <tr>
              <th>Layer</th>
              <th>Chips</th>
              <th>Eligible</th>
            </tr>
          </thead>
          <tbody>
            {replay.pot.layers.map((layer, index) => (
              <tr key={index}>
                <td>{index === 0 ? 'Main pot' : `Side pot ${index}`}</td>
                <td>{layer.amount}</td>
                <td>
                  {layer.eligibleSeatIds
                    .map((seatId) => state.seats[seatId]?.label ?? seatId)
                    .join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {replay.pot.returns.some((amount) => amount > 0) && (
        <>
          <h4>Uncalled returns</h4>
          <ul className="note-list" data-output-id="pots.returns">
            {replay.pot.returns.map((amount, seatId) =>
              amount > 0 ? (
                <li key={seatId} className="muted small">
                  {state.seats[seatId]?.label ?? seatId}: {amount}
                </li>
              ) : null,
            )}
          </ul>
        </>
      )}

      {replay.pot.dead > 0 && (
        <p className="notice error small" data-output-id="pots.dead">
          {replay.pot.dead} chips are dead: no live player is eligible for that layer. The action
          line is inconsistent.
        </p>
      )}
    </div>
  );
}
