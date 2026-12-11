import { maxSimSeats } from './deal';
import { createDefaultTableConfig } from './defaults';
import { startHand } from './machine';
import type { SimHand, SimHandSummary, SimSeatRuntime, SimSession, SimTableConfig } from './types';
import { DIFFICULTIES, SIM_STYLES } from './types';

export const SIM_HISTORY_KEY = 'poker.sim.history.v1';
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

export function runtimeSeats(config: SimTableConfig): SimSeatRuntime[] {
  return config.seats.map((seat, id) => ({ ...seat, id, stack: seat.startingStack }));
}

export function createSession(config: SimTableConfig, history: SimHandSummary[] = []): SimSession {
  const errors = validateTableConfig(config);
  if (errors.length > 0) {
    return {
      sessionId: newSessionId(),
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
    sessionId: newSessionId(),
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

export function createInitialSimState(history: SimHandSummary[] = []): SimSession {
  const session = createSession(createDefaultTableConfig(), history);
  // Start on the setup screen; the first hand begins when the user deals it.
  return { ...session, hand: null };
}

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

export function applyResultStacks(session: SimSession, hand: SimHand): SimSession {
  if (!hand.result) return session;
  const seats = session.seats.map((seat, id) => {
    const final = hand.result!.finalStacks[id] ?? seat.stack;
    return { ...seat, stack: final > 0 ? final : seat.startingStack };
  });
  return { ...session, seats, hand: { ...hand, phase: 'complete' } };
}

export function summaryOf(hand: SimHand, sessionId = 'session'): SimHandSummary {
  if (!hand.result) throw new Error('Cannot summarize an unsettled hand');
  return {
    ...hand,
    id: `sim-${sessionId}-${hand.handSeed.toString(36)}-${hand.handNumber}`,
    savedAt: Date.now(),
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

function reviveSummary(entry: SimHandSummary): SimHandSummary {
  return {
    ...entry,
    seats: entry.seats.map((seat) => {
      const raw = seat.startingRange as unknown;
      if (raw instanceof Uint8Array) return seat;
      const values = Array.isArray(raw)
        ? raw
        : Object.values((raw ?? {}) as Record<string, number>);
      return { ...seat, startingRange: Uint8Array.from(values as number[]) };
    }),
  };
}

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

export function clearHistory(storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(SIM_HISTORY_KEY);
  } catch {
    // Ignore storage failures.
  }
}

export function appendHistory(
  hands: readonly SimHandSummary[],
  hand: SimHandSummary,
  cap = SIM_HISTORY_CAP,
): SimHandSummary[] {
  return [hand, ...hands.filter((entry) => entry.id !== hand.id)].slice(0, cap);
}
