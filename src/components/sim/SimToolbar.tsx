import type { Dispatch } from 'react';
import type { SimAction, SimSession } from '../../sim/types';

export function SimToolbar({
  state,
  dispatch,
  onOpenSetup,
}: {
  state: SimSession;
  dispatch: Dispatch<SimAction>;
  onOpenSetup: () => void;
}) {
  const hand = state.hand;
  const canNext = !!hand?.result;
  return (
    <section className="panel sim-toolbar">
      <div className="head-actions">
        <span className="badge">hand #{state.handNumber}</span>
        <span className="badge">{hand?.phase ?? 'setup'}</span>
        <button
          type="button"
          className={`button small${state.config.autoPlayHero ? ' primary' : ' ghost'}`}
          onClick={() => dispatch({ type: 'SET_AUTO_PLAY', value: !state.config.autoPlayHero })}
          aria-pressed={state.config.autoPlayHero}
        >
          {state.config.autoPlayHero ? 'Auto-play hero: on' : 'Auto-play hero'}
        </button>
        <label className="field compact-field">
          <span className="field-label">Speed</span>
          <select
            className="select compact"
            value={state.config.speedMs}
            onChange={(event) =>
              dispatch({ type: 'SET_SPEED', speedMs: Number(event.target.value) })
            }
            aria-label="Opponent action speed"
          >
            <option value={150}>Fast</option>
            <option value={500}>Normal</option>
            <option value={900}>Slow</option>
          </select>
        </label>
        <button
          type="button"
          className="button ghost small"
          onClick={() => dispatch({ type: 'SET_SHOW_HANDS', value: !state.showHands })}
          aria-pressed={state.showHands}
        >
          {state.showHands ? 'Hide cards' : 'Show cards'}
        </button>
        <button
          type="button"
          className="button ghost small"
          onClick={() => dispatch({ type: 'SET_HISTORY_OPEN', value: !state.historyOpen })}
          aria-pressed={state.historyOpen}
        >
          History ({state.history.length})
        </button>
        <button
          type="button"
          className="button small"
          disabled={!canNext}
          onClick={() => dispatch({ type: 'NEXT_HAND' })}
        >
          Next hand
        </button>
        <button type="button" className="button ghost small" onClick={onOpenSetup}>
          New session
        </button>
      </div>
      {state.error && (
        <div className="notice error" role="alert">
          {state.error}
          <button
            type="button"
            className="link-button"
            onClick={() => dispatch({ type: 'SET_ERROR', message: null })}
          >
            Dismiss
          </button>
        </div>
      )}
    </section>
  );
}
