import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  RANKS_DESC,
  RANK_CHARS,
  SUIT_CHARS,
  SUIT_SYMBOLS,
  makeCard,
  type Card,
} from '../engine/cards';

function enabledCards(root: HTMLElement | null): HTMLButtonElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLButtonElement>('.picker-card:not(:disabled)'));
}

/**
 * Popover card picker with 52 rank/suit buttons.
 *
 * Design: the host supplies `controlId` for the trigger family and `cardControlId` for its
 * card-button family, so each host declares exactly its own transition. Open state is one
 * local cell (`CardPicker.open`, `U-LOCAL`). The panel is a modal dialog: initial focus,
 * Escape, a Tab trap, focus return, and arrow-key movement over the cards.
 *
 * @spec U-CONTROL, U-DISPATCH, U-LOCAL
 * @control hero.pick-card, hero.choose-card, hero.replace-card, analyzer.board.add-flop,
 * analyzer.board.add-turn, analyzer.board.add-river, analyzer.board.choose-card,
 * variant.entry.replacement-pick, variant.entry.choose-card
 */
export function CardPicker({
  used,
  onPick,
  label,
  disabled = false,
  controlId = 'card-picker.trigger',
  cardControlId = 'card-picker.card',
}: {
  used: ReadonlySet<Card>;
  onPick: (card: Card) => void;
  label: string;
  disabled?: boolean;
  controlId?: string;
  cardControlId?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const titleId = useId();

  const close = (): void => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent): void => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    enabledCards(dialogRef.current)[0]?.focus();
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const onDialogKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    const cards = enabledCards(dialogRef.current);
    if (event.key === 'Tab') {
      if (cards.length === 0) return;
      const index = cards.indexOf(document.activeElement as HTMLButtonElement);
      if (event.shiftKey && (index <= 0 || index === -1)) {
        event.preventDefault();
        cards[cards.length - 1]!.focus();
      } else if (!event.shiftKey && index === cards.length - 1) {
        event.preventDefault();
        cards[0]!.focus();
      }
      return;
    }
    const moves: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: 13,
      ArrowUp: -13,
    };
    const move = moves[event.key];
    if (move === undefined || cards.length === 0) return;
    event.preventDefault();
    const index = cards.indexOf(document.activeElement as HTMLButtonElement);
    const start = index === -1 ? 0 : index;
    const next = (start + move + cards.length) % cards.length;
    cards[next]!.focus();
  };

  return (
    <div className="card-picker" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="button small"
        aria-haspopup="dialog"
        aria-expanded={open}
        disabled={disabled}
        data-control-id={controlId}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {label}
      </button>
      {open && (
        <div
          ref={dialogRef}
          className="card-picker-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onKeyDown={onDialogKeyDown}
        >
          <span id={titleId} className="visually-hidden">
            Choose a card for {label}
          </span>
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
                    data-control-id={cardControlId}
                    data-card={card}
                    onClick={() => {
                      onPick(card);
                      close();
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
