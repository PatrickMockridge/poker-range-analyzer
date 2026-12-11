import { useEffect, useRef, useState } from 'react';
import {
  RANKS_DESC,
  RANK_CHARS,
  SUIT_CHARS,
  SUIT_SYMBOLS,
  makeCard,
  type Card,
} from '../engine/cards';

/**
 * Popover card picker with 52 rank/suit buttons.
 *
 * Design: the host supplies `controlId` for the trigger family (hero, board, draw) while every
 * card button shares the `card-picker.card` family, so multiplicity is one manifest row and a
 * looped test. Open state is a local draft cell (`U-LOCAL`).
 *
 * @spec U-CONTROL, U-DISPATCH, U-LOCAL
 * @control card-picker.trigger, card-picker.card
 */
export function CardPicker({
  used,
  onPick,
  label,
  disabled = false,
  controlId = 'card-picker.trigger',
}: {
  used: ReadonlySet<Card>;
  onPick: (card: Card) => void;
  label: string;
  disabled?: boolean;
  controlId?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  return (
    <div className="card-picker" ref={rootRef}>
      <button
        type="button"
        className="button small"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        data-control-id={controlId}
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </button>
      {open && (
        <div className="card-picker-panel" role="dialog" aria-label="Choose a card">
          {SUIT_CHARS.split('').map((suitChar, suit) => (
            <div className="card-picker-row" key={suitChar}>
              <span className={`suit-label suit-${suit}`} aria-label={`Suit ${suitChar}`}>
                {SUIT_SYMBOLS[suit]}
              </span>
              {RANKS_DESC.map((rank) => {
                const card = makeCard(rank, suit);
                const unavailable = used.has(card);
                return (
                  <button
                    type="button"
                    key={rank}
                    className={`picker-card suit-${suit}`}
                    disabled={unavailable}
                    aria-label={`${RANK_CHARS[rank]}${SUIT_SYMBOLS[suit]}`}
                    data-control-id="card-picker.card"
                    data-card={card}
                    onClick={() => {
                      onPick(card);
                      setOpen(false);
                    }}
                  >
                    {RANK_CHARS[rank]}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
