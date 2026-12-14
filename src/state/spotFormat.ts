import type { PolicyProfile } from '../engine/belief/policy';
import { assignPositions } from '../engine/hand/positions';
import type { ActionRangeState, ActionRecord, BoardState, Position } from '../engine/hand/types';
import { replayHand } from '../engine/hand/replay';
import { isVariantId, variantSpec } from '../engine/variant/registry';
import type { FixedLimitConfig, VariantRange } from '../engine/variant/types';
import type { AnalyzerSeatState, AnalyzerState, Precision } from './analyzerReducer';
import { createInitialAnalyzerState, toHandState } from './analyzerReducer';
import {
  chartPresetIdFor,
  defaultActionFor,
  isChartIdFor,
  isPriorState,
  type PriorBasis,
  type PriorState,
  type RangeValue,
} from './prior';

const FORMAT = 'poker-range-analyzer-spot';
const SCHEMA_VERSION = 3;
const BUCKETS = [0, 1, 2, 3] as const;

type SerializedPrior = Omit<PriorState, 'weights'> & { weights: unknown };
type SpotSeat = Omit<AnalyzerSeatState, 'prior'> & { prior: SerializedPrior };
type SpotAction = Omit<ActionRecord, 'range'> & { range: unknown };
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

function serializeRangeValue(value: RangeValue): unknown {
  return value.variant === 'holdem'
    ? { variant: 'holdem', weights: Array.from(value.weights) }
    : { variant: value.variant, range: value.range };
}

function serializePrior(prior: PriorState): SerializedPrior {
  return {
    ...prior,
    weights: prior.weights ? serializeRangeValue(prior.weights) : null,
  };
}

function parseRangeValue(
  value: unknown,
  variant: AnalyzerState['variant'],
  label: string,
): RangeValue {
  if (!isRecord(value) || value.variant !== variant) {
    fail(`${label} must match the spot variant`);
  }
  if (variant === 'holdem') {
    const weights = value.weights;
    if (
      !Array.isArray(weights) ||
      weights.length !== 169 ||
      !weights.every((entry) => Number.isInteger(entry) && entry >= 0 && entry <= 100)
    ) {
      fail(`${label} has an invalid Hold'em range`);
    }
    return { variant: 'holdem', weights: new Uint8Array(weights as number[]) };
  }
  const range = variantRange(value.range, variant);
  if (!range) fail(`${label} needs a variant range`);
  return { variant, range };
}

function parsePriorState(
  value: unknown,
  variant: AnalyzerState['variant'],
  position: Position,
): PriorState {
  if (!isPriorState(value)) fail('invalid prior');
  const basis = value.basis as PriorBasis;
  const action = value.action;
  const vs = value.vs;
  const chartId = value.chartId;
  if (chartId !== null && !isChartIdFor(variant, chartId)) {
    fail(`prior chart "${chartId}" does not belong to ${variant}`);
  }
  const weights =
    value.weights === null || value.weights === undefined
      ? null
      : parseRangeValue(value.weights, variant, 'prior weights');
  if ((basis === 'manual' || basis === 'scenario') && weights === null) {
    fail(`prior ${basis} requires weights`);
  }
  if ((basis === 'model' || basis === 'chart') && weights !== null) {
    fail(`prior ${basis} must not store weights`);
  }
  const fallback = defaultActionFor(position);
  return {
    basis,
    action: action ?? fallback.action,
    ...(action === 'open' ? {} : { vs: vs ?? fallback.vs ?? (action ? 'BTN' : undefined) }),
    chartId: chartId ?? chartPresetIdFor(variant, position),
    weights,
  };
}

