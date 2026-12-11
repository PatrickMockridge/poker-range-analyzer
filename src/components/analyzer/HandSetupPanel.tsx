import type { Replay } from '../../engine/hand/types';
import type { AnalyzerState } from '../../state/analyzerReducer';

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
}) {
  return (
    <section className="panel setup-panel">
      <div className="panel-head">
        <h2>Hand setup</h2>
        <div className="head-actions">
          <button
            type="button"
            className="button ghost small"
            onClick={() => onToggle(!state.setupOpen)}
          >
            {state.setupOpen ? 'Hide' : 'Show'}
          </button>
          <button
            type="button"
            className="button ghost small"
            onClick={onClearActions}
            disabled={state.actions.length === 0}
          >
            Clear action line
          </button>
          <button type="button" className="button ghost small" onClick={onReset}>
            Reset
          </button>
        </div>
      </div>

      {state.setupOpen && (
        <>
          <div className="setup-globals">
            <label className="field">
              <span className="field-label">Small blind</span>
              <input
                className="input"
                type="number"
                min={1}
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
                value={state.ante}
                onChange={(event) => onBlind('ante', Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field-label">Button</span>
              <select
                className="select"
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
                      onClick={() => onEditStartingRange(seat.id)}
                    >
                      {seat.label}
                    </button>
                  </td>
                  <td>
                    <span className="badge tiny">{replay.seats[index]?.position ?? '—'}</span>
                  </td>
                  <td>
                    <input
                      className="input compact-input"
                      type="number"
                      min={0}
                      value={seat.stack}
                      onChange={(event) => onStack(seat.id, Number(event.target.value))}
                    />
                  </td>
                  <td>
                    <select
                      className="select compact"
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
                      onClick={() => onEditStartingRange(seat.id)}
                    >
                      Edit range
                    </button>
                  </td>
                  <td>
                    {index > 0 && (
                      <button
                        type="button"
                        className="button ghost small"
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
            onClick={onAddSeat}
            disabled={state.seats.length >= 10 || state.actions.length > 0}
            title={
              state.actions.length > 0
                ? 'Clear the action line before adding players'
                : 'Add player'
            }
          >
            + Add player
          </button>
        </>
      )}
    </section>
  );
}
