import {
  conditionHand,
  type BeliefNode,
  type ConditioningResult,
  type SeatBeliefTimeline,
} from '../engine/belief/conditioning';
import { BoardFeatureCache } from '../engine/belief/features';
import { replayHand } from '../engine/hand/replay';
import type { ReplayResult } from '../engine/hand/types';
import type { AnalyzerState } from './analyzerReducer';
import { toHandState } from './analyzerReducer';

export function selectReplay(state: AnalyzerState): ReplayResult {
  return replayHand(toHandState(state));
}

export function selectConditioning(
  state: AnalyzerState,
  replay: ReplayResult['replay'],
  featureCache: BoardFeatureCache,
): ConditioningResult {
  return conditionHand({
    hand: toHandState(state),
    replay,
    profiles: new Map(Object.entries(state.profiles)),
    featureCache,
    trust: state.trust,
  });
}

export function selectTimeline(
  conditioning: ConditioningResult,
  seatId: number,
): SeatBeliefTimeline | null {
  return conditioning.seats.find((timeline) => timeline.seatId === seatId) ?? null;
}

export function selectSelectedTimeline(
  state: AnalyzerState,
  conditioning: ConditioningResult,
): SeatBeliefTimeline | null {
  return selectTimeline(conditioning, state.ui.selectedSeatId);
}

export function selectSelectedNode(
  state: AnalyzerState,
  conditioning: ConditioningResult,
): BeliefNode | null {
  const timeline = selectSelectedTimeline(state, conditioning);
  if (!timeline) return null;
  if (state.ui.selectedActionId === null) return timeline.nodes[0] ?? null;
  return (
    timeline.nodes.find((node) => node.actionId === state.ui.selectedActionId) ??
    timeline.nodes[timeline.nodes.length - 1] ??
    null
  );
}
