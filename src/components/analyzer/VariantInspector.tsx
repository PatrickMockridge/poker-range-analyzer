import type { Bucket } from '../../engine/belief/buckets';
import type { DrawBeliefNode } from '../../engine/belief/conditioningDraw';
import type { VariantBeliefNode } from '../../engine/belief/conditioningVariant';
import type { PolicyProfile } from '../../engine/belief/policy';
import type { ActionRecord, RangeSource, Replay } from '../../engine/hand/types';
import type { VariantRange } from '../../engine/variant/types';
import type { WorkerJobState } from '../../hooks/useEquityWorker';
import type { AnalyzerSeatState, AnalyzerState, AnalyzerTab } from '../../state/analyzerReducer';
import type {
  SerializedVariantEquityConfig,
  SerializedVariantEvConfig,
} from '../../workers/protocol';
import { PolicyEditor } from './PolicyEditor';
import { PotBreakdownPanel } from './PotBreakdownPanel';
import { VariantCompositionPanel } from './VariantCompositionPanel';
import { VariantEquityPanel } from './VariantEquityPanel';
import { VariantEvPanel } from './VariantEvPanel';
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
];

/**
 * Variant inspector with the same six tabs as the Hold'em inspector.
 *
 * Design: the tab is analyzer UI state; panels are pure projections of the selected seat/node
 * and the relevant job cells.
 *
 * @spec U-CONTROL, U-DISPATCH, L-UI
 * @control variant.inspector.tab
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
  onSetClassWeight,
  onApplyStartingPreset,
  onSetSource,
  onSetManualRange,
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
  onSetClassWeight: (seatId: number, classKey: string, weight: number) => void;
  onApplyStartingPreset: (seatId: number, presetId: string) => void;
  onSetSource: (actionId: number, source: RangeSource, presetId?: string) => void;
  onSetManualRange: (actionId: number, range: VariantRange | undefined) => void;
  onProfileChange: (seatId: number, profileId: string) => void;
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
  return (
    <section className="panel inspector">
      <div className="tabs" role="tablist" aria-label="Inspector tabs">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={state.ui.tab === tab.id}
            className={`tab${state.ui.tab === tab.id ? ' active' : ''}`}
            data-control-id="variant.inspector.tab"
            data-tab={tab.id}
            onClick={() => onTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="tab-body">
        {state.ui.tab === 'range' && (
          <VariantRangePanel
            state={state}
            seat={seat}
            action={action}
            node={node}
            onSetStartingRange={onSetStartingRange}
            onSetClassWeight={onSetClassWeight}
            onApplyPreset={onApplyStartingPreset}
            onSetSource={onSetSource}
            onSetManualRange={onSetManualRange}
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
            onProfileChange={onProfileChange}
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
      </div>
    </section>
  );
}
