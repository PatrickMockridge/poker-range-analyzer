import type { PolicyProfile } from '../engine/belief/policy';
import type { ActionRecord, BoardState } from '../engine/hand/types';
import { replayHand } from '../engine/hand/replay';
import { isVariantId, variantSpec } from '../engine/variant/registry';
import type { FixedLimitConfig, VariantRange } from '../engine/variant/types';
import type { AnalyzerSeatState, AnalyzerState, Precision } from './analyzerReducer';
import { createInitialAnalyzerState, toHandState } from './analyzerReducer';
import { isPriorSpec, type PriorSpec } from './prior';

const FORMAT = 'poker-range-analyzer-spot';
const SCHEMA_VERSION = 2;
const BUCKETS = [0, 1, 2, 3] as const;

type SpotSeat = Omit<AnalyzerSeatState, 'startingRange'> & { startingRange: number[] };
type SpotAction = Omit<ActionRecord, 'manualRange'> & { manualRange?: number[] };
type SpotBoard = BoardState;

interface SpotFile {
  format: typeof FORMAT;
  schemaVersion: typeof SCHEMA_VERSION;
  variant: AnalyzerState['variant'];
  betting: AnalyzerState['betting'];
  fixedLimit: FixedLimitConfig;
  seats: SpotSeat[];
  buttonSeatId: number;
  smallBlind: number;
  bigBlind: number;
  ante: number;
  board: SpotBoard;
  actions: SpotAction[];
  profiles: PolicyProfile[];
  trust: number;
  brush: number;
  precision: Precision;
  seed: number | null;
}

function fail(message: string): never {
  throw new Error(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCard(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < 52;
}

function cardArray(value: unknown, name: string): number[] {
  if (!Array.isArray(value) || !value.every(isCard)) fail(`${name} must be a card list`);
  return value;
}

function integer(value: unknown, name: string, min = 0): number {
  if (!Number.isInteger(value) || (value as number) < min) fail(`${name} must be an integer`);
  return value as number;
}

function variantRange(value: unknown, variant: AnalyzerState['variant']): VariantRange | null {
  if (value === null || value === undefined) return null;
  if (!isRecord(value) || value.variant !== variant || !Array.isArray(value.entries)) {
    fail('variantRange must match the spot variant');
  }
  const entries = value.entries.map((entry, index) => {
    if (!isRecord(entry)) fail(`variantRange entry ${index} is invalid`);
    const kind = entry.kind;
    const weight = Number(entry.weight);
    if (!Number.isFinite(weight) || weight < 0 || weight > 100) {
      fail(`variantRange entry ${index} has an invalid weight`);
    }
    if (kind === 'pattern') {
      if (typeof entry.pattern !== 'string') fail(`variantRange entry ${index} has no pattern`);
      return {
        kind,
        pattern: entry.pattern,
        ...(typeof entry.shape === 'string' ? { shape: entry.shape } : {}),
        weight,
      } as const;
    }
    if (kind === 'class') {
      if (typeof entry.classKey !== 'string') fail(`variantRange entry ${index} has no class`);
      return { kind, classKey: entry.classKey, weight } as const;
    }
    if (kind === 'combo') {
      return { kind, comboId: integer(entry.comboId, 'comboId'), weight } as const;
    }
    return fail(`variantRange entry ${index} has an unknown kind`);
  });
  return { variant, entries };
}

function actions(
  value: unknown,
  seatCount: number,
  variant: AnalyzerState['variant'],
): ActionRecord[] {
  if (!Array.isArray(value)) fail('actions must be a list');
  return value.map((raw, index) => {
    if (!isRecord(raw)) fail(`action ${index} is invalid`);
    if (typeof raw.street !== 'string' || typeof raw.kind !== 'string') {
      fail(`action ${index} has no street or kind`);
    }
    if (typeof raw.source !== 'string') fail(`action ${index} has no source`);
    const seatId = integer(raw.seatId, `action ${index} seatId`);
    if (seatId >= seatCount) fail(`action ${index} names a missing seat`);
    const action: ActionRecord = {
      id: integer(raw.id, `action ${index} id`, 1),
      street: raw.street as ActionRecord['street'],
      seatId,
      kind: raw.kind as ActionRecord['kind'],
      amount: Number(raw.amount) || 0,
      source: raw.source as ActionRecord['source'],
    };
    if (Number.isFinite(Number(raw.raiseTo))) action.raiseTo = Number(raw.raiseTo);
    if (typeof raw.presetId === 'string') action.presetId = raw.presetId;
    if (raw.manualRange !== undefined) {
      if (
        !Array.isArray(raw.manualRange) ||
        raw.manualRange.length !== 1326 ||
        !raw.manualRange.every((entry) => Number.isFinite(entry))
      ) {
        fail(`action ${index} has an invalid manual range`);
      }
      action.manualRange = new Float32Array(raw.manualRange as number[]);
    }
    if (raw.manualVariantRange !== undefined) {
      action.manualVariantRange = variantRange(raw.manualVariantRange, variant) ?? undefined;
    }
    if (raw.draw !== undefined) {
      if (!isRecord(raw.draw) || !Number.isInteger(raw.draw.discardCount)) {
        fail(`action ${index} has an invalid draw`);
      }
      action.draw = {
        discardCount: raw.draw.discardCount as number,
        ...(raw.draw.discards !== undefined
          ? { discards: cardArray(raw.draw.discards, `action ${index} discards`) }
          : {}),
        ...(raw.draw.replacements !== undefined
          ? { replacements: cardArray(raw.draw.replacements, `action ${index} replacements`) }
          : {}),
        ...(raw.draw.replacementSource === 'exact' || raw.draw.replacementSource === 'sampled'
          ? { replacementSource: raw.draw.replacementSource }
          : {}),
      };
    }
    return action;
  });
}

function board(value: unknown): BoardState {
  if (!isRecord(value)) fail('board must be an object');
  const flop = value.flop === undefined ? [] : cardArray(value.flop, 'board.flop');
  if (flop.length !== 0 && flop.length !== 3) fail('board.flop must be empty or three cards');
  const turn =
    value.turn === null || value.turn === undefined
      ? null
      : cardArray([value.turn], 'board.turn')[0]!;
  const river =
    value.river === null || value.river === undefined
      ? null
      : cardArray([value.river], 'board.river')[0]!;
  return { flop, turn, river };
}

function profiles(value: unknown): Record<string, PolicyProfile> {
  const result = createInitialAnalyzerState().profiles;
  if (value === undefined) return result;
  if (!Array.isArray(value)) fail('profiles must be a list');
  for (const raw of value) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !result[raw.id]) {
      fail('profiles contain an unknown profile');
    }
    if (!isRecord(raw.betFreq) || !isRecord(raw.facingFreq)) {
      fail(`profile ${raw.id} is missing frequency tables`);
    }
    for (const bucket of BUCKETS) {
      if (!Number.isFinite(Number(raw.betFreq[bucket]))) {
        fail(`profile ${raw.id} has an invalid bet frequency`);
      }
      const facing = raw.facingFreq[bucket];
      if (
        !isRecord(facing) ||
        !['fold', 'call', 'raise'].every((key) => Number.isFinite(Number(facing[key])))
      ) {
        fail(`profile ${raw.id} has an invalid facing frequency`);
      }
    }
    result[raw.id] = { ...result[raw.id]!, ...(raw as unknown as PolicyProfile) };
  }
  return result;
}

