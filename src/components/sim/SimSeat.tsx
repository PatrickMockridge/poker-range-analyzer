import type { CSSProperties } from 'react';
import { profileById } from '../../engine/belief/policy';
import type { ReplaySeat } from '../../engine/hand/types';
import type { SimHand, SimHandSeat } from '../../sim/types';
import { DIFFICULTY_LABELS } from '../../sim/types';
import { CardView } from '../CardView';

export function SimSeat({
  hand,
  seat,
  replaySeat,
  active,
  dealer,
  blind,
  showCards,
  style,
}: {
  hand: SimHand;
  seat: SimHandSeat;
  replaySeat: ReplaySeat | undefined;
  active: boolean;
  dealer: boolean;
  blind: 'SB' | 'BB' | null;
  showCards: boolean;
  style?: CSSProperties;
}) {
  const isHero = hand.table.heroSeatId === seat.id;
  const cards = hand.currentHoleCards[seat.id] ?? [];
  const holeSize = hand.deal.holeCards[seat.id]?.length ?? cards.length;
  const faceUp = isHero || showCards;
  return (
    <div
      className={`sim-seat${active ? ' active' : ''}${replaySeat?.folded ? ' folded' : ''}${
        isHero ? ' hero' : ''
      }`}
      style={style}
      data-seat-id={seat.id}
    >
      <div className="sim-seat-head">
        <strong>{seat.label}</strong>
        <span className="badge tiny">{replaySeat?.position ?? seat.position}</span>
        {dealer && <span className="badge tiny dealer">D</span>}
        {blind && <span className="badge tiny muted">{blind}</span>}
        {replaySeat?.folded && <span className="badge tiny muted">folded</span>}
        {replaySeat?.allIn && <span className="badge tiny warn">all-in</span>}
      </div>
      <div className="sim-seat-meta">
        <span>{replaySeat?.stack ?? seat.stack} chips</span>
        <span>{DIFFICULTY_LABELS[seat.difficulty]}</span>
        <span>{profileById(seat.style).label}</span>
      </div>
      <div className="sim-seat-cards" aria-label={faceUp ? 'Hole cards' : 'Hidden cards'}>
        {faceUp
          ? cards.map((card) => <CardView key={card} card={card} />)
          : Array.from({ length: holeSize }, (_, index) => (
              <span className="sim-card-back" key={index} aria-hidden="true">
                ▦
              </span>
            ))}
      </div>
      {(replaySeat?.committedStreet ?? 0) > 0 && (
        <span className="sim-seat-bet">{replaySeat?.committedStreet} in front</span>
      )}
    </div>
  );
}
