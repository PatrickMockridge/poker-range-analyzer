import { useEffect, useMemo, useState, type Dispatch } from 'react';
import { BoardFeatureCache } from '../../engine/belief/features';
import { DrawFeatureCache } from '../../engine/belief/drawFeatures';
import { OmahaFeatureCache } from '../../engine/belief/omahaFeatures';
import { useSimController } from '../../hooks/useSimController';
import { currentActor, deriveReplay } from '../../sim/machine';
import { summaryOf, clearHistory, saveHistory } from '../../sim/session';
import type { SimAction, SimHandSummary, SimSession } from '../../sim/types';
import type { AppMode } from '../AppHeader';
import { AppHeader } from '../AppHeader';
import { SimActionLog } from './SimActionLog';
import { SimHeroControls } from './SimHeroControls';
import { SimHistoryPanel } from './SimHistoryPanel';
import { SimResultPanel } from './SimResultPanel';
import { SimSetupPanel } from './SimSetupPanel';
import { SimTable } from './SimTable';
import { SimToolbar } from './SimToolbar';

function phaseLabel(phase: string): string {
  switch (phase) {
    case 'awaiting-hero':
      return 'Your turn';
    case 'acting':
      return 'AI thinking';
    case 'all-in-runout':
      return 'Running out the board';
    case 'complete':
      return 'Hand complete';
    default:
      return 'Setup';
  }
}

/**
 * Simulator shell: setup, table, toolbar, hero controls, result, log, and history.
 *
 * Design: the shell owns only `setupOpen`; the session is a `SimSession` in `simReducer`. The
 * controller runs only while setup is closed (`S-CTRL`). History persistence is an effect over
 * `session.history`, skipped in incognito.
 *
 * @spec U-CONTROL, U-OUTPUT, U-LOCAL, S-CTRL, S-HISTORY
 * @control sim.errors, sim.footer
 */
export function SimulatorApp({
  state,
  dispatch,
  mode,
  onMode,
  onReview,
}: {
  state: SimSession;
  dispatch: Dispatch<SimAction>;
  mode: AppMode;
  onMode: (mode: AppMode) => void;
  onReview: (hand: SimHandSummary, reveal: boolean) => void;
}) {
  const caches = useMemo(
    () => ({
      features: new BoardFeatureCache(),
      omaha: new OmahaFeatureCache(),
      draw: new DrawFeatureCache(),
    }),
    [],
  );
  const [setupOpen, setSetupOpen] = useState(!state.hand);
  useSimController({ state, dispatch, caches, active: !setupOpen });

  useEffect(() => {
    if (!state.hand) setSetupOpen(true);
  }, [state.hand]);

  useEffect(() => {
    if (state.incognito) return;
    if (state.history.length === 0) clearHistory();
    else saveHistory(state.history);
  }, [state.history, state.incognito]);

  const hand = state.hand;
  const { replay, errors } = useMemo(
    () => (hand ? deriveReplay(hand) : { replay: null, errors: [] }),
    [hand],
  );
  const actor = hand && replay ? currentActor(hand, replay) : null;

  const review = (reveal: boolean): void => {
    if (!hand?.result) return;
    onReview(summaryOf(hand, state.sessionId), reveal);
  };

  return (
    <main
      className="app simulator-app"
      data-app-mode="simulator"
      data-sim-phase={hand?.phase ?? 'setup'}
      data-sim-hand={hand?.handNumber ?? ''}
    >
      <AppHeader
        subtitle="Play a hand against range-model opponents, then load the action line into the range checker."
        badges={[
          `hand #${state.handNumber}`,
          hand ? phaseLabel(hand.phase) : 'setup',
          ...(replay ? [replay.street, `pot ${replay.grossPot}`] : []),
        ]}
        precision={state.config.precision}
        onPrecision={(precision) => dispatch({ type: 'SET_PRECISION', precision })}
        mode={mode}
        onMode={onMode}
        showExamples={false}
        loadedExample={null}
        onLoadExample={() => {}}
        exampleError={null}
        onDismissExampleError={() => {}}
      />

      <SimSetupPanel
        config={state.config}
        open={setupOpen}
        hasHand={!!hand}
        onToggle={() => setSetupOpen((open) => !open)}
        onStart={(config) => {
          dispatch({ type: 'START_SESSION', config });
          setSetupOpen(false);
        }}
      />

      {hand && replay && (
        <>
          <SimToolbar state={state} dispatch={dispatch} onOpenSetup={() => setSetupOpen(true)} />
          {errors.length > 0 && (
            <div className="notice error" role="alert" data-output-id="sim.errors">
              {errors[0].message}
            </div>
          )}
          <div className="workspace sim-workspace">
            <div className="left-column">
              <SimTable
                hand={hand}
                replay={replay}
                activeSeatId={actor}
                showHands={state.showHands}
              />
              <SimHeroControls
                hand={hand}
                replay={replay}
                autoPlay={state.config.autoPlayHero}
                onAction={(choice) => dispatch({ type: 'APPLY_ACTION', choice })}
              />
            </div>
            <div className="right-column">
              {hand.result && (
                <SimResultPanel
                  hand={hand}
                  onReview={review}
                  onNext={() => dispatch({ type: 'NEXT_HAND' })}
                  onNewSession={() => setSetupOpen(true)}
                  showHands={state.showHands}
                />
              )}
              <SimActionLog hand={hand} replay={replay} />
            </div>
          </div>
        </>
      )}

      <SimHistoryPanel
        history={state.history}
        incognito={state.incognito}
        open={state.historyOpen}
        onClose={() => dispatch({ type: 'SET_HISTORY_OPEN', value: false })}
        onToggleIncognito={() => dispatch({ type: 'SET_INCOGNITO', value: !state.incognito })}
        onClear={() => {
          clearHistory();
          dispatch({ type: 'CLEAR_HISTORY' });
        }}
        onReview={(summary, reveal) => onReview(summary, reveal)}
      />

      <footer className="glossary" data-output-id="sim.footer">
        <strong>Watch the inference:</strong> opponents use the same range/equity engine as the
        analyzer. Difficulty controls how much of that information they use; style selects the
        profile frequencies. Review hidden to practise, or revealed to audit the AI.
      </footer>
    </main>
  );
}
