import { useMemo, useRef, type KeyboardEvent } from 'react';
import type { Bucket } from '../../engine/belief/buckets';
import type {
  BeliefNode,
  ConditioningResult,
  SeatBeliefTimeline,
} from '../../engine/belief/conditioning';
import type { PolicyProfile } from '../../engine/belief/policy';
import type { ActionRangeState, ActionRecord, Position, Replay } from '../../engine/hand/types';
import { emptyRange, type RangeWeights } from '../../engine/range';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import type {
  AnalyzerSeatState,
  AnalyzerState,
  AnalyzerTab,
  GridMode,
  RangeDisplayMode,
} from '../../state/analyzerReducer';
import type { SerializedEvConfig, SerializedSidePotConfig } from '../../workers/protocol';
import { resolvePriorRange } from '../../state/rangeDefaults';
import type { CoverageResult } from '../../engine/coverage/types';
import { CompositionPanel } from './CompositionPanel';
import { CoveragePanel } from './CoveragePanel';
import { EquityPanel } from './EquityPanel';
import { EvPanel } from './EvPanel';
import { PolicyEditor } from './PolicyEditor';
import { PotBreakdownPanel } from './PotBreakdownPanel';
import { RangeInspector } from './RangeInspector';

const TABS: Array<{ id: AnalyzerTab; label: string }> = [
  { id: 'range', label: 'Range' },
  { id: 'composition', label: 'Composition' },
  { id: 'policy', label: 'Profile' },
  { id: 'equity', label: 'Equity' },
  { id: 'ev', label: 'EV' },
  { id: 'pots', label: 'Pots' },
  { id: 'coverage', label: 'Coverage' },
];

const TAB_QUESTIONS: Record<AnalyzerTab, string> = {
  range: 'What hands can this player hold now?',
  composition: 'How much is value, medium, draw, or air?',
  policy: 'What frequencies and trust produced this range?',
  equity: 'How often does each player win, and how is the pot split?',
  ev: 'What is each legal action worth on this street?',
  pots: 'Where did the chips go?',
  coverage: 'How does this range connect with the next card?',
};

const tabId = (tab: AnalyzerTab): string => `inspector-tab-${tab}`;
const panelId = (tab: AnalyzerTab): string => `inspector-panel-${tab}`;

/**
 * Right-hand inspector with six tabs.
 *
 * Design: the selected tab is analyzer UI state; each tab renders a pure projection of the
 * selected seat/node plus the relevant job cell. The panel owns no state.
 *
 * @spec U-CONTROL, U-DISPATCH, L-UI
 * @control analyzer.inspector.tab, analyzer.inspector.question
 */
