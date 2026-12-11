import type { Bucket } from '../../engine/belief/buckets';
import type {
  BeliefNode,
  ConditioningResult,
  SeatBeliefTimeline,
} from '../../engine/belief/conditioning';
import type { PolicyProfile } from '../../engine/belief/policy';
import type { ActionRecord, RangeSource, Replay } from '../../engine/hand/types';
import type { RangeWeights } from '../../engine/range';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import type {
  AnalyzerSeatState,
  AnalyzerState,
  AnalyzerTab,
  GridMode,
} from '../../state/analyzerReducer';
import type { SerializedEvConfig, SerializedSidePotConfig } from '../../workers/protocol';
import { CompositionPanel } from './CompositionPanel';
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
];

/**
 * Right-hand inspector with six tabs.
 *
 * Design: the selected tab is analyzer UI state; each tab renders a pure projection of the
 * selected seat/node plus the relevant job cell. The panel owns no state.
 *
 * @spec U-CONTROL, U-DISPATCH, L-UI
 * @control analyzer.inspector.tab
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
  onSetSource,
  onPaintManual,
  onProfileChange,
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
  onSetSource: (
    actionId: number,
    source: RangeSource,
    presetId?: string,
    manualRange?: Float32Array,
  ) => void;
  onPaintManual: (actionId: number, classIds: number[], weight: number) => void;
  onProfileChange: (seatId: number, profileId: string) => void;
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
  return (
    <section className="panel inspector-panel">
      <div className="tabs" role="tablist" aria-label="Analysis">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={state.ui.tab === tab.id}
            className={state.ui.tab === tab.id ? 'active' : ''}
            data-control-id="analyzer.inspector.tab"
            data-tab={tab.id}
            onClick={() => onTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="inspector-body">
        {state.ui.tab === 'range' && (
          <RangeInspector
            seat={seat}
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
            onSetSource={onSetSource}
            onPaintManual={onPaintManual}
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
            onProfileChange={onProfileChange}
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
      </div>
    </section>
  );
}
