import { streetLabel } from '../../engine/hand/positions';
import { rangeSourceOf } from '../../engine/hand/actionRange';
import { visibleBoard } from '../../engine/hand/replay';
import type { ActionRecord, Replay, Street } from '../../engine/hand/types';
import { variantSpec } from '../../engine/variant/registry';
import { compositionColor, seatColor } from '../../lib/colors';
import { cardLabel } from '../../lib/format';
import type { AnalyzerState } from '../../state/analyzerReducer';
import type { SeatComposition } from './VariantSeatStrip';

const SOURCE_LABELS: Record<string, string> = {
  carry: 'Carried',
  model: 'Model',
  preset: 'Chart',
  manual: 'Pinned',
};

const SOURCE_TITLES: Record<string, string> = {
  carry: 'Carried: no profile reweighting (the draw model still samples hidden replacements).',
  model: 'Model: reweighted by the selected profile.',
  preset: 'Chart: a starting preset, not a posterior.',
  manual: 'Pinned: a manually edited range.',
};

function actionLabel(action: ActionRecord): string {
  switch (action.kind) {
    case 'fold':
      return 'Fold';
    case 'check':
      return 'Check';
    case 'call':
      return `Call ${action.amount}`;
    case 'bet':
      return `Bet ${action.amount}`;
    case 'raise':
      return `Raise to ${action.raiseTo ?? 0}`;
    case 'draw': {
      const count = action.draw?.discardCount ?? 0;
      return count === 0 ? 'Stand pat' : `Draw ${count}`;
    }
    default:
      return action.kind;
  }
}

function MiniComposition({
  composition,
  className = '',
}: {
  composition: SeatComposition;
  className?: string;
}) {
  return (
    <span
      className={`mini-composition ${className}`.trim()}
      data-output-id="variant.timeline.composition"
      aria-label={`Value ${Math.round(composition.value * 100)}%, medium ${Math.round(
        composition.medium * 100,
      )}%, draw ${Math.round(composition.draw * 100)}%, air ${Math.round(composition.air * 100)}%`}
    >
      {[composition.value, composition.medium, composition.draw, composition.air].map(
        (share, bucket) =>
          share > 0 ? (
            <span
              key={bucket}
              style={{ width: `${share * 100}%`, background: compositionColor(bucket) }}
            />
          ) : null,
      )}
    </span>
  );
}

/**
 * Variant action timeline with draw entries and per-action composition.
 *
 * Design: rows project the action list and optional compositions; selection and truncation
 * dispatch the same identity laws as the Hold'em timeline (`L-AID`).
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, L-AID, L-PROJ
 * @control variant.timeline.action, variant.timeline.truncate,
 * variant.timeline.composition, variant.timeline.draw-exchange
 */
export function VariantActionTimeline({
  state,
  replay,
  compositions,
  onSelectAction,
  onTruncate,
}: {
  state: AnalyzerState;
  replay: Replay;
  compositions?: ReadonlyMap<number, SeatComposition>;
  onSelectAction: (actionId: number) => void;
  onTruncate: (actionId: number) => void;
}) {
  const spec = variantSpec(state.variant);
  const streets = spec.streets.filter((street) => street !== 'draw' || spec.hasDrawPhase);
  return (
    <section className="panel action-timeline">
      <div className="panel-head">
        <h2>Action line</h2>
        <span className="muted small">{spec.label}</span>
      </div>
      <div className="timeline">
        {streets.map((street: Street) => {
          const actions = state.actions.filter((action) => action.street === street);
          const board = visibleBoard(state.board, street);
          const showStreet = board.length > 0 || actions.length > 0 || street === replay.street;
          if (!showStreet) return null;
          return (
            <div className="timeline-street" key={street}>
              <div className="timeline-street-head">
                <span className="street-title">{streetLabel(street)}</span>
                <span className="timeline-board">
                  {board.map((card) => (
                    <span key={card} className="board-chip">
                      {cardLabel(card)}
                    </span>
                  ))}
                </span>
                {actions.length === 0 && <span className="muted small">no actions</span>}
              </div>
              {actions.map((action) => {
                const seat = state.seats[action.seatId];
                const composition = compositions?.get(action.id);
                return (
                  <div
                    key={action.id}
                    className={`timeline-row${
                      state.ui.selectedActionId === action.id ? ' selected' : ''
                    }`}
                  >
                    <button
                      type="button"
                      className="timeline-row-main"
                      data-control-id="variant.timeline.action"
                      data-action-id={action.id}
                      onClick={() => onSelectAction(action.id)}
                    >
                      <span
                        className="seat-dot"
                        style={{ background: seatColor(action.seatId) }}
                        aria-hidden="true"
                      />
                      <span className="timeline-seat">
                        {seat?.label ?? `Seat ${action.seatId}`}
                      </span>
                      <span className="timeline-action">{actionLabel(action)}</span>
                      {action.draw?.discards && action.draw.discards.length > 0 && (
                        <span
                          className="badge tiny"
                          data-output-id="variant.timeline.draw-exchange"
                          aria-label={
                            action.draw.replacements && action.draw.replacements.length > 0
                              ? `Exact draw: ${action.draw.discards
                                  .map(cardLabel)
                                  .join(' ')} replaced by ${action.draw.replacements
                                  .map(cardLabel)
                                  .join(' ')}`
                              : `Discards ${action.draw.discards
                                  .map(cardLabel)
                                  .join(' ')} with sampled replacements`
                          }
                        >
                          {action.draw.replacements && action.draw.replacements.length > 0
                            ? `exact ${action.draw.discards.map(cardLabel).join(' ')} → ${action.draw.replacements
                                .map(cardLabel)
                                .join(' ')}`
                            : `sampled ${action.draw.discards.map(cardLabel).join(' ')}`}
                        </span>
                      )}
                      <span
                        className={`badge tiny source-${rangeSourceOf(action.range)}`}
                        title={SOURCE_TITLES[rangeSourceOf(action.range)]}
                      >
                        {SOURCE_LABELS[rangeSourceOf(action.range)] ?? rangeSourceOf(action.range)}
                      </span>
                      {composition && (
                        <MiniComposition
                          composition={composition}
                          className="timeline-composition"
                        />
                      )}
                    </button>
                    <button
                      type="button"
                      className="timeline-remove"
                      data-control-id="variant.timeline.truncate"
                      data-action-id={action.id}
                      aria-label={`Remove ${actionLabel(action)} and later actions`}
                      onClick={() => onTruncate(action.id)}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );
}
