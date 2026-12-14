import { formatCard, parseCards, type Card } from '../engine/cards';
import { DEFAULT_PROFILES, type PolicyProfile } from '../engine/belief/policy';
import { assignPositions } from '../engine/hand/positions';
import { replayHand } from '../engine/hand/replay';
import type { ActionRangeState, ActionRecord, BoardState } from '../engine/hand/types';
import { parseRange } from '../engine/notation';
import { parseVariantRange } from '../engine/variant/notation';
import { variantSpec } from '../engine/variant/registry';
import type { FixedLimitConfig } from '../engine/variant/types';
import type {
  AnalyzerSeatState,
  AnalyzerState,
  AnalyzerTab,
  Precision,
} from '../state/analyzerReducer';
import { toHandState } from '../state/analyzerReducer';
import { defaultPriorFor, type RangeValue } from '../state/prior';
import type { ScenarioDefinition, ScenarioSeat } from './types';

export interface ScenarioCompileResult {
  state: AnalyzerState | null;
  errors: string[];
  warnings: string[];
}

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The analyzer tabs in display order.
 *
 * Design: exported so book-link tests, the presentation-override parser, and documentation share
 * one list instead of restating the six tab ids.
 *
 * @spec U-CONTROL
 */
export const ANALYZER_TABS: readonly AnalyzerTab[] = [
  'range',
  'composition',
  'policy',
  'equity',
  'ev',
  'pots',
  'coverage',
];
const PRECISIONS: readonly Precision[] = ['fast', 'standard', 'precise'];

function defaultSource(
  street: ActionRecord['street'],
  kind: ActionRecord['kind'],
): 'carry' | 'model' {
  return street === 'preflop' || street === 'predraw' || street === 'draw' || kind === 'draw'
    ? 'carry'
    : 'model';
}

function defaultFixedLimit(bigBlind: number): FixedLimitConfig {
  return { smallBet: bigBlind, bigBet: bigBlind * 2, raiseCap: 4 };
}

function cardListSafe(text: string | undefined, label: string, errors: string[]): Card[] {
  if (!text) return [];
  try {
    return parseCards(text);
  } catch (error) {
    errors.push(`${label}: ${(error as Error).message}`);
    return [];
  }
}

function parseSeatRange(
  seat: ScenarioSeat,
  variant: ScenarioDefinition['variant'],
  holeSize: 2 | 4 | 5,
  errors: string[],
  warnings: string[],
  index: number,
): RangeValue {
  if (variant === 'holdem') {
    const parsed = parseRange(seat.range);
    for (const error of parsed.errors) {
      errors.push(`seat ${index + 1} range: ${error.message} (${error.text})`);
    }
    warnings.push(...parsed.warnings.map((warning) => `seat ${index + 1}: ${warning}`));
    return { variant: 'holdem', weights: parsed.weights };
  }

  const parsed = parseVariantRange(seat.range, variant, holeSize);
  for (const error of parsed.errors) {
    errors.push(`seat ${index + 1} range: ${error.message} (${error.token})`);
  }
  warnings.push(...parsed.warnings.map((warning) => `seat ${index + 1}: ${warning}`));
  return { variant, range: parsed.range };
}

/**
 * Compile a book example into analyzer state. The definition is notation-based
 * and deliberately small; all validation that the UI relies on (replay order,
 * legality, card collisions) happens here before the state can be dispatched.
 */
