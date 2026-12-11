import { bigBlindSeat, smallBlindSeat } from '../../engine/hand/positions';
import type { Replay } from '../../engine/hand/types';
import { variantSpec } from '../../engine/variant/registry';
import { fullBoard } from '../../sim/machine';
import type { SimHand } from '../../sim/types';
import { CardView } from '../CardView';
import { SimSeat } from './SimSeat';

export function SimTable({
  hand,
  replay,
  activeSeatId,
  showHands,
}: {
  hand: SimHand;
  replay: Replay;
  activeSeatId: number | null;
  showHands: boolean;
}) {
  const seatCount = hand.seats.length;
  const focusSeatId = hand.table.heroSeatId ?? 0;
  const sb = smallBlindSeat(seatCount, hand.buttonSeatId);
  const bb = bigBlindSeat(seatCount, hand.buttonSeatId);
  const spec = variantSpec(hand.table.variant);
  const board = spec.boardCards > 0 ? fullBoard(hand).slice(0, hand.revealedBoardCount) : [];
  const showCards = showHands || hand.result !== null;

  return (
    <div className="sim-table-wrap">
      <div className="sim-table-felt">
        <div className="sim-table-center">
          <span className="badge">{replay.street}</span>
          <div className="sim-board" aria-label="Community cards">
            {spec.boardCards > 0 ? (
              Array.from({ length: 5 }, (_, index) => (
                <CardView key={index} card={board[index] ?? null} />
              ))
            ) : (
              <span className="muted small">No board · 5-card draw</span>
            )}
          </div>
          <div className="sim-pot">
            <strong>{replay.grossPot}</strong> chips in the pot
          </div>
        </div>

        {hand.seats.map((seat) => {
          const displayIndex = (seat.id - focusSeatId + seatCount) % seatCount;
          const angle = 90 + (displayIndex * 360) / seatCount;
          const radians = (angle * Math.PI) / 180;
          const left = 50 + 42 * Math.cos(radians);
          const top = 50 + 38 * Math.sin(radians);
          return (
            <SimSeat
              key={seat.id}
              hand={hand}
              seat={seat}
              replaySeat={replay.seats[seat.id]}
              active={activeSeatId === seat.id}
              dealer={hand.buttonSeatId === seat.id}
              blind={seat.id === sb ? 'SB' : seat.id === bb ? 'BB' : null}
              showCards={showCards}
              style={{
                left: `${left}%`,
                top: `${top}%`,
                transform: 'translate(-50%, -50%)',
              }}
            />
          );
        })}
      </div>
      <p className="muted small sim-table-note">
        Hide/reveal cards is a study toggle. The range review always hides opponent cards unless you
        choose “Review revealed”.
      </p>
    </div>
  );
}
