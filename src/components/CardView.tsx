import { RANK_CHARS, SUIT_SYMBOLS, rankOf, suitOf, type Card } from '../engine/cards';

/**
 * Renders one card face or an empty slot.
 *
 * Design: a pure display component. When removable, the host passes a stable
 * `removeControlId` so the same widget can back the hero, board, or draw controls without
 * inventing per-instance ids.
 *
 * @spec U-OUTPUT, U-CONTROL
 * @control card.view, card.empty
 */
export function CardView({
  card,
  onRemove,
  placeholder = '—',
  removeControlId,
  removeLabel = 'Remove card',
}: {
  card: Card | null;
  onRemove?: () => void;
  placeholder?: string;
  removeControlId?: string;
  removeLabel?: string;
}) {
  if (card === null) {
    return (
      <span className="card card-empty" aria-label="Empty card slot" data-output-id="card.empty">
        {placeholder}
      </span>
    );
  }
  return (
    <span className={`card suit-${suitOf(card)}`} data-output-id="card.view">
      <span className="card-rank">{RANK_CHARS[rankOf(card)]}</span>
      <span className="card-suit" aria-hidden="true">
        {SUIT_SYMBOLS[suitOf(card)]}
      </span>
      <span className="sr-only">
        {RANK_CHARS[rankOf(card)]}
        {SUIT_SYMBOLS[suitOf(card)]}
      </span>
      {onRemove && (
        <button
          type="button"
          className="card-remove"
          data-control-id={removeControlId}
          onClick={onRemove}
          aria-label={removeLabel}
        >
          ×
        </button>
      )}
    </span>
  );
}
