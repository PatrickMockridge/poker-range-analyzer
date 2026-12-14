import type { VariantRange } from '../engine/variant/types';
import type { RangeValue } from '../state/prior';
import { variantRangeFor } from '../state/rangeDefaults';
import { maxSimSeats } from './deal';
import { createDefaultTableConfig } from './defaults';
import { startHand } from './machine';
import type {
  SimEnv,
  SimHand,
  SimHandSummary,
  SimSeatRuntime,
  SimSession,
  SimTableConfig,
} from './types';
import { DIFFICULTIES, SIM_STYLES } from './types';

/**
 * Storage key for the persisted simulator hand history.
 *
 * Design: the version suffix lets a future format change land without reading old data.
 *
 * @spec S-HISTORY
 */
export const SIM_HISTORY_KEY = 'poker.sim.history.v1';

/**
 * Maximum number of saved hands kept in history.
 *
 * Design: both loading and appending trim to this cap so storage stays bounded.
 *
 * @spec S-HISTORY
 */
export const SIM_HISTORY_CAP = 30;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

/**
 * Validate a table configuration, returning human-readable problems.
 *
 * Design: an empty list means the table can be dealt; seat count, blinds, seeds, and button
 * indices are checked before any hand starts.
 *
 * @spec S-DET, S-BUTTON
 */
export function validateTableConfig(config: SimTableConfig): string[] {
  const errors: string[] = [];
  const seats = config.seats?.length ?? 0;
  const max = maxSimSeats(config.variant);
  if (seats < 2 || seats > max) {
    errors.push(
      config.variant === 'five-card-draw'
        ? 'Five-card draw supports 2 to 5 seats.'
        : 'The simulator supports 2 to 10 seats.',
    );
  }
  if (!Number.isFinite(config.smallBlind) || config.smallBlind <= 0) {
    errors.push('The small blind must be positive.');
  }
  if (!Number.isFinite(config.bigBlind) || config.bigBlind < config.smallBlind) {
    errors.push('The big blind must be at least the small blind.');
  }
  if (!Number.isFinite(config.ante) || config.ante < 0) {
    errors.push('The ante cannot be negative.');
  }
  if (!Number.isInteger(config.seed)) errors.push('The seed must be an integer.');
  if (config.heroSeatId !== null && (config.heroSeatId < 0 || config.heroSeatId >= seats)) {
    errors.push('The hero seat is invalid.');
  }
  if (
    !Number.isInteger(config.initialButtonSeatId) ||
    config.initialButtonSeatId < 0 ||
    config.initialButtonSeatId >= seats
  ) {
    errors.push('The button seat is invalid.');
  }
  for (const seat of config.seats ?? []) {
    if (!Number.isFinite(seat.startingStack) || seat.startingStack <= 0) {
      errors.push('Every seat needs a positive starting stack.');
      break;
    }
    if (!DIFFICULTIES.includes(seat.difficulty)) {
      errors.push('Every seat needs a valid difficulty.');
      break;
    }
    if (!SIM_STYLES.includes(seat.style)) {
      errors.push('Every seat needs a valid style.');
      break;
    }
  }
  if (config.betting === 'fixed-limit') {
    if (
      config.fixedLimit.smallBet <= 0 ||
      config.fixedLimit.bigBet < config.fixedLimit.smallBet ||
      config.fixedLimit.raiseCap < 1
    ) {
      errors.push('Fixed-limit bets and raise caps must be positive.');
    }
  }
  return errors;
}

let sessionCounter = 0;

function newSessionId(): string {
  sessionCounter += 1;
  return `${Date.now().toString(36)}-${sessionCounter.toString(36)}`;
}

/**
 * Production ambient effects for the simulator.
 *
 * Design: the reducer receives this through an optional third parameter so tests can pin the
 * clock and session id without mocking globals (`S-DET`).
 *
 * @spec S-DET
 */
export const defaultSimEnv: SimEnv = {
  now: () => Date.now(),
  newSessionId,
};

