import { useEffect, useMemo, useReducer, useRef, useState, type Dispatch } from 'react';
import { compositionOf } from './engine/belief/conditioning';
import { BoardFeatureCache } from './engine/belief/features';
import { defaultProfile } from './engine/belief/policy';
import type { Card } from './engine/cards';
import type { CoverageResult } from './engine/coverage/types';
import { replayHand } from './engine/hand/replay';
import { useEquityWorker } from './hooks/useEquityWorker';
import type { AnalyzerAction, AnalyzerState } from './state/analyzerReducer';
import { analyzerReducer, createInitialAnalyzerState, toHandState } from './state/analyzerReducer';
import {
  selectConditioning,
  selectCoverageLabel,
  selectCoverageNode,
  selectSelectedNode,
  selectSelectedTimeline,
} from './state/analyzerSelectors';
import { VariantApp } from './components/analyzer/VariantApp';
import { ActionEntry, type AddedAction } from './components/analyzer/ActionEntry';
import { ActionTimeline } from './components/analyzer/ActionTimeline';
import { AnalyzerSeatStrip } from './components/analyzer/AnalyzerSeatStrip';
import { HandSetupPanel } from './components/analyzer/HandSetupPanel';
import { Inspector } from './components/analyzer/Inspector';
import { StreetBoardEditor } from './components/analyzer/StreetBoardEditor';
import { HeroHandPicker } from './components/HeroHandPicker';
import { AppHeader, type AppMode } from './components/AppHeader';
import { SimReviewBanner } from './components/sim/SimReviewBanner';
import { SimulatorApp } from './components/sim/SimulatorApp';
import { compileScenario } from './examples/scenario';
import { useExampleLoader, type ExampleLoader } from './examples/useExampleLoader';
import { buildReviewScenario } from './sim/review';
import { simReducer } from './sim/reducer';
import { createInitialSimState, loadHistory } from './sim/session';
import type { SimAction, SimHandSummary, SimSession } from './sim/types';

interface ReviewState {
  hand: SimHandSummary;
  revealed: boolean;
}

function initialMode(): AppMode {
  if (typeof window === 'undefined') return 'analyzer';
  const params = new URLSearchParams(window.location.search);
  if (params.get('example')) return 'analyzer';
  return params.get('mode') === 'sim' ? 'simulator' : 'analyzer';
}

function replaceModeUrl(mode: AppMode): void {
  if (typeof window === 'undefined') return;
  try {
    const url = mode === 'simulator' ? '?mode=sim' : window.location.pathname;
    window.history.replaceState(null, '', url);
  } catch {
    // A blocked history update must not prevent mode changes.
  }
}

/**
 * Application shell: mode routing, analyzer/simulator reducers, example loading, and review.
 *
 * Design: `App` owns navigation (`mode`) and review context; domain state lives in the analyzer
 * and simulator reducers. The view is a projection of those reducers and the job cells; async
 * results only enter through dispatched actions (`P-REIFY`).
 *
 * @spec P-REIFY, L-LOAD, U-LOCAL
 * @control analyzer.replay-error, analyzer.glossary
 */
export default function App() {
  const [state, dispatch] = useReducer(analyzerReducer, undefined, createInitialAnalyzerState);
  const [mode, setMode] = useState<AppMode>(initialMode);
  const [review, setReview] = useState<ReviewState | null>(null);
  const [simState, simDispatch] = useReducer(
    (previous: SimSession, action: SimAction) => simReducer(previous, action),
    undefined,
    () => createInitialSimState(loadHistory()),
  );
  const exampleLoader = useExampleLoader(dispatch);

  const switchMode = (next: AppMode): void => {
    setMode(next);
    replaceModeUrl(next);
  };

  const loadExample = (id: string): boolean => {
    const loaded = exampleLoader.load(id);
    if (loaded) {
      setReview(null);
      setMode('analyzer');
    }
    return loaded;
  };

  const openReview = (hand: SimHandSummary, revealOpponents: boolean): void => {
    const definition = buildReviewScenario(hand, {
      revealOpponents,
      focusSeatId: hand.table.heroSeatId ?? undefined,
    });
    const compiled = compileScenario(definition);
    if (!compiled.state) {
      console.warn('Could not load simulated hand review', compiled.errors);
      return;
    }
    dispatch({
      type: 'LOAD_SCENARIO',
      scenarioId: definition.id,
      state: compiled.state,
    });
    setReview({ hand, revealed: revealOpponents });
    setMode('analyzer');
    if (typeof window !== 'undefined') {
      try {
        window.history.replaceState(null, '', window.location.pathname);
      } catch {
        // ignore
      }
    }
  };

  if (mode === 'simulator') {
    return (
      <SimulatorApp
        state={simState}
        dispatch={simDispatch}
        mode={mode}
        onMode={switchMode}
        onReview={openReview}
      />
    );
  }

  const exampleLoaderWithClear: ExampleLoader = { ...exampleLoader, load: loadExample };
  const reviewForApp = review;
  const toggleReview = (revealed: boolean): void => {
    if (reviewForApp) openReview(reviewForApp.hand, revealed);
  };
  const exitReview = (): void => switchMode('simulator');

  if (state.variant !== 'holdem') {
    return (
      <VariantApp
        state={state}
        dispatch={dispatch}
        exampleLoader={exampleLoaderWithClear}
        mode={mode}
        onMode={switchMode}
        review={reviewForApp}
        onToggleReview={toggleReview}
        onExitReview={exitReview}
      />
    );
  }
  return (
    <HoldemApp
      state={state}
      dispatch={dispatch}
      exampleLoader={exampleLoaderWithClear}
      mode={mode}
      onMode={switchMode}
      review={reviewForApp}
      onToggleReview={toggleReview}
      onExitReview={exitReview}
    />
  );
}

