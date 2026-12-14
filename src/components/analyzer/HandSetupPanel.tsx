import type { Replay } from '../../engine/hand/types';
import type { BettingStructure, VariantId } from '../../engine/variant/types';
import { VARIANT_LIST, variantSpec } from '../../engine/variant/registry';
import { SpotControls } from './SpotControls';
import type { AnalyzerState } from '../../state/analyzerReducer';
import { priorSourceLabel } from '../../state/prior';

const GAME_LABELS: Record<VariantId, string> = {
  holdem: "Hold'em",
  'omaha-hilo': 'Omaha Hi-Lo',
  'five-card-draw': '5-card draw',
};

/**
 * Hand setup: game, betting, blinds, seats, stacks, profiles, and range entry points.
 *
 * Design: every field dispatches one analyzer action; the panel owns no state. Seats keep a
 * fixed id order and the hero is seat 0 (`L-SEAT`). The variant switch confirms before clearing
 * the action line.
 *
 * @spec U-CONTROL, U-DISPATCH, L-SEAT, L-VARIANT, L-PROFILE
 * @control analyzer.setup.toggle, analyzer.setup.clear-actions, analyzer.setup.reset,
 * analyzer.setup.variant, analyzer.setup.betting, analyzer.setup.fixed-limit,
 * analyzer.setup.blinds, analyzer.setup.button, analyzer.setup.edit-seat,
 * analyzer.setup.stack, analyzer.setup.profile, analyzer.setup.edit-range,
 * analyzer.setup.remove-seat, analyzer.setup.add-seat, analyzer.setup.position,
 * analyzer.setup.prior-source
 */