/**
 * Expand configured seats into runtime seats with ids and stacks.
 *
 * Design: every new session starts each seat at its configured stack, keeping chip state out of
 * the static config.
 *
 * @spec S-CHIPS
 */
export function runtimeSeats(config: SimTableConfig): SimSeatRuntime[] {
  return config.seats.map((seat, id) => ({ ...seat, id, stack: seat.startingStack }));
}

/**
 * Create a session, dealing the first hand when the config is valid.
 *
 * Design: an invalid config yields an error session with no hand; a valid one starts hand one
 * at the configured button.
 *
 * @spec S-DET, S-BUTTON
 */
export function createSession(
  config: SimTableConfig,
  history: SimHandSummary[] = [],
  env: SimEnv = defaultSimEnv,
): SimSession {
  const errors = validateTableConfig(config);
  if (errors.length > 0) {
    return {
      sessionId: env.newSessionId(),
      config,
      seats: runtimeSeats(config),
      buttonSeatId: config.initialButtonSeatId,
      handNumber: 1,
      hand: null,
      history,
      incognito: false,
      showHands: false,
      historyOpen: false,
      error: errors[0],
    };
  }
  const seats = runtimeSeats(config);
  const hand = startHand(config, seats, config.initialButtonSeatId, 1);
  return {
    sessionId: env.newSessionId(),
    config,
    seats,
    buttonSeatId: config.initialButtonSeatId,
    handNumber: 1,
    hand,
    history,
    incognito: false,
    showHands: false,
    historyOpen: false,
    error: null,
  };
}

/**
 * Create the initial simulator state on the setup screen.
 *
 * Design: no hand is dealt until the user starts, so the default table is only a preview.
 *
 * @spec S-DET
 */
export function createInitialSimState(
  history: SimHandSummary[] = [],
  env: SimEnv = defaultSimEnv,
): SimSession {
  const session = createSession(createDefaultTableConfig(), history, env);
  // Start on the setup screen; the first hand begins when the user deals it.
  return { ...session, hand: null };
}

/**
 * Advance to the next hand after the current one is settled.
 *
 * Design: the button rotates by one seat and stacks carry over, so hands form one continuous
 * session.
 *
 * @spec S-BUTTON, S-CHIPS
 */
export function nextHand(session: SimSession): SimSession {
  if (!session.hand || !session.hand.result) {
    return { ...session, error: 'Settle the current hand before dealing the next one.' };
  }
  const seatCount = session.seats.length;
  const buttonSeatId = (session.buttonSeatId + 1) % seatCount;
  const handNumber = session.handNumber + 1;
  const hand = startHand(session.config, session.seats, buttonSeatId, handNumber);
  return {
    ...session,
    buttonSeatId,
    handNumber,
    hand,
    showHands: false,
    error: null,
  };
}

/**
 * Copy a settled hand's final stacks back onto the session seats.
 *
 * Design: a seat that busts resets to its starting stack so the table can continue.
 *
 * @spec S-CHIPS
 */
export function applyResultStacks(session: SimSession, hand: SimHand): SimSession {
  if (!hand.result) return session;
  const seats = session.seats.map((seat, id) => {
    const final = hand.result!.finalStacks[id] ?? seat.stack;
    return { ...seat, stack: final > 0 ? final : seat.startingStack };
  });
  return { ...session, seats, hand: { ...hand, phase: 'complete' } };
}

/**
 * Build a saved-history summary for a settled hand.
 *
 * Design: the id combines session, seed, and hand number, and the timestamp comes from the
 * injected clock so entries are deterministic under tests.
 *
 * @spec S-HISTORY, S-DET
 */
export function summaryOf(
  hand: SimHand,
  sessionId = 'session',
  now: number = Date.now(),
): SimHandSummary {
  if (!hand.result) throw new Error('Cannot summarize an unsettled hand');
  return {
    ...hand,
    id: `sim-${sessionId}-${hand.handSeed.toString(36)}-${hand.handNumber}`,
    savedAt: now,
    result: hand.result,
  };
}

