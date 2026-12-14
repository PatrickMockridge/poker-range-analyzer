import { useEffect, useMemo, useRef, useState, type Dispatch } from 'react';
import { conditionDrawHand, drawCompositionOf } from '../../engine/belief/conditioningDraw';
import {
  conditionVariantHand,
  type VariantBeliefNode,
} from '../../engine/belief/conditioningVariant';
import type { DrawBeliefNode } from '../../engine/belief/conditioningDraw';
import { DrawFeatureCache } from '../../engine/belief/drawFeatures';
import { OmahaFeatureCache } from '../../engine/belief/omahaFeatures';
import {
  omahaCompositionSampled,
  type OmahaComposition,
} from '../../engine/belief/omahaComposition';
import type { DrawComposition } from '../../engine/belief/conditioningDraw';
import { defaultProfile } from '../../engine/belief/policy';
import type { Card } from '../../engine/cards';
import { nextActorContext, replayHand } from '../../engine/hand/replay';
import { UsedCards } from '../../engine/sampling';
import { drawCoverage } from '../../engine/coverage/draw';
import { omahaCoverage } from '../../engine/coverage/omaha';
import type { CoverageResult } from '../../engine/coverage/types';
import { variantPresetAsRange, variantPresetById } from '../../engine/variant/presets';
import { variantSpec } from '../../engine/variant/registry';
import type { SparseBelief } from '../../engine/variant/types';
import { useEquityWorker } from '../../hooks/useEquityWorker';
import type { AnalyzerAction, AnalyzerState } from '../../state/analyzerReducer';
import { toHandState } from '../../state/analyzerReducer';
import type { VariantEquityResult } from '../../engine/equity/variantEquity';
import { HandSetupPanel } from './HandSetupPanel';
import { HeroHandPicker } from '../HeroHandPicker';
import { StreetBoardEditor } from './StreetBoardEditor';
import { VariantActionEntry, type AddedVariantAction } from './VariantActionEntry';
import { VariantActionTimeline } from './VariantActionTimeline';
import { VariantInspector } from './VariantInspector';
import { VariantSeatStrip, type SeatComposition } from './VariantSeatStrip';
import { AppHeader, type AppMode } from '../AppHeader';
import { LiveRegion } from '../LiveRegion';
import { SimReviewBanner } from '../sim/SimReviewBanner';
import type { ExampleLoader } from '../../examples/useExampleLoader';
import type { SimHandSummary } from '../../sim/types';

function boardCards(state: AnalyzerState): number[] {
  return [
    ...state.board.flop,
    ...(state.board.turn !== null ? [state.board.turn] : []),
    ...(state.board.river !== null ? [state.board.river] : []),
  ];
}

function toSeatComposition(
  variant: 'omaha-hilo' | 'five-card-draw',
  composition: OmahaComposition | DrawComposition,
): SeatComposition {
  if (variant === 'omaha-hilo') {
    const omaha = composition as OmahaComposition;
    return {
      value: omaha.highValue,
      medium: omaha.highMedium,
      draw: omaha.highDraw,
      air: omaha.highAir,
    };
  }
  const draw = composition as DrawComposition;
  return {
    value: draw.value,
    medium: draw.medium,
    draw: draw.draw,
    air: draw.air,
  };
}

/**
 * Omaha Hi-Lo and five-card draw analyzer.
 *
 * Design: mirrors `HoldemApp` with variant conditioning, sparse beliefs, and variant job
 * configs. The view is a projection of analyzer state and the job cells; worker resets follow
 * `scenarioNonce`.
 *
 * @spec L-PROJ, L-VARIANT, P-REIFY, P-GUARD
 * @control analyzer.replay-error, analyzer.glossary
 */