function legacyPrior(
  entry: Record<string, unknown>,
  version: number,
  variant: AnalyzerState['variant'],
  position: Position,
): PriorState {
  const starting = entry.startingRange;
  if (
    !Array.isArray(starting) ||
    starting.length !== 169 ||
    !starting.every((value) => Number.isInteger(value) && value >= 0 && value <= 100)
  ) {
    fail("seat has an invalid Hold'em range");
  }
  const holdemValue: RangeValue = {
    variant: 'holdem',
    weights: new Uint8Array(starting as number[]),
  };
  const legacyVariant = variantRange(entry.variantRange, variant);
  const variantValue: RangeValue | null =
    variant === 'holdem'
      ? null
      : legacyVariant
        ? { variant, range: legacyVariant }
        : { variant, range: { variant, entries: [] } };
  const weightsForVariant = variant === 'holdem' ? holdemValue : variantValue;
  const fallback = defaultActionFor(position);
  const defaultChart = chartPresetIdFor(variant, position);
  if (version === 1 || entry.prior === undefined) {
    return {
      basis: 'manual',
      action: fallback.action,
      ...(fallback.vs ? { vs: fallback.vs } : {}),
      chartId: defaultChart,
      weights: weightsForVariant,
    };
  }
  const rawPrior = entry.prior;
  if (!isRecord(rawPrior)) fail('seat has an invalid prior');
  const kind = rawPrior.kind;
  if (kind === 'computed') {
    const action =
      rawPrior.action === 'open' || rawPrior.action === 'defend' || rawPrior.action === '3bet'
        ? rawPrior.action
        : fallback.action;
    const vs = typeof rawPrior.vs === 'string' ? (rawPrior.vs as Position) : fallback.vs;
    return {
      basis: 'model',
      action,
      ...(action === 'open' ? {} : { vs }),
      chartId: defaultChart,
      weights: null,
    };
  }
  if (kind === 'chart') {
    const presetId = rawPrior.presetId;
    if (typeof presetId !== 'string') fail('seat chart prior has no presetId');
    return {
      basis: 'chart',
      action: fallback.action,
      ...(fallback.vs ? { vs: fallback.vs } : {}),
      chartId: isChartIdFor(variant, presetId) ? presetId : defaultChart,
      weights: null,
    };
  }
  if (kind === 'manual' || kind === 'scenario') {
    return {
      basis: kind,
      action: fallback.action,
      ...(fallback.vs ? { vs: fallback.vs } : {}),
      chartId: defaultChart,
      weights: weightsForVariant,
    };
  }
  return fail('seat has an invalid prior');
}

function serializeActionRange(range: ActionRangeState): unknown {
  if (range.kind !== 'manual') return range;
  if (range.value.kind === 'holdem') {
    return {
      kind: 'manual',
      value: { kind: 'holdem', combos: Array.from(range.value.combos) },
    };
  }
  return {
    kind: 'manual',
    value: { kind: range.value.kind, range: range.value.range },
  };
}

function parseActionRange(
  value: unknown,
  variant: AnalyzerState['variant'],
  index: number,
): ActionRangeState {
  if (!isRecord(value)) fail(`action ${index} has no range`);
  if (value.kind === 'carry' || value.kind === 'model') return { kind: value.kind };
  if (value.kind === 'chart') {
    if (typeof value.presetId !== 'string' || value.presetId === '') {
      fail(`action ${index} chart range has no presetId`);
    }
    return { kind: 'chart', presetId: value.presetId };
  }
  if (value.kind !== 'manual' || !isRecord(value.value)) {
    fail(`action ${index} has an unknown range`);
  }
  const manual = value.value;
  if (manual.kind === 'holdem') {
    const combos = manual.combos;
    if (
      !Array.isArray(combos) ||
      combos.length !== 1326 ||
      !combos.every((entry) => Number.isFinite(entry))
    ) {
      fail(`action ${index} has an invalid manual range`);
    }
    return {
      kind: 'manual',
      value: { kind: 'holdem', combos: new Float32Array(combos as number[]) },
    };
  }
  if (manual.kind === variant && variant !== 'holdem') {
    const range = variantRange(manual.range, variant);
    if (!range) fail(`action ${index} has an invalid manual variant range`);
    return { kind: 'manual', value: { kind: variant, range } };
  }
  return fail(`action ${index} manual range does not match the spot variant`);
}