function isSummary(value: unknown): value is SimHandSummary {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Partial<SimHandSummary>;
  return (
    typeof entry.id === 'string' &&
    typeof entry.savedAt === 'number' &&
    typeof entry.handNumber === 'number' &&
    typeof entry.handSeed === 'number' &&
    !!entry.table &&
    !!entry.deal &&
    Array.isArray(entry.seats) &&
    Array.isArray(entry.actions) &&
    !!entry.result &&
    Array.isArray(entry.result.finalStacks)
  );
}

function holdemWeights(value: unknown): RangeValue {
  if (value instanceof Uint8Array) return { variant: 'holdem', weights: value };
  const values = Array.isArray(value)
    ? value
    : Object.values((value ?? {}) as Record<string, number>);
  return { variant: 'holdem', weights: Uint8Array.from(values as number[]) };
}

function reviveRange(value: unknown): RangeValue | null {
  if (typeof value !== 'object' || value === null) return null;
  const record = value as Record<string, unknown>;
  if (record.variant === 'holdem') return holdemWeights(record.weights);
  if (
    (record.variant === 'omaha-hilo' || record.variant === 'five-card-draw') &&
    record.range !== undefined
  ) {
    return { variant: record.variant, range: record.range as VariantRange };
  }
  return null;
}

function reviveSummary(entry: SimHandSummary): SimHandSummary {
  return {
    ...entry,
    seats: entry.seats.map((seat) => {
      const raw = seat as unknown as Record<string, unknown>;
      const revived = reviveRange(raw.range);
      if (revived) return { ...seat, range: revived };
      if (entry.table.variant === 'holdem') {
        return { ...seat, range: holdemWeights(raw.startingRange) };
      }
      const variant = entry.table.variant;
      const legacy = raw.variantRange as VariantRange | null | undefined;
      return {
        ...seat,
        range: {
          variant,
          range: legacy ?? variantRangeFor(variant, seat.position) ?? { variant, entries: [] },
        },
      };
    }),
  };
}

/**
 * Load saved hands from storage, ignoring malformed entries.
 *
 * Design: the result is filtered, capped at 30, and revived with `Uint8Array` ranges; any
 * storage or parse failure yields an empty list.
 *
 * @spec S-HISTORY
 */
export function loadHistory(storage: StorageLike | null = defaultStorage()): SimHandSummary[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(SIM_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSummary).slice(0, SIM_HISTORY_CAP).map(reviveSummary);
  } catch {
    return [];
  }
}

/**
 * Persist at most 30 hands, encoding typed ranges as plain arrays.
 *
 * Design: quota and privacy-mode failures are swallowed so storage can never break the sim.
 *
 * @spec S-HISTORY
 */
export function saveHistory(
  hands: readonly SimHandSummary[],
  storage: StorageLike | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    const serialized = JSON.stringify(hands.slice(0, SIM_HISTORY_CAP), (_key, value: unknown) =>
      value instanceof Uint8Array ? Array.from(value) : value,
    );
    storage.setItem(SIM_HISTORY_KEY, serialized);
  } catch {
    // Quota or privacy-mode failures must not break the simulator.
  }
}

/**
 * Remove the persisted hand history.
 *
 * Design: storage failures are ignored, matching save and load.
 *
 * @spec S-HISTORY
 */
export function clearHistory(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SIM_HISTORY_KEY);
  } catch {
    // Ignore storage failures.
  }
}

/**
 * Prepend a hand to history, deduping by id and trimming to the cap.
 *
 * Design: newest hands stay first and re-saving the same id replaces the old entry instead of
 * duplicating it.
 *
 * @spec S-HISTORY
 */
export function appendHistory(
  hands: readonly SimHandSummary[],
  hand: SimHandSummary,
  cap = SIM_HISTORY_CAP,
): SimHandSummary[] {
  return [hand, ...hands.filter((entry) => entry.id !== hand.id)].slice(0, cap);
}