export function compileScenario(def: ScenarioDefinition): ScenarioCompileResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (def.version !== 1) errors.push(`Unsupported scenario version: ${String(def.version)}`);
  if (!ID_RE.test(def.id)) errors.push(`Invalid scenario id: "${def.id}"`);

  const spec = variantSpec(def.variant);
  if (def.seats.length < 2 || def.seats.length > spec.maxPlayers) {
    errors.push(`Scenario needs 2–${spec.maxPlayers} seats; got ${def.seats.length}`);
  }
  if (
    !Number.isInteger(def.buttonSeatId) ||
    def.buttonSeatId < 0 ||
    def.buttonSeatId >= def.seats.length
  ) {
    errors.push(`Invalid button seat: ${def.buttonSeatId}`);
  }
  if (!(def.smallBlind > 0) || !(def.bigBlind > 0)) {
    errors.push('Blinds must be positive');
  }
  if (def.smallBlind > def.bigBlind) errors.push('Small blind cannot exceed big blind');
  if ((def.ante ?? 0) < 0) errors.push('Ante cannot be negative');

  const trust = def.trust ?? 0.8;
  if (!Number.isFinite(trust) || trust < 0 || trust > 1) {
    errors.push(`Trust must be between 0 and 1; got ${String(def.trust)}`);
  }
  if (def.precision !== undefined && !PRECISIONS.includes(def.precision)) {
    errors.push(`Unknown precision: "${String(def.precision)}"`);
  }

  const used = new Map<Card, string>();
  const addCard = (card: Card, label: string): void => {
    const previous = used.get(card);
    if (previous) {
      errors.push(`Duplicate card ${formatCard(card)} (${previous} and ${label})`);
    } else {
      used.set(card, label);
    }
  };

  const board: BoardState = { flop: [], turn: null, river: null };
  if (def.variant === 'five-card-draw') {
    if (def.board?.flop || def.board?.turn || def.board?.river) {
      errors.push('5-card draw has no community board');
    }
  } else {
    const flop = cardListSafe(def.board?.flop, 'Flop', errors);
    if (flop.length !== 0 && flop.length !== 3) {
      errors.push(`Flop must have exactly 3 cards; got ${flop.length}`);
    }
    const turn = cardListSafe(def.board?.turn, 'Turn', errors);
    if (turn.length > 1) errors.push('Turn must be a single card');
    const river = cardListSafe(def.board?.river, 'River', errors);
    if (river.length > 1) errors.push('River must be a single card');
    if (turn.length > 0 && flop.length !== 3) errors.push('Turn requires a complete flop');
    if (river.length > 0 && turn.length !== 1) errors.push('River requires a turn card');
    board.flop = flop;
    board.turn = turn[0] ?? null;
    board.river = river[0] ?? null;
    for (const card of flop) addCard(card, 'board flop');
    if (board.turn !== null) addCard(board.turn, 'board turn');
    if (board.river !== null) addCard(board.river, 'board river');
  }

  const positions = (() => {
    try {
      return assignPositions(def.seats.length, def.buttonSeatId);
    } catch {
      return def.seats.map(() => 'BTN' as const);
    }
  })();
  const seats: AnalyzerSeatState[] = def.seats.map((seat, index) => {
    const parsedRange = parseSeatRange(seat, def.variant, spec.holeCards, errors, warnings, index);
    const defaultPrior = defaultPriorFor(def.variant, positions[index]!);
    if (!DEFAULT_PROFILES.has(seat.profileId)) {
      errors.push(`seat ${index + 1}: unknown profile "${seat.profileId}"`);
    }
    if (!(seat.stack > 0)) errors.push(`seat ${index + 1}: stack must be positive`);

    let fixedHand: Card[] | null = null;
    if (seat.holeCards !== undefined) {
      try {
        fixedHand = parseCards(seat.holeCards);
      } catch (error) {
        errors.push(`seat ${index + 1} hole cards: ${(error as Error).message}`);
      }
      if (fixedHand && fixedHand.length !== spec.holeCards) {
        errors.push(
          `seat ${index + 1}: ${spec.holeCards} hole cards required; got ${fixedHand.length}`,
        );
      }
      if (fixedHand) {
        for (const card of fixedHand) addCard(card, `seat ${index + 1} hole card`);
      }
    }

    let revealedHand: Card[] | null = null;
    if (seat.revealedHoleCards !== undefined) {
      if (seat.holeCards !== undefined) {
        errors.push(`seat ${index + 1}: use holeCards or revealedHoleCards, not both`);
      }
      try {
        revealedHand = parseCards(seat.revealedHoleCards);
      } catch (error) {
        errors.push(`seat ${index + 1} revealed cards: ${(error as Error).message}`);
      }
      if (revealedHand && revealedHand.length !== spec.holeCards) {
        errors.push(
          `seat ${index + 1}: ${spec.holeCards} revealed cards required; got ${revealedHand.length}`,
        );
      }
      if (revealedHand) {
        for (const card of revealedHand) addCard(card, `seat ${index + 1} revealed card`);
      }
    }

    return {
      id: index,
      label: seat.label ?? (index === 0 ? 'You' : `Opponent ${index}`),
      stack: Math.max(0, Math.floor(seat.stack)),
      prior: { ...defaultPrior, basis: 'scenario', weights: parsedRange },
      profileId: seat.profileId,
      fixedHand,
      revealedHand,
    };
  });

  const actions: ActionRecord[] = def.actions.map((action, index) => {
    const id = index + 1;
    if (action.seatId < 0 || action.seatId >= seats.length) {
      errors.push(`action ${id}: invalid seat ${action.seatId}`);
    }
    if (action.kind === 'draw') {
      if (action.street !== 'draw') errors.push(`action ${id}: a draw must be on the draw street`);
      if (!action.draw) errors.push(`action ${id}: draw action needs draw details`);
      if (action.draw) {
        const count = action.draw.discardCount;
        if (!Number.isInteger(count) || count < 0 || count > spec.holeCards) {
          errors.push(`action ${id}: invalid discard count ${String(count)}`);
        }
        const discards = cardListSafe(action.draw.discards, `action ${id} discards`, errors);
        const replacements = cardListSafe(
          action.draw.replacements,
          `action ${id} replacements`,
          errors,
        );
        if (discards.length > 0 && discards.length !== count) {
          errors.push(`action ${id}: ${count} discards expected; got ${discards.length}`);
        }
        if (replacements.length > 0 && replacements.length !== count) {
          errors.push(`action ${id}: ${count} replacements expected; got ${replacements.length}`);
        }
        // Discards are cards leaving the acting seat's hand; they are already
        // in the fixed-hand set. Replacements are new cards and must be unique.
        for (const card of replacements) addCard(card, `action ${id} replacement`);
      }
    } else if (action.draw) {
      errors.push(`action ${id}: draw details only apply to a draw action`);
    }

    const range: ActionRangeState =
      (action.source ?? defaultSource(action.street, action.kind)) === 'model'
        ? { kind: 'model' }
        : { kind: 'carry' };
    return {
      id,
      street: action.street,
      seatId: action.seatId,
      kind: action.kind,
      amount: action.amount ?? 0,
      raiseTo: action.raiseTo,
      range,
      draw: action.draw
        ? {
            discardCount: action.draw.discardCount,
            discards: action.draw.discards
              ? cardListSafe(action.draw.discards, `action ${id} discards`, errors)
              : undefined,
            replacements: action.draw.replacements
              ? cardListSafe(action.draw.replacements, `action ${id} replacements`, errors)
              : undefined,
          }
        : undefined,
    };
  });

  for (const [index, seat] of seats.entries()) {
    if (seat.fixedHand) continue;
    const weights = seat.prior.weights;
    const empty =
      def.variant === 'holdem'
        ? !(weights && weights.variant === 'holdem' && weights.weights.some((weight) => weight > 0))
        : !(weights && weights.variant !== 'holdem' && weights.range.entries.length > 0);
    if (empty) errors.push(`seat ${index + 1}: range is empty`);
  }

  const focus = def.focus;
  if (focus?.seatId !== undefined && (focus.seatId < 0 || focus.seatId >= seats.length)) {
    errors.push(`focus: invalid seat ${focus.seatId}`);
  }
  if (
    focus?.actionIndex !== undefined &&
    (!Number.isInteger(focus.actionIndex) ||
      focus.actionIndex < 1 ||
      focus.actionIndex > actions.length)
  ) {
    errors.push(`focus: invalid action index ${String(focus.actionIndex)}`);
  }
  if (focus?.tab !== undefined && !ANALYZER_TABS.includes(focus.tab)) {
    errors.push(`focus: unknown tab "${String(focus.tab)}"`);
  }

  const selectedActionId =
    focus?.actionIndex !== undefined
      ? (actions[focus.actionIndex - 1]?.id ?? null)
      : (actions[actions.length - 1]?.id ?? null);

  const state: AnalyzerState = {
    variant: def.variant,
    betting: def.betting ?? spec.defaultStructure,
    fixedLimit: def.fixedLimit
      ? {
          smallBet: Math.max(1, Math.floor(def.fixedLimit.smallBet)),
          bigBet: Math.max(1, Math.floor(def.fixedLimit.bigBet)),
          raiseCap: Math.max(1, Math.floor(def.fixedLimit.raiseCap)),
        }
      : defaultFixedLimit(def.bigBlind),
    seats,
    buttonSeatId: def.buttonSeatId,
    smallBlind: def.smallBlind,
    bigBlind: def.bigBlind,
    ante: def.ante ?? 0,
    board,
    actions,
    profiles: Object.fromEntries(DEFAULT_PROFILES) as Record<string, PolicyProfile>,
    trust,
    ui: {
      selectedSeatId: focus?.seatId ?? 0,
      selectedActionId,
      tab: focus?.tab ?? 'range',
      gridMode: focus?.gridMode ?? 'posterior',
      rangeDisplayMode: 'frequency',
      coverageMetric: 'improve',
      precision: def.precision ?? 'standard',
      seed: null,
    },
    nextActionId: actions.length + 1,
    brush: 100,
    setupOpen: focus?.setupOpen ?? false,
    loadedExample: null,
    scenarioNonce: 0,
  };

  if (errors.length === 0) {
    const { errors: replayErrors } = replayHand(toHandState(state));
    for (const error of replayErrors) {
      const suffix =
        error.actionId !== undefined
          ? ` (action ${error.actionId})`
          : error.seatId !== undefined
            ? ` (seat ${error.seatId})`
            : '';
      errors.push(`${error.code}: ${error.message}${suffix}`);
    }
  }

  return {
    state: errors.length === 0 ? state : null,
    errors,
    warnings,
  };
}

export function parseExampleId(search: string): string | null {
  const id = new URLSearchParams(search).get('example')?.trim() ?? '';
  return id.length > 0 ? id : null;
}

export interface PresentationOverrides {
  tab?: AnalyzerTab;
  setupOpen?: boolean;
}

export function parsePresentationOverrides(search: string): PresentationOverrides {
  const params = new URLSearchParams(search);
  const tab = params.get('tab');
  const setup = params.get('setup');
  const result: PresentationOverrides = {};
  if (tab && ANALYZER_TABS.includes(tab as AnalyzerTab)) result.tab = tab as AnalyzerTab;
  if (setup === '1' || setup === 'true' || setup === 'open') result.setupOpen = true;
  if (setup === '0' || setup === 'false' || setup === 'closed') result.setupOpen = false;
  return result;
}

export function exampleHref(id: string): string {
  return `?example=${encodeURIComponent(id)}`;
}