export function Inspector({
  state,
  replay,
  conditioning,
  seat,
  action,
  node,
  timeline,
  profile,
  signature,
  equityJob,
  evJob,
  onTab,
  onBrush,
  onGridMode,
  onPaintStarting,
  onImportStarting,
  onApplyStartingPreset,
  onSetRange,
  onPaintManual,
  onPriorKind,
  onPriorRole,
  onDisplayMode,
  coverage,
  coverageRangeLabel,
  coverageStatus,
  coverageProgress,
  coverageError,
  onCoverageMetric,
  onCoverageCancel,
  onProfileField,
  onTrust,
  onRunEquity,
  onCancelEquity,
  onRunEv,
  onCancelEv,
}: {
  state: AnalyzerState;
  replay: Replay;
  conditioning: ConditioningResult;
  seat: AnalyzerSeatState;
  action: ActionRecord | null;
  node: BeliefNode | null;
  timeline: SeatBeliefTimeline | null;
  profile: PolicyProfile;
  signature: string;
  equityJob: WorkerJobState;
  evJob: WorkerJobState;
  onTab: (tab: AnalyzerTab) => void;
  onBrush: (weight: number) => void;
  onGridMode: (mode: GridMode) => void;
  onPaintStarting: (seatId: number, classIds: number[], weight: number) => void;
  onImportStarting: (seatId: number, weights: RangeWeights) => void;
  onApplyStartingPreset: (seatId: number, presetId: string) => void;
  onSetRange: (actionId: number, range: ActionRangeState) => void;
  onPaintManual: (actionId: number, classIds: number[], weight: number) => void;
  onPriorKind: (seatId: number, basis: 'model' | 'chart' | 'manual') => void;
  onPriorRole: (seatId: number, action: 'open' | 'defend' | '3bet', vs?: Position) => void;
  onDisplayMode: (mode: RangeDisplayMode) => void;
  coverage: CoverageResult | null;
  coverageRangeLabel?: string;
  coverageStatus: 'idle' | 'running' | 'done' | 'error' | 'cancelled';
  coverageProgress: { done: number; total: number } | null;
  coverageError: string | null;
  onCoverageMetric: (
    metric: 'improve' | 'strong' | 'pairPlus' | 'draw' | 'twoWay' | 'lowMade',
  ) => void;
  onCoverageCancel: () => void;
  onProfileField: (
    profileId: string,
    bucket: Bucket,
    field: 'bet' | 'fold' | 'call' | 'raise',
    value: number,
  ) => void;
  onTrust: (trust: number) => void;
  onRunEquity: (config: SerializedSidePotConfig) => void;
  onCancelEquity: () => void;
  onRunEv: (config: SerializedEvConfig) => void;
  onCancelEv: () => void;
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const position = replay.seats[seat.id]?.position ?? 'BTN';
  const startingRange = useMemo(() => {
    const value = resolvePriorRange({
      variant: state.variant,
      prior: seat.prior,
      position,
      stack: seat.stack,
      bigBlind: state.bigBlind,
    });
    return value.variant === 'holdem' ? value.weights : emptyRange();
  }, [state.variant, seat.prior, seat.stack, position, state.bigBlind]);
  const tabRef =
    (index: number) =>
    (node: HTMLButtonElement | null): void => {
      tabRefs.current[index] = node;
    };

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    let next: number | null = null;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    if (next === null) return;
    event.preventDefault();
    const target = TABS[next]!;
    onTab(target.id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section className="panel inspector-panel">
      <div className="tabs" role="tablist" aria-label="Analysis">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={tabRef(index)}
            id={tabId(tab.id)}
            type="button"
            role="tab"
            aria-selected={state.ui.tab === tab.id}
            aria-controls={panelId(tab.id)}
            tabIndex={state.ui.tab === tab.id ? 0 : -1}
            className={state.ui.tab === tab.id ? 'active' : ''}
            data-control-id="analyzer.inspector.tab"
            data-tab={tab.id}
            onClick={() => onTab(tab.id)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        className="inspector-body"
        role="tabpanel"
        id={panelId(state.ui.tab)}
        aria-labelledby={tabId(state.ui.tab)}
      >
        <p className="tab-question" data-output-id="analyzer.inspector.question">
          {TAB_QUESTIONS[state.ui.tab]}
        </p>
        {state.ui.tab === 'range' && (
          <RangeInspector
            seat={seat}
            startingRange={startingRange}
            action={action}
            node={node}
            timeline={timeline}
            gridMode={state.ui.gridMode}
            brush={state.brush}
            onBrush={onBrush}
            onGridMode={onGridMode}
            onPaintStarting={onPaintStarting}
            onImportStarting={onImportStarting}
            onApplyStartingPreset={onApplyStartingPreset}
            onSetRange={onSetRange}
            onPaintManual={onPaintManual}
            variant={state.variant}
            position={position}
            bigBlind={state.bigBlind}
            displayMode={state.ui.rangeDisplayMode}
            onPriorKind={onPriorKind}
            onPriorRole={onPriorRole}
            onDisplayMode={onDisplayMode}
          />
        )}
        {state.ui.tab === 'composition' && (
          <CompositionPanel node={node} profile={profile} trust={state.trust} />
        )}
        {state.ui.tab === 'policy' && (
          <PolicyEditor
            state={state}
            seat={seat}
            profile={profile}
            onProfileField={onProfileField}
            onTrust={onTrust}
          />
        )}
        {state.ui.tab === 'equity' && (
          <EquityPanel
            state={state}
            replay={replay}
            conditioning={conditioning}
            signature={signature}
            jobState={equityJob}
            onRun={onRunEquity}
            onCancel={onCancelEquity}
          />
        )}
        {state.ui.tab === 'ev' && (
          <EvPanel
            state={state}
            replay={replay}
            conditioning={conditioning}
            signature={signature}
            jobState={evJob}
            onRun={onRunEv}
            onCancel={onCancelEv}
          />
        )}
        {state.ui.tab === 'pots' && <PotBreakdownPanel state={state} replay={replay} />}
        {state.ui.tab === 'coverage' && (
          <CoveragePanel
            variant={state.variant}
            coverage={coverage}
            status={coverageStatus}
            progress={coverageProgress}
            error={coverageError}
            metric={state.ui.coverageMetric}
            onMetric={onCoverageMetric}
            onCancel={onCoverageCancel}
            rangeLabel={coverageRangeLabel ?? `${seat.label} · current range`}
          />
        )}
      </div>
    </section>
  );
}