export function VariantApp({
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
  review: { hand: SimHandSummary; revealed: boolean } | null;
  onToggleReview: (revealed: boolean) => void;
  onExitReview: () => void;
}) {
  const spec = variantSpec(state.variant);
  const omahaCache = useMemo(() => new OmahaFeatureCache(), []);
  const drawCache = useMemo(() => new DrawFeatureCache(), []);
  const [liveMessage, setLiveMessage] = useState('');
  const equityWorker = useEquityWorker();
  const evWorker = useEquityWorker();
  const coverageWorker = useEquityWorker();
  const equityReset = equityWorker.reset;
  const evReset = evWorker.reset;
  const coverageReset = coverageWorker.reset;
  const lastNonceRef = useRef(state.scenarioNonce);

  useEffect(() => {
    if (lastNonceRef.current === state.scenarioNonce) return;
    lastNonceRef.current = state.scenarioNonce;
    equityReset();
    evReset();
    coverageReset();
  }, [state.scenarioNonce, equityReset, evReset, coverageReset]);

  const hand = useMemo(() => toHandState(state), [state]);
  const { replay, errors } = useMemo(() => replayHand(hand), [hand]);
  const next = nextActorContext(spec, replay, state.buttonSeatId);
  const profiles = useMemo(() => new Map(Object.entries(state.profiles)), [state.profiles]);

  const omahaConditioning = useMemo(() => {
    if (state.variant !== 'omaha-hilo' || replay.errors.length > 0) return null;
    return conditionVariantHand({
      hand,
      replay,
      profiles,
      featureCache: omahaCache,
      trust: state.trust,
    });
  }, [state.variant, hand, replay, profiles, omahaCache, state.trust]);

  const drawSamples =
    state.ui.precision === 'fast' ? 150 : state.ui.precision === 'precise' ? 1200 : 400;
  const drawConditioning = useMemo(() => {
    if (state.variant !== 'five-card-draw' || replay.errors.length > 0) return null;
    return conditionDrawHand({
      hand,
      replay,
      profiles,
      featureCache: drawCache,
      trust: state.trust,
      samplesPerDraw: drawSamples,
    });
  }, [state.variant, hand, replay, profiles, drawCache, state.trust, drawSamples]);

  const beliefs: SparseBelief[] = useMemo(() => {
    if (omahaConditioning) return omahaConditioning.seats.map((timeline) => timeline.current);
    if (drawConditioning) return drawConditioning.seats.map((timeline) => timeline.current);
    return state.seats.map(() => ({
      holeSize: spec.holeCards,
      comboIds: new Uint32Array(0),
      weights: new Float32Array(0),
    }));
  }, [omahaConditioning, drawConditioning, state.seats, spec.holeCards]);

  const boardRaw = boardCards(state);
  const board = [0, 3, 4, 5].includes(boardRaw.length) ? boardRaw : [];
  const seatCompositions: SeatComposition[] = useMemo(() => {
    if (state.variant === 'omaha-hilo') {
      return beliefs.map((belief) =>
        toSeatComposition('omaha-hilo', omahaCompositionSampled(belief, board, omahaCache)),
      );
    }
    return beliefs.map((belief) =>
      toSeatComposition('five-card-draw', drawCompositionOf(belief, drawCache)),
    );
  }, [beliefs, board, state.variant, omahaCache, drawCache]);

  const actionCompositions = useMemo(() => {
    const map = new Map<number, SeatComposition>();
    const timelines = omahaConditioning?.seats ?? drawConditioning?.seats ?? [];
    for (const timeline of timelines) {
      for (const node of timeline.nodes) {
        if (node.actionId === null) continue;
        map.set(
          node.actionId,
          toSeatComposition(
            state.variant === 'omaha-hilo' ? 'omaha-hilo' : 'five-card-draw',
            node.compositionAfter,
          ),
        );
      }
    }
    return map;
  }, [omahaConditioning, drawConditioning, state.variant]);

  const used = useMemo(() => {
    const cards = new Set<Card>(board);
    for (const seat of state.seats) {
      if (seat.fixedHand) for (const card of seat.fixedHand) cards.add(card);
      if (seat.revealedHand) for (const card of seat.revealedHand) cards.add(card);
    }
    for (const action of state.actions) {
      if (!action.draw) continue;
      for (const card of action.draw.discards ?? []) cards.add(card);
      for (const card of action.draw.replacements ?? []) cards.add(card);
    }
    return cards;
  }, [board, state.seats, state.actions]);

  const heroPostDraw = useMemo((): Card[] | null => {
    const starting = state.seats[0]?.fixedHand;
    if (!starting) return null;
    let hand: Card[] | null = null;
    for (const action of state.actions) {
      if (action.seatId !== 0 || action.kind !== 'draw') continue;
      const draw = action.draw;
      if (!draw?.discards || !draw.replacements) continue;
      const discards = draw.discards;
      const replacements = draw.replacements;
      const current: Card[] = hand ?? [...starting];
      const next: Card[] = current.filter((card) => !discards.includes(card));
      next.push(...replacements);
      hand = next;
    }
    return hand;
  }, [state.actions, state.seats]);

  const signature = useMemo(
    () =>
      JSON.stringify({
        variant: state.variant,
        betting: state.betting,
        fixedLimit: state.fixedLimit,
        actions: state.actions.map((action) => ({
          ...action,
          manualRange: action.manualRange ? Array.from(action.manualRange) : null,
        })),
        board: state.board,
        seats: state.seats.map((seat) => ({
          range: seat.startingRange,
          variantRange: seat.variantRange,
          fixed: seat.fixedHand,
          revealed: seat.revealedHand,
          profile: seat.profileId,
          stack: seat.stack,
        })),
        trust: state.trust,
        profiles: state.profiles,
      }),
    [state],
  );

  const selectedSeat = state.seats[state.ui.selectedSeatId];
  const timelines = omahaConditioning?.seats ?? drawConditioning?.seats ?? [];
  const timeline = timelines.find((entry) => entry.seatId === state.ui.selectedSeatId) ?? null;

  const coverageRun = coverageWorker.runCoverage;
  const coverageCancel = coverageWorker.cancel;
  const [coverageFallback, setCoverageFallback] = useState<CoverageResult | null>(null);
  const coverageWorkerResult = coverageWorker.state.result as CoverageResult | null;
  const coverageSignature = useMemo(() => {
    if (!selectedSeat || state.ui.tab !== 'coverage') return '';
    const belief = beliefs[selectedSeat.id];
    return JSON.stringify({
      variant: state.variant,
      nonce: state.scenarioNonce,
      board,
      comboIds: belief ? Array.from(belief.comboIds) : [],
      weights: belief ? Array.from(belief.weights) : [],
      dead: [...used],
    });
  }, [selectedSeat, state.ui.tab, state.variant, state.scenarioNonce, board, beliefs, used]);
  const coverageKeyRef = useRef('');
  useEffect(() => {
    if (!selectedSeat || state.ui.tab !== 'coverage' || coverageSignature === '') return;
    if (coverageKeyRef.current === coverageSignature) return;
    const belief = beliefs[selectedSeat.id];
    if (!belief) return;
    coverageKeyRef.current = coverageSignature;
    setCoverageFallback(null);
    coverageRun(
      {
        variant: state.variant,
        board,
        dead: [...used],
        sparse: {
          comboIds: Array.from(belief.comboIds),
          weights: Array.from(belief.weights),
          holeSize: belief.holeSize,
        },
        sampleLimit: 2000,
        trials: 1,
        seed: 0,
      },
      coverageSignature,
    );
  }, [
    selectedSeat,
    state.ui.tab,
    state.variant,
    state.scenarioNonce,
    board,
    used,
    beliefs,
    coverageSignature,
    coverageRun,
  ]);
  // The fallback keeps the Coverage tab usable when a worker is slow or unavailable. It runs
  // after a short grace period and uses a smaller deterministic sample.
  useEffect(() => {
    if (state.ui.tab !== 'coverage' || !selectedSeat) return;
    if (coverageFallback || coverageWorkerResult) return;
    if (coverageWorker.state.status !== 'running') return;
    const belief = beliefs[selectedSeat.id];
    if (!belief) return;
    const beliefCopy = {
      holeSize: belief.holeSize,
      comboIds: belief.comboIds.slice(),
      weights: belief.weights.slice(),
    };
    const boardCopy = board.slice();
    const dead = new UsedCards();
    for (const card of used) dead.add(card);
    const timer = window.setTimeout(() => {
      setCoverageFallback(
        state.variant === 'omaha-hilo'
          ? omahaCoverage(beliefCopy, boardCopy, dead, 500)
          : drawCoverage(beliefCopy, dead, 500),
      );
      coverageCancel();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [
    state.ui.tab,
    selectedSeat,
    beliefs,
    board,
    used,
    state.variant,
    coverageFallback,
    coverageWorkerResult,
    coverageWorker.state.status,
    coverageCancel,
  ]);
  const coverageResult = coverageWorkerResult ?? coverageFallback;
  const coverageStatus = coverageResult ? ('done' as const) : coverageWorker.state.status;
  const coverageProgress =
    coverageResult || !coverageWorker.state.progress
      ? null
      : {
          done: coverageWorker.state.progress.done,
          total: coverageWorker.state.progress.total,
        };
  const coverageError = coverageResult ? null : (coverageWorker.state.error?.message ?? null);
  const cancelCoverage = (): void => {
    setCoverageFallback(null);
    coverageCancel();
  };
  const node: VariantBeliefNode | DrawBeliefNode | null = timeline
    ? state.ui.selectedActionId === null
      ? (timeline.nodes[0] ?? null)
      : (timeline.nodes.find((entry) => entry.actionId === state.ui.selectedActionId) ??
        timeline.nodes[timeline.nodes.length - 1] ??
        null)
    : null;
  const action =
    state.ui.selectedActionId === null
      ? null
      : (state.actions.find((entry) => entry.id === state.ui.selectedActionId) ?? null);
  const profile = state.profiles[selectedSeat?.profileId ?? 'balanced'] ?? defaultProfile();

  const addAction = (added: AddedVariantAction): void => {
    dispatch({
      type: 'ADD_ACTION',
      street: added.street,
      seatId: added.seatId,
      kind: added.kind,
      amount: added.amount,
      raiseTo: added.raiseTo,
      source: added.source,
      presetId: added.presetId,
      draw: added.draw,
    });
    const seatLabel = state.seats[added.seatId]?.label ?? `Seat ${added.seatId}`;
    const actionText =
      added.kind === 'draw'
        ? (added.draw?.discardCount ?? 0) === 0
          ? 'Stand pat'
          : `Draw ${added.draw!.discardCount}`
        : added.kind;
    const provenance =
      added.draw?.replacementSource === 'exact'
        ? ' with exact replacements'
        : added.draw?.replacementSource === 'sampled'
          ? ' with sampled replacements'
          : '';
    setLiveMessage(`${seatLabel}: ${actionText}${provenance} recorded on ${added.street}.`);
  };

  const toCallLabel =
    next.seatId !== null
      ? `${state.seats[next.seatId]?.label} to act`
      : replay.handOver
        ? 'hand over'
        : `${next.street} closed`;

  const equities = useMemo(() => {
    const result = equityWorker.state.result as VariantEquityResult | null;
    if (!result || !('players' in result) || !Array.isArray(result.players)) return undefined;
    const map = new Map<number, number>();
    for (const player of result.players) map.set(player.id, player.equity);
    return state.seats.map((seat) => map.get(seat.id) ?? 0);
  }, [equityWorker.state.result, state.seats]);

  return (
    <main
      className="app analyzer-app"
      data-app-ready="true"
      data-app-mode="analyzer"
      data-loaded-example={state.loadedExample ?? ''}
    >
      <LiveRegion message={liveMessage} />
      <AppHeader
        subtitle={`${spec.label}: ranges are beliefs; every action updates them.`}
        badges={[
          spec.shortLabel,
          state.betting,
          next.street,
          `pot ${replay.grossPot}`,
          toCallLabel,
        ]}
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

      <VariantSeatStrip
        state={state}
        replay={replay}
        beliefs={beliefs}
        compositions={seatCompositions}
        equities={equities}
        onSelect={(seatId) => dispatch({ type: 'SELECT_SEAT', seatId })}
        onAdd={() => dispatch({ type: 'ADD_SEAT' })}
        onRemove={(seatId) => dispatch({ type: 'REMOVE_SEAT', seatId })}
      />

      <div className="workspace analyzer-workspace">
        <div className="right-column">
          {selectedSeat && (
            <VariantInspector
              state={state}
              replay={replay}
              seat={selectedSeat}
              action={action}
              node={node}
              profile={profile}
              beliefs={beliefs}
              signature={signature}
              equityJob={equityWorker.state}
              evJob={evWorker.state}
              onTab={(tab) => dispatch({ type: 'SET_TAB', tab })}
              onSetStartingRange={(seatId, range) =>
                dispatch({ type: 'SET_VARIANT_RANGE', seatId, range })
              }
              onApplyStartingPreset={(seatId, presetId) => {
                const preset = variantPresetById(presetId);
                if (preset) {
                  dispatch({
                    type: 'SET_VARIANT_RANGE',
                    seatId,
                    range: variantPresetAsRange(preset),
                    presetId,
                  });
                }
              }}
              onSetSource={(actionId, source, presetId) =>
                dispatch({ type: 'SET_ACTION_SOURCE', actionId, source, presetId })
              }
              onSetManualRange={(actionId, range) =>
                dispatch({ type: 'SET_ACTION_MANUAL_VARIANT_RANGE', actionId, range })
              }
              onPriorKind={(seatId, kind) => dispatch({ type: 'SET_PRIOR_KIND', seatId, kind })}
              onPriorRole={(seatId, role, vs) =>
                dispatch({ type: 'SET_PRIOR_ROLE', seatId, action: role, vs })
              }
              coverage={coverageResult}
              coverageStatus={coverageStatus}
              coverageProgress={coverageProgress}
              coverageError={coverageError}
              onCoverageMetric={(metric) => dispatch({ type: 'SET_COVERAGE_METRIC', metric })}
              onCoverageCancel={cancelCoverage}
              onProfileChange={(seatId, profileId) =>
                dispatch({ type: 'SET_PROFILE', seatId, profileId })
              }
              onProfileField={(profileId, bucket, field, value) =>
                dispatch({ type: 'SET_PROFILE_FIELD', profileId, bucket, field, value })
              }
              onTrust={(trust) => dispatch({ type: 'SET_TRUST', trust })}
              onRunEquity={(config) => equityWorker.runVariantEquity(config, signature)}
              onCancelEquity={equityWorker.cancel}
              onRunEv={(config) => evWorker.runVariantEv(config, signature)}
              onCancelEv={evWorker.cancel}
            />
          )}
        </div>
        <div className="left-column">
          <HeroHandPicker
            hand={state.seats[0].fixedHand}
            used={used}
            slots={spec.holeCards}
            postDrawHand={heroPostDraw}
            onChange={(hand) => dispatch({ type: 'SET_HERO_HAND', hand })}
          />
          {spec.boardCards > 0 && (
            <StreetBoardEditor
              board={state.board}
              used={used}
              onChange={(board) => dispatch({ type: 'SET_BOARD', board })}
            />
          )}
          <VariantActionTimeline
            state={state}
            replay={replay}
            compositions={actionCompositions}
            onSelectAction={(actionId) => dispatch({ type: 'SELECT_ACTION', actionId })}
            onTruncate={(actionId) => dispatch({ type: 'TRUNCATE_FROM', actionId })}
          />
          <VariantActionEntry state={state} replay={replay} onAdd={addAction} />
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
        selected profile.{' '}
        {spec.hiLo
          ? 'High and low halves split the pot; the 8-or-better low must use exactly two hole cards and three board cards. '
          : ''}
        {spec.hasDrawPhase
          ? 'The public draw count is part of the action line; hidden discards and replacements are sampled by the draw model. '
          : ''}
        A <em>profile</em> is an assumption, not GTO.
      </footer>
    </main>
  );
}
