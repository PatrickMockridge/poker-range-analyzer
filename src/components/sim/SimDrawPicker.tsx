import { useEffect, useState } from 'react';
import type { Card } from '../../engine/cards';
import type { SimHand } from '../../sim/types';
import { CardView } from '../CardView';

export function SimDrawPicker({
  hand,
  seatId,
  onDraw,
}: {
  hand: SimHand;
  seatId: number;
  onDraw: (discards: Card[]) => void;
}) {
  const handCards = hand.currentHoleCards[seatId] ?? [];
  const [selected, setSelected] = useState<number[]>([]);
  useEffect(() => setSelected([]), [hand.actions.length]);

  const toggle = (card: Card): void => {
    setSelected((current) =>
      current.includes(card) ? current.filter((entry) => entry !== card) : [...current, card],
    );
  };

  return (
    <div className="sim-draw-picker">
      <p className="muted small">
        Choose cards to discard, then draw. The public table only learns the draw count.
      </p>
      <div className="sim-draw-cards">
        {handCards.map((card) => (
          <button
            type="button"
            key={card}
            className={`sim-card-toggle${selected.includes(card) ? ' selected' : ''}`}
            aria-pressed={selected.includes(card)}
            onClick={() => toggle(card)}
          >
            <CardView card={card} />
          </button>
        ))}
      </div>
      <div className="head-actions">
        <button type="button" className="button" onClick={() => onDraw([])}>
          Stand pat
        </button>
        <button
          type="button"
          className="button primary"
          aria-label={`Draw ${selected.length}`}
          onClick={() => onDraw(selected)}
        >
          Draw {selected.length}
        </button>
      </div>
    </div>
  );
}
