import type { BeliefNode, ConditioningResult } from '../../engine/belief/conditioning';
import { rangeSourceOf } from '../../engine/hand/actionRange';
import type { ActionRecord, Replay, Street } from '../../engine/hand/types';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { compositionColor, seatColor } from '../../lib/colors';
import { cardLabel, pct } from '../../lib/format';

const STREETS: Street[] = ['preflop', 'flop', 'turn', 'river'];

const SOURCE_LABEL: Record<string, string> = {
  carry: 'carried',
  model: 'model',
  preset: 'chart',
  manual: 'pinned',
};

function actionText(action: ActionRecord): string {
  switch (action.kind) {
    case 'check':
      return 'Check';
    case 'fold':
      return 'Fold';
    case 'call':
      return `Call ${action.amount}`;
    case 'bet':
      return `Bet ${action.amount}`;
    case 'raise':
      return `Raise to ${action.raiseTo}`;
    default:
      return action.kind;
  }
}

function chipsAdded(action: ActionRecord, context?: { committedStreetBefore: number }): number {
  if (action.kind === 'bet' || action.kind === 'call') return action.amount;
  if (action.kind === 'raise') {
    return (action.raiseTo ?? 0) - (context?.committedStreetBefore ?? 0);
  }
  return 0;
}

/**
 * Recorded action line, grouped by street, with selection and truncation.
 *
 * Design: rows are a projection of the action list, replay contexts, and belief nodes. Selecting
 * an action chooses its node; truncation removes that action and everything after it (`L-AID`).
 *
 * @spec U-CONTROL, U-OUTPUT, U-DISPATCH, L-AID, L-PROJ
 * @control analyzer.timeline.action, analyzer.timeline.truncate, analyzer.timeline.head,
 * analyzer.timeline.dead, analyzer.timeline.rows, analyzer.timeline.errors,
 * analyzer.timeline.handover, analyzer.timeline.empty
 */
export function ActionTimeline({
  state,
  replay,
  conditioning,
  onSelectAction,
  onTruncate,
}: {
  state: AnalyzerState;
  replay: Replay;
  conditioning: ConditioningResult;
  onSelectAction: (actionId: number | null) => void;
  onTruncate: (actionId: number) => void;
}) {
  const contexts = new Map(replay.actionContexts.map((context) => [context.actionId, context]));
  const nodes = new Map<number, BeliefNode>();
  for (const timeline of conditioning.seats) {
    for (const node of timeline.nodes) {
      if (node.actionId !== null) nodes.set(node.actionId, node);
    }
  }

  const boardFor = (street: Street): number[] => {
    if (street === 'preflop') return [];
    const flop = state.board.flop;
    if (street === 'flop') return flop;
    if (street === 'turn') return state.board.turn === null ? [] : [...flop, state.board.turn];
    return state.board.river === null ? [] : [...flop, state.board.turn!, state.board.river];
  };

  return (
    <section className="panel timeline-panel">
      <div className="panel-head">
        <h2>Action line</h2>
        <span className="muted small" data-output-id="analyzer.timeline.head">
          {replay.handOver
            ? 'Hand complete'
            : `${replay.street} · pot ${replay.grossPot} · ${
                replay.toAct !== null
                  ? `to act: ${state.seats[replay.toAct]?.label}`
                  : 'round closed'
              }`}
        </span>
      </div>

      {replay.pot.dead > 0 && (
        <p className="notice error small" data-output-id="analyzer.timeline.dead">
          Dead chips detected ({replay.pot.dead}); the action line is inconsistent.
        </p>
      )}

      {STREETS.map((street) => {
        const actions = state.actions.filter((action) => action.street === street);
        const board = boardFor(street);
        if (street === 'preflop' && actions.length === 0) {
          return (
            <div className="timeline-street" key={street}>
              <div className="timeline-street-head">
                <span className="street-title">Preflop</span>
                <span className="muted small">
                  Blinds {state.smallBlind}/{state.bigBlind}
                  {state.ante > 0 ? ` · ante ${state.ante}` : ''}
                </span>
              </div>
              <p className="muted small">No actions recorded yet.</p>
            </div>
          );
        }
        if (street !== 'preflop' && actions.length === 0) return null;
        return (
          <div className="timeline-street" key={street} data-output-id="analyzer.timeline.rows">
            <div className="timeline-street-head">
              <span className="street-title">{street[0].toUpperCase() + street.slice(1)}</span>
              <span className="timeline-board">
                {street === 'preflop'
                  ? `blinds ${state.smallBlind}/${state.bigBlind}`
                  : board.map((card) => (
                      <span className="board-chip" key={card}>
                        {cardLabel(card)}
                      </span>
                    ))}
              </span>
            </div>
            {actions.length === 0 && <p className="muted small">Checked through.</p>}
            {actions.map((action) => {
              const context = contexts.get(action.id);
              const node = nodes.get(action.id);
              const seatLabel = state.seats[action.seatId]?.label ?? `Seat ${action.seatId}`;
              const potAfter = context
                ? context.potBefore + chipsAdded(action, context)
                : undefined;
              const composition = node?.compositionAfter;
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
                    data-control-id="analyzer.timeline.action"
                    data-action-id={action.id}
                    onClick={() => onSelectAction(action.id)}
                  >
                    <span
                      className="seat-dot"
                      style={{ background: seatColor(action.seatId) }}
                      aria-hidden="true"
                    />
                    <span className="timeline-seat">{seatLabel}</span>
                    <span className="timeline-action">{actionText(action)}</span>
                    <span className={`badge tiny source-${rangeSourceOf(action.range)}`}>
                      {SOURCE_LABEL[rangeSourceOf(action.range)] ?? rangeSourceOf(action.range)}
                    </span>
                    {potAfter !== undefined && <span className="timeline-pot">pot {potAfter}</span>}
                    {composition && (
                      <span
                        className="mini-composition timeline-composition"
                        aria-label={`Range after action: value ${pct(
                          composition.value,
                          0,
                        )}, medium ${pct(composition.medium, 0)}, draw ${pct(
                          composition.draw,
                          0,
                        )}, air ${pct(composition.air, 0)}`}
                      >
                        {[
                          composition.value,
                          composition.medium,
                          composition.draw,
                          composition.air,
                        ].map((share, bucket) =>
                          share > 0 ? (
                            <span
                              key={bucket}
                              style={{
                                width: `${share * 100}%`,
                                background: compositionColor(bucket),
                              }}
                            />
                          ) : null,
                        )}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="timeline-remove"
                    data-control-id="analyzer.timeline.truncate"
                    data-action-id={action.id}
                    aria-label={`Remove ${actionText(action)} and later actions`}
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

      {replay.errors.length > 0 && (
        <div className="notice error" role="alert" data-output-id="analyzer.timeline.errors">
          <strong>{replay.errors[0].code}</strong>
          <span>{replay.errors[0].message}</span>
        </div>
      )}
      {replay.handOver && replay.winnerSeatId !== null && (
        <p className="notice" data-output-id="analyzer.timeline.handover">
          Hand over — {state.seats[replay.winnerSeatId]?.label ?? 'winner'} wins without showdown.
        </p>
      )}
      {state.actions.length === 0 && (
        <p className="muted small" data-output-id="analyzer.timeline.empty">
          Select a starting range, then record the first action. Every action conditions the acting
          player&apos;s range.
        </p>
      )}
    </section>
  );
}
