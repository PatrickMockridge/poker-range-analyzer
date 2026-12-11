import type { Card } from '../../engine/cards';
import type { BoardState } from '../../engine/hand/types';
import { CardPicker } from '../CardPicker';
import { CardView } from '../CardView';

export function StreetBoardEditor({
  board,
  used,
  onChange,
}: {
  board: BoardState;
  used: ReadonlySet<Card>;
  onChange: (board: BoardState) => void;
}) {
  const addFlop = (card: Card): void => {
    if (board.flop.length >= 3) return;
    onChange({ ...board, flop: [...board.flop, card] });
  };

  const remove = (card: Card): void => {
    if (board.flop.includes(card)) {
      onChange({ flop: board.flop.filter((entry) => entry !== card), turn: null, river: null });
    } else if (board.turn === card) {
      onChange({ ...board, turn: null, river: null });
    } else if (board.river === card) {
      onChange({ ...board, river: null });
    }
  };

  return (
    <section className="panel board-panel">
      <div className="panel-head">
        <h2>Board</h2>
        <div className="head-actions">
          <span className="muted small">Add cards as streets are dealt</span>
          {(board.flop.length > 0 || board.turn !== null || board.river !== null) && (
            <button
              type="button"
              className="button ghost small"
              onClick={() => onChange({ flop: [], turn: null, river: null })}
            >
              Clear
            </button>
          )}
        </div>
      </div>
      <div className="street-board">
        <div className="street-row">
          <span className="street-label">Flop</span>
          <div className="street-cards">
            {board.flop.map((card) => (
              <CardView key={card} card={card} onRemove={() => remove(card)} />
            ))}
            {board.flop.length < 3 && (
              <CardPicker
                used={used}
                onPick={addFlop}
                label={board.flop.length === 0 ? 'Add flop' : 'Add card'}
              />
            )}
          </div>
        </div>
        <div className="street-row">
          <span className="street-label">Turn</span>
          <div className="street-cards">
            {board.turn !== null ? (
              <CardView card={board.turn} onRemove={() => remove(board.turn!)} />
            ) : board.flop.length === 3 ? (
              <CardPicker
                used={used}
                onPick={(card) => onChange({ ...board, turn: card })}
                label="Add turn"
              />
            ) : (
              <span className="muted small">Complete the flop first</span>
            )}
          </div>
        </div>
        <div className="street-row">
          <span className="street-label">River</span>
          <div className="street-cards">
            {board.river !== null ? (
              <CardView card={board.river} onRemove={() => remove(board.river!)} />
            ) : board.turn !== null ? (
              <CardPicker
                used={used}
                onPick={(card) => onChange({ ...board, river: card })}
                label="Add river"
              />
            ) : (
              <span className="muted small">Complete the turn first</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
