import type { ActionKind, RangeSource, Street } from '../engine/hand/types';
import type { BettingStructure, FixedLimitConfig, VariantId } from '../engine/variant/types';
import type { AnalyzerTab, Precision } from '../state/analyzerReducer';

/**
 * A book example is a small, validated scenario definition. The app loads only
 * bundled ids; arbitrary analyzer state is never serialized into a URL.
 */
export interface ScenarioSeat {
  label?: string;
  stack: number;
  /** Built-in profile id: balanced, tight, lag, passive, station, bluffy. */
  profileId: string;
  /** Hold'em class notation or Omaha/draw variant notation. */
  range: string;
  /** Exact hole cards, space-separated, e.g. "As Ks". */
  holeCards?: string;
  /**
   * Display-only cards for a simulated-hand review. They are shown in the seat
   * strip but deliberately not pinned into the belief engine.
   */
  revealedHoleCards?: string;
}

export interface ScenarioDraw {
  discardCount: number;
  /** Exact cards to discard, space-separated. */
  discards?: string;
  /** Exact replacement cards, space-separated. */
  replacements?: string;
}

export interface ScenarioAction {
  street: Street;
  seatId: number;
  kind: ActionKind;
  /** Chips added for bet/call; ignored for raise. */
  amount?: number;
  /** Total street commitment after a raise. */
  raiseTo?: number;
  /** v1 supports the same carry/model sources as the action entry. */
  source?: Extract<RangeSource, 'carry' | 'model'>;
  draw?: ScenarioDraw;
}

export interface ScenarioBoard {
  /** Exactly three cards when present. */
  flop?: string;
  turn?: string;
  river?: string;
}

export interface ScenarioFocus {
  seatId?: number;
  /** 1-based index into actions. */
  actionIndex?: number;
  tab?: AnalyzerTab;
  gridMode?: 'prior' | 'posterior';
  setupOpen?: boolean;
}

export interface ScenarioDefinition {
  version: 1;
  id: string;
  title: string;
  blurb: string;
  variant: VariantId;
  betting?: BettingStructure;
  fixedLimit?: FixedLimitConfig;
  seats: ScenarioSeat[];
  buttonSeatId: number;
  smallBlind: number;
  bigBlind: number;
  ante?: number;
  board?: ScenarioBoard;
  actions: ScenarioAction[];
  /** 0..1. Defaults to 0.8, matching the analyzer. */
  trust?: number;
  precision?: Precision;
  focus?: ScenarioFocus;
}