export function HandSetupPanel({
  state,
  replay,
  onToggle,
  onAddSeat,
  onRemoveSeat,
  onStack,
  onBlind,
  onButton,
  onProfile,
  onEditStartingRange,
  onClearActions,
  onReset,
  onLoadSpot,
  onVariant,
  onBetting,
  onFixedLimit,
}: {
  state: AnalyzerState;
  replay: Replay;
  onToggle: (open: boolean) => void;
  onAddSeat: () => void;
  onRemoveSeat: (seatId: number) => void;
  onStack: (seatId: number, stack: number) => void;
  onBlind: (field: 'smallBlind' | 'bigBlind' | 'ante', value: number) => void;
  onButton: (seatId: number) => void;
  onProfile: (seatId: number, profileId: string) => void;
  onEditStartingRange: (seatId: number) => void;
  onClearActions: () => void;
  onReset: () => void;
  onLoadSpot?: (state: AnalyzerState) => void;
  onVariant: (variant: VariantId) => void;
  onBetting: (betting: BettingStructure) => void;
  onFixedLimit: (field: 'smallBet' | 'bigBet' | 'raiseCap', value: number) => void;
}) {
  const changeVariant = (variant: VariantId): void => {
    if (variant === state.variant) return;
    const hasContent =
      state.actions.length > 0 || state.seats.some((seat) => seat.fixedHand !== null);
    const maxPlayers = variantSpec(variant).maxPlayers;
    const trims = state.seats.length > maxPlayers;
    const message = `Changing the game clears the action line, hole cards, and ranges${
      trims ? `, and trims the table to ${maxPlayers} seats` : ''
    }. Continue?`;
    if (!hasContent && !trims) {
      onVariant(variant);
      return;
    }
    if (window.confirm(message)) onVariant(variant);
  };

  return (
    <section className="panel setup-panel">
      <div className="panel-head">
        <h2>Hand setup</h2>
        <div className="head-actions">
          <button
            type="button"
            className="button ghost small"
            aria-expanded={state.setupOpen}
            aria-controls="hand-setup-body"
            data-control-id="analyzer.setup.toggle"
            onClick={() => onToggle(!state.setupOpen)}
          >
            <span aria-hidden="true">{state.setupOpen ? '▾' : '▸'}</span>{' '}
            {state.setupOpen ? 'Hide setup' : 'Show setup'}
          </button>
          <button
            type="button"
            className="button ghost small"
            data-control-id="analyzer.setup.clear-actions"
            onClick={onClearActions}
            disabled={state.actions.length === 0}
          >
            Clear action line
          </button>
          <button
            type="button"
            className="button ghost small"
            data-control-id="analyzer.setup.reset"
            onClick={onReset}
          >
            Reset
          </button>
          {onLoadSpot && <SpotControls state={state} onLoad={onLoadSpot} />}
        </div>
      </div>

      <div className="setup-game">
        <span className="field-label">Game</span>
        <div className="game-options" role="group" aria-label="Game">
          {VARIANT_LIST.map((variant) => {
            const active = state.variant === variant.id;
            return (
              <button
                key={variant.id}
                type="button"
                className={`game-option${active ? ' active' : ''}`}
                aria-pressed={active}
                data-control-id="analyzer.setup.variant"
                onClick={() => changeVariant(variant.id)}
              >
                {GAME_LABELS[variant.id]}
              </button>
            );
          })}
        </div>
      </div>

      {state.setupOpen && (
        <div id="hand-setup-body">
          <div className="setup-globals">
            <label className="field">
              <span className="field-label">Betting</span>
              <select
                className="select"
                data-control-id="analyzer.setup.betting"
                value={state.betting}
                onChange={(event) => onBetting(event.target.value as BettingStructure)}
              >
                <option value="no-limit">No-limit</option>
                <option value="pot-limit">Pot-limit</option>
                <option value="fixed-limit">Fixed-limit</option>
              </select>
            </label>
            {state.betting === 'fixed-limit' && (
              <>
                <label className="field">
                  <span className="field-label">Small bet</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    data-control-id="analyzer.setup.fixed-limit"
                    value={state.fixedLimit.smallBet}
                    onChange={(event) => onFixedLimit('smallBet', Number(event.target.value))}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Big bet</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    data-control-id="analyzer.setup.fixed-limit"
                    value={state.fixedLimit.bigBet}
                    onChange={(event) => onFixedLimit('bigBet', Number(event.target.value))}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Raise cap</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    data-control-id="analyzer.setup.fixed-limit"
                    value={state.fixedLimit.raiseCap}
                    onChange={(event) => onFixedLimit('raiseCap', Number(event.target.value))}
                  />
                </label>
              </>
            )}
            <label className="field">
              <span className="field-label">Small blind</span>
              <input
                className="input"
                type="number"
                min={1}
                data-control-id="analyzer.setup.blinds"
                value={state.smallBlind}
                onChange={(event) => onBlind('smallBlind', Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">Big blind</span>
              <input
                className="input"
                type="number"
                min={1}
                data-control-id="analyzer.setup.blinds"
                value={state.bigBlind}
                onChange={(event) => onBlind('bigBlind', Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">Ante</span>
              <input
                className="input"
                type="number"
                min={0}
                data-control-id="analyzer.setup.blinds"
                value={state.ante}
                onChange={(event) => onBlind('ante', Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">Button</span>
              <select
                className="select"
                data-control-id="analyzer.setup.button"
                value={state.buttonSeatId}
                onChange={(event) => onButton(Number(event.target.value))}
              >
                {state.seats.map((seat) => (
                  <option key={seat.id} value={seat.id}>
                    {seat.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <table className="setup-table">
            <thead>
              <tr>
                <th>Player</th>
                <th>Position</th>
                <th>Stack</th>
                <th>Profile</th>
                <th>Starting range</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {state.seats.map((seat, index) => (
                <tr key={seat.id}>
                  <td>
                    <button
                      type="button"
                      className="link-button"
                      data-control-id="analyzer.setup.edit-seat"
                      data-seat-id={seat.id}
                      onClick={() => onEditStartingRange(seat.id)}
                    >
                      {seat.label}
                    </button>
                  </td>
                  <td>
                    <span
                      className="badge tiny"
                      data-output-id="analyzer.setup.position"
                      data-seat-id={seat.id}
                    >
                      {replay.seats[index]?.position ?? '—'}
                    </span>
                  </td>
                  <td>
                    <input
                      className="input compact-input"
                      type="number"
                      min={0}
                      data-control-id="analyzer.setup.stack"
                      data-seat-id={seat.id}
                      value={seat.stack}
                      onChange={(event) => onStack(seat.id, Number(event.target.value))}
                    />
                  </td>
                  <td>
                    <select
                      className="select compact"
                      data-control-id="analyzer.setup.profile"
                      data-seat-id={seat.id}
                      value={seat.profileId}
                      onChange={(event) => onProfile(seat.id, event.target.value)}
                    >
                      {Object.values(state.profiles).map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {profile.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="link-button"
                      data-control-id="analyzer.setup.edit-range"
                      data-seat-id={seat.id}
                      onClick={() => onEditStartingRange(seat.id)}
                    >
                      Edit range
                    </button>
                    <span
                      className="muted small prior-source"
                      data-output-id="analyzer.setup.prior-source"
                      data-seat-id={seat.id}
                    >
                      {priorSourceLabel(seat.prior)}
                    </span>
                  </td>
                  <td>
                    {index > 0 && (
                      <button
                        type="button"
                        className="button ghost small"
                        data-control-id="analyzer.setup.remove-seat"
                        data-seat-id={seat.id}
                        onClick={() => onRemoveSeat(seat.id)}
                        disabled={state.actions.length > 0 || state.seats.length <= 2}
                        title={
                          state.actions.length > 0
                            ? 'Clear the action line before removing seats'
                            : 'Remove player'
                        }
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <button
            type="button"
            className="button ghost small"
            data-control-id="analyzer.setup.add-seat"
            onClick={onAddSeat}
            disabled={
              state.seats.length >= variantSpec(state.variant).maxPlayers ||
              state.actions.length > 0
            }
            title={
              state.actions.length > 0
                ? 'Clear the action line before adding players'
                : 'Add player'
            }
          >
            + Add player
          </button>
        </div>
      )}
    </section>
  );
}
