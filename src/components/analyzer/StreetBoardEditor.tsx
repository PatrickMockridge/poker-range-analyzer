import type { Card } from '../../engine/cards';
import type { BoardState } from '../../engine/hand/types';
import { cardLabel } from '../../lib/format';
import { CardPicker } from '../CardPicker';
import { CardView } from '../CardView';

/**
 * Board editor for flop, turn, and river cards.
 *
 * Design: add/remove/clear emit one `SET_BOARD` with a structurally valid board (`L-BOARD`).
 * Pickers disable cards already in use by hands, revealed cards, or draws.
 *
 * @spec U-CONTROL, U-DISPATCH, L-BOARD
 * @control analyzer.board.clear, analyzer.board.add-flop, analyzer.board.add-turn,
 * analyzer.board.add-river, analyzer.board.choose-card, analyzer.board.remove-card,
 * analyzer.board.street
 */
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
              data-control-id="analyzer.board.clear"
              onClick={() => onChange({ flop: [], turn: null, river: null })}
            >
              Clear
            </button>
          )}
        </div>
      </div>
      <div className="street-board" data-output-id="analyzer.board.street">
        <div className="street-row">
          <span className="street-label">Flop</span>
          <div className="street-cards">
            {board.flop.map((card) => (
              <CardView
                key={card}
                card={card}
                onRemove={() => remove(card)}
                removeControlId="analyzer.board.remove-card"
                removeLabel={`Remove ${cardLabel(card)}`}
              />
            ))}
            {board.flop.length < 3 && (
              <CardPicker
                used={used}
                onPick={addFlop}
                controlId="analyzer.board.add-flop"
                cardControlId="analyzer.board.choose-card"
                label={board.flop.length === 0 ? 'Add flop' : 'Add card'}
              />
            )}
          </div>
        </div>
        <div className="street-row">
          <span className="street-label">Turn</span>
          <div className="street-cards">
            {board.turn !== null ? (
              <CardView
                card={board.turn}
                onRemove={() => remove(board.turn!)}
                removeControlId="analyzer.board.remove-card"
                removeLabel={`Remove ${cardLabel(board.turn!)}`}
              />
            ) : board.flop.length === 3 ? (
              <CardPicker
                used={used}
                onPick={(card) => onChange({ ...board, turn: card })}
                controlId="analyzer.board.add-turn"
                cardControlId="analyzer.board.choose-card"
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
              <CardView
                card={board.river}
                onRemove={() => remove(board.river!)}
                removeControlId="analyzer.board.remove-card"
                removeLabel={`Remove ${cardLabel(board.river!)}`}
              />
            ) : board.turn !== null ? (
              <CardPicker
                used={used}
                onPick={(card) => onChange({ ...board, river: card })}
                controlId="analyzer.board.add-river"
                cardControlId="analyzer.board.choose-card"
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
