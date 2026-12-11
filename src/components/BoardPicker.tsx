import type { Card } from '../engine/cards';
import { CardPicker } from './CardPicker';
import { CardView } from './CardView';

export function BoardPicker({
  board,
  used,
  onAdd,
  onRemove,
  onClear,
}: {
  board: readonly Card[];
  used: ReadonlySet<Card>;
  onAdd: (card: Card) => void;
  onRemove: (card: Card) => void;
  onClear: () => void;
}) {
  const hint =
    board.length === 0
      ? 'Leave empty for preflop equity'
      : board.length < 3
        ? `Add ${3 - board.length} more card${3 - board.length === 1 ? '' : 's'} for a flop`
        : board.length === 3
          ? 'Flop'
          : board.length === 4
            ? 'Turn'
            : 'River';

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Board</h2>
        <span className="muted small">{hint}</span>
      </div>
      <div className="board-row">
        {board.map((card) => (
          <CardView key={card} card={card} onRemove={() => onRemove(card)} />
        ))}
        {board.length < 5 && (
          <CardPicker
            used={used}
            onPick={onAdd}
            label={board.length === 0 ? 'Add flop cards' : 'Add card'}
          />
        )}
        {board.length > 0 && (
          <button type="button" className="button ghost small" onClick={onClear}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
