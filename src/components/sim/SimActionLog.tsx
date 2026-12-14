import type { ActionRecord, Replay, Street } from '../../engine/hand/types';
import { rangeSourceOf } from '../../engine/hand/actionRange';
import { streetLabel } from '../../engine/hand/positions';
import type { SimHand } from '../../sim/types';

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
      return `Raise to ${action.raiseTo ?? action.amount}`;
    case 'draw':
      return action.draw?.discardCount === 0
        ? 'Stand pat'
        : `Draw ${action.draw?.discardCount ?? 0}`;
  }
}

/**
 * Simulator action log grouped by street.
 *
 * Design: a pure projection of public actions and replay contexts; draws show only the public
 * count (`S-REDUCE`).
 *
 * @spec U-OUTPUT, S-REDUCE
 * @control sim.log.head, sim.log.rows, sim.log.empty
 */
export function SimActionLog({ hand, replay }: { hand: SimHand; replay: Replay }) {
  const groups = new Map<Street, ActionRecord[]>();
  for (const action of hand.actions) {
    const list = groups.get(action.street) ?? [];
    list.push(action);
    groups.set(action.street, list);
  }
  const contexts = new Map(replay.actionContexts.map((context) => [context.actionId, context]));

  return (
    <section className="panel sim-log">
      <div className="panel-head">
        <h2>Action</h2>
        <span className="muted small" data-output-id="sim.log.head">
          Hand #{hand.handNumber} · seed {hand.handSeed}
        </span>
      </div>
      {groups.size === 0 ? (
        <p className="muted small" data-output-id="sim.log.empty">
          No actions yet.
        </p>
      ) : (
        <div className="sim-log-groups" data-output-id="sim.log.rows">
          {[...groups.entries()].map(([street, actions]) => (
            <div className="sim-log-group" key={street}>
              <h3>{streetLabel(street)}</h3>
              {actions.map((action) => {
                const context = contexts.get(action.id);
                return (
                  <div className="sim-log-row" key={action.id}>
                    <span className="sim-log-seat">
                      {hand.seats[action.seatId]?.label ?? `Seat ${action.seatId}`}
                    </span>
                    <span>{actionText(action)}</span>
                    <span className={`source-${rangeSourceOf(action.range)}`}>
                      {rangeSourceOf(action.range)}
                    </span>
                    {context && <span className="muted small">pot {context.potBefore}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