function HoldemApp({
  state,
  dispatch,
  exampleLoader,
  mode,
  onMode,
  review,
  onToggleReview,
  onExitReview,
}: {
  state: AnalyzerState;
  dispatch: Dispatch<AnalyzerAction>;
  exampleLoader: ExampleLoader;
  mode: AppMode;
  onMode: (mode: AppMode) => void;
  review: ReviewState | null;
  onToggleReview: (revealed: boolean) => void;
  onExitReview: () => void;
}) {
  const featureCache = useMemo(() => new BoardFeatureCache(), []);
  const equityWorker = useEquityWorker();
  const evWorker = useEquityWorker();
  const coverageWorker = useEquityWorker();
  const equityReset = equityWorker.reset;
  const evReset = evWorker.reset;
  const coverageReset = coverageWorker.reset;

  useEffect(() => {
    equityReset();
    evReset();
    coverageReset();
  }, [state.scenarioNonce, equityReset, evReset, coverageReset]);

  const hand = useMemo(() => toHandState(state), [state]);
  const { replay, errors } = useMemo(() => replayHand(hand), [hand]);
  const conditioning = useMemo(
    () => selectConditioning(state, replay, featureCache),
    [state, replay, featureCache],
  );

  const boardCards = useMemo(
    () => [
      ...state.board.flop,
      ...(state.board.turn !== null ? [state.board.turn] : []),
      ...(state.board.river !== null ? [state.board.river] : []),
    ],
    [state.board],
  );
  const features = useMemo(() => featureCache.get(boardCards), [featureCache, boardCards]);
  const compositions = useMemo(
    () => conditioning.seats.map((timeline) => compositionOf(timeline.current, features)),
    [conditioning, features],
  );

  const used = useMemo(() => {
    const cards = new Set<Card>(boardCards);
    for (const seat of state.seats) {
      if (seat.fixedHand) {
        cards.add(seat.fixedHand[0]);
        cards.add(seat.fixedHand[1]);
      }
      if (seat.revealedHand) {
        for (const card of seat.revealedHand) cards.add(card);
      }
    }
    return cards;
  }, [boardCards, state.seats]);

  const signature = useMemo(
    () =>
      JSON.stringify({
        actions: state.actions.map(({ range, ...action }) => ({
          ...action,
          range:
            range.kind === 'manual' && range.value.kind === 'holdem'
              ? {
                  kind: 'manual',
                  value: { kind: 'holdem', combos: Array.from(range.value.combos) },
                }
              : range,
        })),
        board: state.board,
        seats: hand.seats.map((seat, index) => ({
          range: Array.from(seat.startingRange),
          variantRange: seat.variantRange ?? null,
          prior: state.seats[index]?.prior,
          fixed: state.seats[index]?.fixedHand,
          revealed: state.seats[index]?.revealedHand,
          profile: seat.profileId,
          stack: seat.stack,
        })),
        trust: state.trust,
        profiles: state.profiles,
      }),
    [state, hand],
  );

  const seat = state.seats[state.ui.selectedSeatId];
  const timeline = selectSelectedTimeline(state, conditioning);
  const node = selectSelectedNode(state, conditioning);
  const selectedCoverageNode = selectCoverageNode(state, timeline);
  const coverageBelief =
    selectedCoverageNode?.posterior ?? timeline?.current ?? new Float32Array(1326);
  const coverageRangeLabel = selectCoverageLabel(state, timeline, seat?.label ?? 'Seat');
  const coverageRun = coverageWorker.runCoverage;
  const coverageSignature = useMemo(() => {
    if (!seat || state.ui.tab !== 'coverage') return '';
    return JSON.stringify({
      variant: state.variant,
      nonce: state.scenarioNonce,
      board: boardCards,
      belief: Array.from(coverageBelief),
      dead: [...used],
      self: seat.fixedHand ?? [],
      action: selectedCoverageNode?.actionId ?? null,
    });
  }, [
    seat,
    state.ui.tab,
    state.variant,
    state.scenarioNonce,
    boardCards,
    coverageBelief,
    used,
    selectedCoverageNode,
  ]);
  const coverageKeyRef = useRef('');
  useEffect(() => {
    if (!seat || state.ui.tab !== 'coverage' || coverageSignature === '') return;
    if (coverageKeyRef.current === coverageSignature) return;
    coverageKeyRef.current = coverageSignature;
    coverageRun(
      {
        variant: state.variant,
        board: boardCards,
        dead: [...used],
        selfCards: seat.fixedHand ?? [],
        belief: Array.from(coverageBelief),
        sampleLimit: 2000,
        trials: 1,
        seed: 0,
      },
      coverageSignature,
    );
  }, [
    seat,
    state.ui.tab,
    state.variant,
    boardCards,
    used,
    coverageBelief,
    coverageSignature,
    coverageRun,
  ]);
  const action =
    state.ui.selectedActionId === null
      ? null
      : (state.actions.find((entry) => entry.id === state.ui.selectedActionId) ?? null);
  const profile = state.profiles[seat?.profileId ?? 'balanced'] ?? defaultProfile();

  const addAction = (added: AddedAction): void => {
    dispatch({
      type: 'ADD_ACTION',
      street: added.street,
      seatId: added.seatId,
      kind: added.kind,
      amount: added.amount,
      raiseTo: added.raiseTo,
      range: added.range,
    });
  };

  const toCallLabel =
    replay.toAct !== null
      ? `${state.seats[replay.toAct]?.label} to act`
      : replay.roundClosed
        ? 'betting round closed'
        : '—';

  return (
    <main
      className="app analyzer-app"
      data-app-ready="true"
      data-app-mode="analyzer"
      data-loaded-example={state.loadedExample ?? ''}
    >
      <AppHeader
        subtitle="A range is a belief. Every action updates it."
        badges={[replay.street, `pot ${replay.grossPot}`, toCallLabel]}
        precision={state.ui.precision}
        onPrecision={(precision) => dispatch({ type: 'SET_PRECISION', precision })}
        seed={state.ui.seed}
        onSeed={(seed) => dispatch({ type: 'SET_SEED', seed })}
        mode={mode}
        onMode={onMode}
        loadedExample={state.loadedExample}
        onLoadExample={exampleLoader.load}
        exampleError={exampleLoader.error}
        onDismissExampleError={exampleLoader.dismiss}
      />
      {review && state.loadedExample === review.hand.id && (
        <SimReviewBanner
          hand={review.hand}
          revealed={review.revealed}
          onToggle={onToggleReview}
          onExit={onExitReview}
        />
      )}

      <HandSetupPanel
        state={state}
        replay={replay}
        onToggle={(open) => dispatch({ type: 'SET_SETUP_OPEN', open })}
        onAddSeat={() => dispatch({ type: 'ADD_SEAT' })}
        onRemoveSeat={(seatId) => dispatch({ type: 'REMOVE_SEAT', seatId })}
        onStack={(seatId, stack) => dispatch({ type: 'SET_STACK', seatId, stack })}
        onBlind={(field, value) => dispatch({ type: 'SET_BLIND', field, value })}
        onButton={(seatId) => dispatch({ type: 'SET_BUTTON', seatId })}
        onProfile={(seatId, profileId) => dispatch({ type: 'SET_PROFILE', seatId, profileId })}
        onEditStartingRange={(seatId) => dispatch({ type: 'SELECT_SEAT', seatId })}
        onClearActions={() => dispatch({ type: 'RESET_ACTIONS' })}
        onReset={() => dispatch({ type: 'RESET_HAND' })}
        onLoadSpot={(spot) => dispatch({ type: 'LOAD_SPOT', state: spot })}
        onVariant={(variant) => dispatch({ type: 'SET_VARIANT', variant })}
        onBetting={(betting) => dispatch({ type: 'SET_BETTING_STRUCTURE', betting })}
        onFixedLimit={(field, value) =>
          dispatch({ type: 'SET_FIXED_LIMIT', fixedLimit: { [field]: value } })
        }
      />

      <AnalyzerSeatStrip
        state={state}
        replay={replay}
        conditioning={conditioning}
        compositions={compositions}
        onSelect={(seatId) => dispatch({ type: 'SELECT_SEAT', seatId })}
        onAdd={() => dispatch({ type: 'ADD_SEAT' })}
        onRemove={(seatId) => dispatch({ type: 'REMOVE_SEAT', seatId })}
      />

      <div className="workspace analyzer-workspace">
        <div className="left-column">
          <HeroHandPicker
            hand={state.seats[0].fixedHand}
            used={used}
            onChange={(hand) => dispatch({ type: 'SET_HERO_HAND', hand })}
          />
          <StreetBoardEditor
            board={state.board}
            used={used}
            onChange={(board) => dispatch({ type: 'SET_BOARD', board })}
          />
          <ActionTimeline
            state={state}
            replay={replay}
            conditioning={conditioning}
            onSelectAction={(actionId) => dispatch({ type: 'SELECT_ACTION', actionId })}
            onTruncate={(actionId) => dispatch({ type: 'TRUNCATE_FROM', actionId })}
          />
          <ActionEntry state={state} replay={replay} onAdd={addAction} />
        </div>

        <div className="right-column">
          {seat && (
            <Inspector
              state={state}
              replay={replay}
              conditioning={conditioning}
              seat={seat}
              action={action}
              node={node}
              timeline={timeline}
              profile={profile}
              signature={signature}
              equityJob={equityWorker.state}
              evJob={evWorker.state}
              onTab={(tab) => dispatch({ type: 'SET_TAB', tab })}
              onBrush={(brush) => dispatch({ type: 'SET_BRUSH', brush })}
              onGridMode={(mode) => dispatch({ type: 'SET_GRID_MODE', mode })}
              onPaintStarting={(seatId, classIds, weight) =>
                dispatch({ type: 'PAINT_STARTING', seatId, classIds, weight })
              }
              onImportStarting={(seatId, weights) =>
                dispatch({ type: 'SET_STARTING_RANGE', seatId, weights })
              }
              onApplyStartingPreset={(seatId, presetId) =>
                dispatch({ type: 'SET_PRIOR_CHART', seatId, chartId: presetId })
              }
              onSetRange={(actionId, range) =>
                dispatch({ type: 'SET_ACTION_RANGE', actionId, range })
              }
              onPaintManual={(actionId, classIds, weight) =>
                dispatch({ type: 'PAINT_MANUAL', actionId, classIds, weight })
              }
              onPriorKind={(seatId, basis) => dispatch({ type: 'SET_PRIOR_BASIS', seatId, basis })}
              onPriorRole={(seatId, role, vs) =>
                dispatch({ type: 'SET_PRIOR_ROLE', seatId, action: role, vs })
              }
              onDisplayMode={(mode) => dispatch({ type: 'SET_RANGE_DISPLAY_MODE', mode })}
              coverage={coverageWorker.state.result as CoverageResult | null}
              coverageRangeLabel={coverageRangeLabel}
              coverageStatus={coverageWorker.state.status}
              coverageProgress={
                coverageWorker.state.progress
                  ? {
                      done: coverageWorker.state.progress.done,
                      total: coverageWorker.state.progress.total,
                    }
                  : null
              }
              coverageError={coverageWorker.state.error?.message ?? null}
              onCoverageMetric={(metric) => dispatch({ type: 'SET_COVERAGE_METRIC', metric })}
              onCoverageCancel={coverageWorker.cancel}
              onProfileField={(profileId, bucket, field, value) =>
                dispatch({ type: 'SET_PROFILE_FIELD', profileId, bucket, field, value })
              }
              onTrust={(trust) => dispatch({ type: 'SET_TRUST', trust })}
              onRunEquity={(config) => equityWorker.runSidePotEquity(config, signature)}
              onCancelEquity={equityWorker.cancel}
              onRunEv={(config) => evWorker.runEv(config, signature)}
              onCancelEv={evWorker.cancel}
            />
          )}
        </div>
      </div>

      {errors.length > 0 && (
        <p className="muted small footer-note" data-output-id="analyzer.replay-error">
          Replay validation: {errors[0].code} — {errors[0].message}
        </p>
      )}
      <footer className="glossary" data-output-id="analyzer.glossary">
        <strong>Plain terms:</strong> a <em>range</em> is the set of hands a player can hold, with a
        weight for each. A <em>posterior</em> is the range after the recorded action under the
        selected betting profile. A <em>profile</em> says how often that player bets, checks, calls,
        raises, or folds each kind of hand — it is an assumption, not GTO.
      </footer>
    </main>
  );
}
