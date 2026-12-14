import { useMemo, useRef, type KeyboardEvent } from 'react';
import type { Bucket } from '../../engine/belief/buckets';
import type { DrawBeliefNode } from '../../engine/belief/conditioningDraw';
import type { VariantBeliefNode } from '../../engine/belief/conditioningVariant';
import type { PolicyProfile } from '../../engine/belief/policy';
import { nextActorContext } from '../../engine/hand/replay';
import type { CoverageResult } from '../../engine/coverage/types';
import type { ActionRangeState, ActionRecord, Position, Replay } from '../../engine/hand/types';
import { variantSpec } from '../../engine/variant/registry';
import type { VariantRange } from '../../engine/variant/types';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import type {
  AnalyzerSeatState,
  AnalyzerState,
  AnalyzerTab,
  CoverageMetric,
} from '../../state/analyzerReducer';
import { resolvePriorRange } from '../../state/rangeDefaults';
import type {
  SerializedVariantEquityConfig,
  SerializedVariantEvConfig,
} from '../../workers/protocol';
import { PolicyEditor } from './PolicyEditor';
import { PotBreakdownPanel } from './PotBreakdownPanel';
import { VariantCompositionPanel } from './VariantCompositionPanel';
import { VariantEquityPanel } from './VariantEquityPanel';
import { VariantEvPanel } from './VariantEvPanel';
import { CoveragePanel } from './CoveragePanel';
import { VariantRangePanel } from './VariantRangePanel';
import type { SparseBelief } from '../../engine/variant/types';

type AnyNode = VariantBeliefNode | DrawBeliefNode;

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
  coverage: 'Which cards improve this range?',
};

const tabId = (tab: AnalyzerTab): string => `variant-inspector-tab-${tab}`;
const panelId = (tab: AnalyzerTab): string => `variant-inspector-panel-${tab}`;

/**
 * Variant inspector with the same six tabs as the Hold'em inspector.
 *
 * Design: the tab is analyzer UI state; panels are pure projections of the selected seat/node
 * and the relevant job cells.
 *
 * @spec U-CONTROL, U-DISPATCH, L-UI
 * @control variant.inspector.tab, variant.inspector.question, variant.inspector.next-actor
 */
export function VariantInspector({
  state,
  replay,
  seat,
  action,
  node,
  profile,
  beliefs,
  signature,
  equityJob,
  evJob,
  onTab,
  onSetStartingRange,
  onApplyStartingPreset,
  onSetRange,
  onPriorKind,
  onPriorRole,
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
  seat: AnalyzerSeatState;
  action: ActionRecord | null;
  node: AnyNode | null;
  profile: PolicyProfile;
  beliefs: SparseBelief[];
  signature: string;
  equityJob: WorkerJobState;
  evJob: WorkerJobState;
  onTab: (tab: AnalyzerTab) => void;
  onSetStartingRange: (seatId: number, range: VariantRange) => void;
  onApplyStartingPreset: (seatId: number, presetId: string) => void;
  onSetRange: (actionId: number, range: ActionRangeState) => void;
  onPriorKind: (seatId: number, basis: 'model' | 'chart' | 'manual') => void;
  onPriorRole: (seatId: number, action: 'open' | 'defend' | '3bet', vs?: Position) => void;
  coverage: CoverageResult | null;
  coverageRangeLabel?: string;
  coverageStatus: 'idle' | 'running' | 'done' | 'error' | 'cancelled';
  coverageProgress: { done: number; total: number } | null;
  coverageError: string | null;
  onCoverageMetric: (metric: CoverageMetric) => void;
  onCoverageCancel: () => void;
  onProfileField: (
    profileId: string,
    bucket: Bucket,
    field: 'bet' | 'fold' | 'call' | 'raise',
    value: number,
  ) => void;
  onTrust: (trust: number) => void;
  onRunEquity: (config: SerializedVariantEquityConfig) => void;
  onCancelEquity: () => void;
  onRunEv: (config: SerializedVariantEvConfig) => void;
  onCancelEv: () => void;
}) {
  const next = nextActorContext(variantSpec(state.variant), replay, state.buttonSeatId);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const position = replay.seats[seat.id]?.position ?? 'BTN';
  const variantRange = useMemo(() => {
    const value = resolvePriorRange({
      variant: state.variant,
      prior: seat.prior,
      position,
      stack: seat.stack,
      bigBlind: state.bigBlind,
    });
    return value.variant === 'holdem' ? null : value.range;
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
    <section className="panel inspector">
      <div className="tabs" role="tablist" aria-label="Inspector tabs">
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
            className={`tab${state.ui.tab === tab.id ? ' active' : ''}`}
            data-control-id="variant.inspector.tab"
            data-tab={tab.id}
            onClick={() => onTab(tab.id)}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div
        className="tab-body"
        role="tabpanel"
        id={panelId(state.ui.tab)}
        aria-labelledby={tabId(state.ui.tab)}
      >
        <p className="tab-question" data-output-id="variant.inspector.question">
          {TAB_QUESTIONS[state.ui.tab]}
        </p>
        {state.ui.tab === 'range' && next.seatId !== null && next.seatId !== seat.id && (
          <p className="notice small" data-output-id="variant.inspector.next-actor">
            Next action: {state.seats[next.seatId]?.label ?? `Seat ${next.seatId}`}. The range below
            is for {seat.label}.
          </p>
        )}
        {state.ui.tab === 'range' && (
          <VariantRangePanel
            state={state}
            seat={seat}
            variantRange={variantRange}
            action={action}
            node={node}
            onSetStartingRange={onSetStartingRange}
            onApplyPreset={onApplyStartingPreset}
            onSetRange={onSetRange}
            position={position}
            bigBlind={state.bigBlind}
            onPriorKind={onPriorKind}
            onPriorRole={onPriorRole}
          />
        )}
        {state.ui.tab === 'composition' && (
          <VariantCompositionPanel
            variant={state.variant}
            node={node}
            profileLabel={profile.label}
            trust={state.trust}
          />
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
          <VariantEquityPanel
            state={state}
            replay={replay}
            beliefs={beliefs}
            signature={signature}
            jobState={equityJob}
            onRun={onRunEquity}
            onCancel={onCancelEquity}
          />
        )}
        {state.ui.tab === 'ev' && (
          <VariantEvPanel
            state={state}
            replay={replay}
            beliefs={beliefs}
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
