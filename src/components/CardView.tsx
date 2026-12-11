import { RANK_CHARS, SUIT_SYMBOLS, rankOf, suitOf, type Card } from '../engine/cards';

export function CardView({
  card,
  onRemove,
  placeholder = '—',
}: {
  card: Card | null;
  onRemove?: () => void;
  placeholder?: string;
}) {
  if (card === null) {
    return (
      <span className="card card-empty" aria-label="Empty card slot">
        {placeholder}
      </span>
    );
  }
  return (
    <span className={`card suit-${suitOf(card)}`}>
      <span className="card-rank">{RANK_CHARS[rankOf(card)]}</span>
      <span className="card-suit" aria-hidden="true">
        {SUIT_SYMBOLS[suitOf(card)]}
      </span>
      <span className="sr-only">
        {RANK_CHARS[rankOf(card)]}
        {SUIT_SYMBOLS[suitOf(card)]}
      </span>
      {onRemove && (
        <button type="button" className="card-remove" onClick={onRemove} aria-label="Remove card">
          ×
        </button>
      )}
    </span>
  );
}