/**
 * Serialize an analyzer spot to versioned JSON.
 *
 * @spec P-REIFY, L-LOAD
 */
export function serializeSpot(state: AnalyzerState): string {
  const file: SpotFile = {
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    variant: state.variant,
    betting: state.betting,
    fixedLimit: state.fixedLimit,
    seats: state.seats.map((seat) => ({
      ...seat,
      startingRange: Array.from(seat.startingRange),
      variantRange: seat.variantRange,
      fixedHand: seat.fixedHand,
      revealedHand: seat.revealedHand,
    })),
    buttonSeatId: state.buttonSeatId,
    smallBlind: state.smallBlind,
    bigBlind: state.bigBlind,
    ante: state.ante,
    board: state.board,
    actions: state.actions.map(({ manualRange, ...action }) => ({
      ...action,
      ...(manualRange ? { manualRange: Array.from(manualRange) } : {}),
    })),
    profiles: Object.values(state.profiles),
    trust: state.trust,
    brush: state.brush,
    precision: state.ui.precision,
    seed: state.ui.seed,
  };
  return JSON.stringify(file, null, 2);
}

/**
 * Parse and validate a versioned spot file. Throws a user-facing error on failure.
 *
 * @spec L-LOAD, P-REIFY
 */
export function parseSpot(text: string): AnalyzerState {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    fail('The file is not valid JSON.');
  }
  if (!isRecord(raw) || raw.format !== FORMAT) fail('This is not a Poker Range Analyzer spot.');
  if (raw.schemaVersion !== 1 && raw.schemaVersion !== SCHEMA_VERSION) {
    fail(`Unsupported spot schema version: ${String(raw.schemaVersion)}.`);
  }
  const version = raw.schemaVersion;
  if (!isVariantId(raw.variant)) fail('The spot has an unknown game variant.');
  const variant = raw.variant;
  const spec = variantSpec(variant);
  if (raw.betting !== 'no-limit' && raw.betting !== 'pot-limit' && raw.betting !== 'fixed-limit') {
    fail('The spot has an unknown betting structure.');
  }
  if (!Array.isArray(raw.seats) || raw.seats.length < 2 || raw.seats.length > spec.maxPlayers) {
    fail(`The spot must have 2 to ${spec.maxPlayers} seats.`);
  }
  const base = createInitialAnalyzerState();
  const seats: AnalyzerSeatState[] = raw.seats.map((entry, index) => {
    if (!isRecord(entry)) fail(`seat ${index} is invalid`);
    if (typeof entry.label !== 'string') fail(`seat ${index} has no label`);
    const starting = entry.startingRange;
    if (
      !Array.isArray(starting) ||
      starting.length !== 169 ||
      !starting.every((value) => Number.isInteger(value) && value >= 0 && value <= 100)
    ) {
      fail(`seat ${index} has an invalid Hold'em range`);
    }
    const fixedHand =
      entry.fixedHand === null || entry.fixedHand === undefined
        ? null
        : cardArray(entry.fixedHand, `seat ${index} fixed hand`);
    if (fixedHand && fixedHand.length !== spec.holeCards) {
      fail(`seat ${index} must have ${spec.holeCards} fixed cards`);
    }
    const revealedHand =
      entry.revealedHand === null || entry.revealedHand === undefined
        ? null
        : cardArray(entry.revealedHand, `seat ${index} revealed hand`);
    if (revealedHand && revealedHand.length !== spec.holeCards) {
      fail(`seat ${index} must have ${spec.holeCards} revealed cards`);
    }
    const profileId = typeof entry.profileId === 'string' ? entry.profileId : 'balanced';
    if (!base.profiles[profileId]) fail(`seat ${index} has an unknown profile`);
    let prior: PriorSpec;
    if (version === 1 || entry.prior === undefined) {
      prior = { kind: 'manual' };
    } else if (isPriorSpec(entry.prior)) {
      prior = entry.prior;
    } else {
      fail(`seat ${index} has an invalid prior`);
    }
    return {
      id: index,
      label: entry.label,
      stack: integer(entry.stack, `seat ${index} stack`),
      prior,
      startingRange: new Uint8Array(starting as number[]),
      variantRange: variantRange(entry.variantRange, variant),
      profileId,
      fixedHand,
      revealedHand,
    };
  });
  if (!isRecord(raw.fixedLimit)) fail('The spot has no fixed-limit settings');
  const fixedLimit: FixedLimitConfig = {
    smallBet: integer(raw.fixedLimit.smallBet, 'smallBet', 1),
    bigBet: integer(raw.fixedLimit.bigBet, 'bigBet', 1),
    raiseCap: integer(raw.fixedLimit.raiseCap, 'raiseCap', 1),
  };
  const state: AnalyzerState = {
    ...base,
    variant,
    betting: raw.betting,
    fixedLimit,
    seats,
    buttonSeatId: integer(raw.buttonSeatId, 'buttonSeatId'),
    smallBlind: integer(raw.smallBlind, 'smallBlind'),
    bigBlind: integer(raw.bigBlind, 'bigBlind'),
    ante: integer(raw.ante, 'ante'),
    board: board(raw.board),
    actions: actions(raw.actions, seats.length, variant),
    profiles: profiles(raw.profiles),
    trust: Number.isFinite(Number(raw.trust)) ? Math.max(0, Math.min(1, Number(raw.trust))) : 0.8,
    ui: {
      ...base.ui,
      precision:
        raw.precision === 'fast' || raw.precision === 'precise' ? raw.precision : 'standard',
      seed:
        raw.seed === null || raw.seed === undefined
          ? null
          : Math.max(0, Math.min(0xffffffff, Math.trunc(Number(raw.seed)) || 0)),
    },
    brush: Number.isFinite(Number(raw.brush)) ? Math.max(0, Math.min(100, Number(raw.brush))) : 100,
    nextActionId:
      Math.max(
        0,
        ...(Array.isArray(raw.actions)
          ? raw.actions.map((entry) => Number((entry as { id?: number }).id) || 0)
          : []),
      ) + 1,
    setupOpen: false,
    loadedExample: null,
    scenarioNonce: 0,
  };
  if (state.buttonSeatId >= seats.length) fail('The button seat is outside the table.');
  const { errors } = replayHand(toHandState(state));
  if (errors.length > 0) fail(errors[0].message);
  return state;
}
