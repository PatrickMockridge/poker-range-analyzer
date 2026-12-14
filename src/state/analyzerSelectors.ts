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

/**
 * Replay the analyzer's current action line.
 *
 * Design: a pure projection over the hand state derived from `state`; no caches or clocks are
 * read, so callers may memoize on state identity.
 *
 * @spec L-PROJ, L-DET
 */
export function selectReplay(state: AnalyzerState): ReplayResult {
  return replayHand(toHandState(state));
}

/**
 * Condition every seat's starting range on the recorded actions.
 *
 * Design: a pure projection over state, replay, and the caller-owned feature cache; the returned
 * timelines are read-only and must not be mutated.
 *
 * @spec L-PROJ, L-DET
 */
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

/**
 * Find one seat's belief timeline, or null when it does not exist.
 *
 * Design: a pure, read-only lookup over a conditioning result; no ambient input is consulted.
 *
 * @spec L-PROJ, L-DET
 */
export function selectTimeline(
  conditioning: ConditioningResult,
  seatId: number,
): SeatBeliefTimeline | null {
  return conditioning.seats.find((timeline) => timeline.seatId === seatId) ?? null;
}

/**
 * Return the timeline for the UI's selected seat.
 *
 * Design: a pure projection combining selection state with conditioning output; it holds no
 * state of its own.
 *
 * @spec L-PROJ, L-DET
 */
export function selectSelectedTimeline(
  state: AnalyzerState,
  conditioning: ConditioningResult,
): SeatBeliefTimeline | null {
  return selectTimeline(conditioning, state.ui.selectedSeatId);
}

/**
 * Return exactly the node for the selected action, or null when none is selected.
 *
 * Design: coverage must match the node the user selected, not the inspector's fallback node.
 *
 * @spec L-PROJ, U-COVERAGE, L-DET
 */
export function selectCoverageNode<T extends { actionId: number | null }>(
  state: AnalyzerState,
  timeline: { nodes: readonly T[] } | null,
): T | null {
  if (!timeline || state.ui.selectedActionId === null) return null;
  return timeline.nodes.find((node) => node.actionId === state.ui.selectedActionId) ?? null;
}

/**
 * Describe which range coverage is computed for: the selected action or the current range.
 *
 * Design: one label selector shared by the Hold'em and variant coverage panels so both name
 * the same selected node or fallback consistently.
 *
 * @spec L-PROJ, U-COVERAGE, L-DET
 */
export function selectCoverageLabel<T extends { actionId: number | null }>(
  state: AnalyzerState,
  timeline: { nodes: readonly T[] } | null,
  seatLabel: string,
): string {
  const node = selectCoverageNode(state, timeline);
  return node ? `${seatLabel} · after action #${node.actionId}` : `${seatLabel} · current range`;
}

/**
 * Return the belief node for the selected action, falling back to the first or last node.
 *
 * Design: a pure projection whose fallback order keeps the inspector populated even when the
 * selected action id no longer exists in the timeline.
 *
 * @spec L-PROJ, L-DET
 */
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