function legacyActionRange(
  raw: Record<string, unknown>,
  variant: AnalyzerState['variant'],
  index: number,
): ActionRangeState {
  if (raw.source === 'model') return { kind: 'model' };
  if (raw.source === 'preset') {
    if (typeof raw.presetId !== 'string' || raw.presetId === '') {
      fail(`action ${index} chart source has no presetId`);
    }
    return { kind: 'chart', presetId: raw.presetId };
  }
  if (raw.source === 'manual') {
    if (raw.manualRange !== undefined) {
      const combos = raw.manualRange;
      if (
        !Array.isArray(combos) ||
        combos.length !== 1326 ||
        !combos.every((entry) => Number.isFinite(entry))
      ) {
        fail(`action ${index} has an invalid manual range`);
      }
      return {
        kind: 'manual',
        value: { kind: 'holdem', combos: new Float32Array(combos as number[]) },
      };
    }
    if (raw.manualVariantRange !== undefined && variant !== 'holdem') {
      const range = variantRange(raw.manualVariantRange, variant);
      if (!range) fail(`action ${index} has an invalid manual variant range`);
      return { kind: 'manual', value: { kind: variant, range } };
    }
  }
  return { kind: 'carry' };
}

function actions(
  value: unknown,
  seatCount: number,
  variant: AnalyzerState['variant'],
  version: number,
): ActionRecord[] {
  if (!Array.isArray(value)) fail('actions must be a list');
  return value.map((raw, index) => {
    if (!isRecord(raw)) fail(`action ${index} is invalid`);
    if (typeof raw.street !== 'string' || typeof raw.kind !== 'string') {
      fail(`action ${index} has no street or kind`);
    }
    const seatId = integer(raw.seatId, `action ${index} seatId`);
    if (seatId >= seatCount) fail(`action ${index} names a missing seat`);
    const action: ActionRecord = {
      id: integer(raw.id, `action ${index} id`, 1),
      street: raw.street as ActionRecord['street'],
      seatId,
      kind: raw.kind as ActionRecord['kind'],
      amount: Number(raw.amount) || 0,
      range:
        version === SCHEMA_VERSION
          ? parseActionRange(raw.range, variant, index)
          : legacyActionRange(raw, variant, index),
    };
    if (Number.isFinite(Number(raw.raiseTo))) action.raiseTo = Number(raw.raiseTo);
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
      prior: serializePrior(seat.prior),
      fixedHand: seat.fixedHand,
      revealedHand: seat.revealedHand,
    })),
    buttonSeatId: state.buttonSeatId,
    smallBlind: state.smallBlind,
    bigBlind: state.bigBlind,
    ante: state.ante,
    board: state.board,
    actions: state.actions.map(({ range, ...action }) => ({
      ...action,
      range: serializeActionRange(range),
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
  if (raw.schemaVersion !== 1 && raw.schemaVersion !== 2 && raw.schemaVersion !== SCHEMA_VERSION) {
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
  const buttonSeatId = integer(raw.buttonSeatId, 'buttonSeatId');
  if (buttonSeatId >= raw.seats.length) fail('The button seat is outside the table.');
  let positions: Position[];
  try {
    positions = assignPositions(raw.seats.length, buttonSeatId);
  } catch {
    return fail('The spot has an invalid seat count or button.');
  }
  const base = createInitialAnalyzerState();
  const seats: AnalyzerSeatState[] = raw.seats.map((entry, index) => {
    if (!isRecord(entry)) fail(`seat ${index} is invalid`);
    if (typeof entry.label !== 'string') fail(`seat ${index} has no label`);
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
    let prior: PriorState;
    try {
      prior =
        version === SCHEMA_VERSION
          ? parsePriorState(entry.prior, variant, positions[index]!)
          : legacyPrior(entry, version, variant, positions[index]!);
    } catch (error) {
      return fail(`seat ${index}: ${(error as Error).message}`);
    }
    return {
      id: index,
      label: entry.label,
      stack: integer(entry.stack, `seat ${index} stack`),
      prior,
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
    buttonSeatId,
    smallBlind: integer(raw.smallBlind, 'smallBlind'),
    bigBlind: integer(raw.bigBlind, 'bigBlind'),
    ante: integer(raw.ante, 'ante'),
    board: board(raw.board),
    actions: actions(raw.actions, seats.length, variant, version),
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
  const { errors } = replayHand(toHandState(state));
  if (errors.length > 0) fail(errors[0].message);
  return state;
}
