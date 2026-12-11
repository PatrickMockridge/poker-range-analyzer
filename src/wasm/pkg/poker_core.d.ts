/* tslint:disable */
/* eslint-disable */

export class WasmEquitySession {
    free(): void;
    [Symbol.dispose](): void;
    accepted(): number;
    done(): boolean;
    failed(): number;
    finish(): Float64Array;
    constructor(weights: Uint8Array, fixed: Int16Array, board: Uint8Array, trials: number, seed: number);
    seed(): number;
    snapshot(): Float64Array;
    step(max_attempts: number): void;
    target(): number;
}

export class WasmEvSession {
    free(): void;
    [Symbol.dispose](): void;
    accepted(): number;
    base_contributions_sum(): number;
    candidate_call_amount(index: number): number;
    done(): boolean;
    failed(): number;
    finish(): Float64Array;
    constructor(hero_index: number, stack: Float64Array, total_committed: Float64Array, committed_street: Float64Array, all_in: Uint8Array, folded: Uint8Array, has_belief: Uint8Array, beliefs: Float32Array, fixed: Int16Array, profile_index: Uint16Array, profiles: Float64Array, board: Uint8Array, dead: Uint8Array, current_bet: number, layer_amounts: Float64Array, layer_offsets: Uint32Array, layer_players: Uint32Array, candidate_kind: Uint8Array, candidate_amount: Float64Array, trials: number, seed: number);
    seed(): number;
    step(max_attempts: number): void;
    target(): number;
    total_pot(): number;
}

export class WasmSidePotSession {
    free(): void;
    [Symbol.dispose](): void;
    accepted(): number;
    done(): boolean;
    failed(): number;
    finish(): Float64Array;
    constructor(has_belief: Uint8Array, beliefs: Float32Array, fixed: Int16Array, board: Uint8Array, dead: Uint8Array, layer_amounts: Float64Array, layer_offsets: Uint32Array, layer_players: Uint32Array, trials: number, seed: number);
    seed(): number;
    snapshot(): Float64Array;
    step(max_attempts: number): void;
    target(): number;
    total_pot(): number;
}

export class WasmVariantEquitySession {
    free(): void;
    [Symbol.dispose](): void;
    accepted(): number;
    done(): boolean;
    failed(): number;
    finish(): Float64Array;
    hi_lo(): boolean;
    constructor(omaha: boolean, hole_size: number, belief_offsets: Uint32Array, combo_ids: Uint32Array, weights: Float32Array, fixed: Int8Array, folded: Uint8Array, has_belief: Uint8Array, board: Uint8Array, dead: Uint8Array, layer_amounts: Float64Array, layer_offsets: Uint32Array, layer_players: Uint32Array, trials: number, seed: number);
    seed(): number;
    snapshot(): Float64Array;
    step(max_attempts: number): void;
    target(): number;
    total_pot(): number;
}

export class WasmVariantEvSession {
    free(): void;
    [Symbol.dispose](): void;
    accepted(): number;
    candidate_call_amount(index: number): number;
    done(): boolean;
    failed(): number;
    finish(): Float64Array;
    hero_call(): number;
    hi_lo(): boolean;
    constructor(omaha: boolean, hero_index: number, stack: Float64Array, total_committed: Float64Array, committed_street: Float64Array, all_in: Uint8Array, folded: Uint8Array, has_belief: Uint8Array, belief_offsets: Uint32Array, combo_ids: Uint32Array, weights: Float32Array, fixed: Int8Array, profile_index: Uint16Array, profiles: Float64Array, board: Uint8Array, dead: Uint8Array, current_bet: number, candidate_kind: Uint8Array, candidate_amount: Float64Array, candidate_raise_to: Float64Array, trials: number, seed: number);
    seed(): number;
    step(max_attempts: number): void;
    target(): number;
    total_pot(): number;
}

/**
 * [count, comboIds..., weights...] for the sampled post-draw belief.
 */
export function build_post_draw(combo_ids: Uint32Array, weights: Float32Array, draw_count: number, dead_lo: number, dead_hi: number, samples: number, seed: number): Float64Array;

export function combo_rank(cards: Uint8Array): number;

export function combo_unrank(id: number, hole_size: number): Uint8Array;

/**
 * Per combo: score, category, pairRank, tripsRank, maxSuit, flushDraw,
 * straightDraw, drawQuality, highCards, drawCountHint, bucket.
 */
export function draw_feature_packet(combo_ids: Uint32Array, hole_size: number): Float64Array;

export function evaluate5(a: number, b: number, c: number, d: number, e: number): number;

export function evaluate6(a: number, b: number, c: number, d: number, e: number, f: number): number;

export function evaluate7(a: number, b: number, c: number, d: number, e: number, f: number, g: number): number;

export function evaluate_best(cards: Uint8Array): number;

export function evaluate_omaha_high(hole: Uint8Array, board: Uint8Array): number;

export function evaluate_omaha_low(hole: Uint8Array, board: Uint8Array): number;

/**
 * Layout: [valid, category, percentile, bucket, drawFlags, overcards, score],
 * each of length 1326.
 */
export function holdem_feature_packet(board: Uint8Array): Float64Array;

export function low_none(): number;

export function mix_seed(seed: number): number;

/**
 * Per combo: highScore, highCategory, highBucket, lowScore, lowBucket,
 * twoWay, highDrawQuality, lowDrawQuality, policyBucket.
 */
export function omaha_feature_packet(combo_ids: Uint32Array, hole_size: number, board: Uint8Array): Float64Array;

/**
 * Next integers in [0, n), for oracle parity tests.
 */
export function rng_ints(seed: number, n: number, count: number): Uint32Array;

/**
 * First `count` values of the seeded stream, for oracle parity tests.
 */
export function rng_values(seed: number, count: number): Float64Array;

/**
 * Numeric part of outs-vs-field: [baseline, trialsPerCandidate, count,
 * (card, equity) * count]. Tags and labels are built in TypeScript.
 */
export function run_outs(hero: Uint8Array, board: Uint8Array, villain_weights: Uint8Array, villain_fixed: Int16Array, seed: number, max_evaluations: number): Float64Array;

export function straight_high(mask: number): number;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_wasmequitysession_free: (a: number, b: number) => void;
    readonly __wbg_wasmevsession_free: (a: number, b: number) => void;
    readonly __wbg_wasmsidepotsession_free: (a: number, b: number) => void;
    readonly __wbg_wasmvariantequitysession_free: (a: number, b: number) => void;
    readonly __wbg_wasmvariantevsession_free: (a: number, b: number) => void;
    readonly build_post_draw: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number) => void;
    readonly combo_rank: (a: number, b: number, c: number) => void;
    readonly combo_unrank: (a: number, b: number, c: number) => void;
    readonly draw_feature_packet: (a: number, b: number, c: number, d: number) => void;
    readonly evaluate6: (a: number, b: number, c: number, d: number, e: number, f: number) => number;
    readonly evaluate_best: (a: number, b: number) => number;
    readonly evaluate_omaha_high: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly evaluate_omaha_low: (a: number, b: number, c: number, d: number, e: number) => void;
    readonly holdem_feature_packet: (a: number, b: number, c: number) => void;
    readonly low_none: () => number;
    readonly mix_seed: (a: number) => number;
    readonly omaha_feature_packet: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly rng_ints: (a: number, b: number, c: number, d: number) => void;
    readonly rng_values: (a: number, b: number, c: number) => void;
    readonly run_outs: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number) => void;
    readonly straight_high: (a: number) => number;
    readonly wasmequitysession_accepted: (a: number) => number;
    readonly wasmequitysession_done: (a: number) => number;
    readonly wasmequitysession_failed: (a: number) => number;
    readonly wasmequitysession_finish: (a: number, b: number) => void;
    readonly wasmequitysession_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number) => void;
    readonly wasmequitysession_seed: (a: number) => number;
    readonly wasmequitysession_snapshot: (a: number, b: number) => void;
    readonly wasmequitysession_step: (a: number, b: number, c: number) => void;
    readonly wasmequitysession_target: (a: number) => number;
    readonly wasmevsession_accepted: (a: number) => number;
    readonly wasmevsession_base_contributions_sum: (a: number) => number;
    readonly wasmevsession_candidate_call_amount: (a: number, b: number) => number;
    readonly wasmevsession_done: (a: number) => number;
    readonly wasmevsession_failed: (a: number) => number;
    readonly wasmevsession_finish: (a: number, b: number) => void;
    readonly wasmevsession_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number, t: number, u: number, v: number, w: number, x: number, y: number, z: number, a1: number, b1: number, c1: number, d1: number, e1: number, f1: number, g1: number, h1: number, i1: number, j1: number, k1: number, l1: number, m1: number) => void;
    readonly wasmevsession_seed: (a: number) => number;
    readonly wasmevsession_step: (a: number, b: number, c: number) => void;
    readonly wasmevsession_target: (a: number) => number;
    readonly wasmevsession_total_pot: (a: number) => number;
    readonly wasmsidepotsession_accepted: (a: number) => number;
    readonly wasmsidepotsession_done: (a: number) => number;
    readonly wasmsidepotsession_failed: (a: number) => number;
    readonly wasmsidepotsession_finish: (a: number, b: number) => void;
    readonly wasmsidepotsession_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number) => void;
    readonly wasmsidepotsession_seed: (a: number) => number;
    readonly wasmsidepotsession_snapshot: (a: number, b: number) => void;
    readonly wasmsidepotsession_step: (a: number, b: number, c: number) => void;
    readonly wasmsidepotsession_target: (a: number) => number;
    readonly wasmsidepotsession_total_pot: (a: number) => number;
    readonly wasmvariantequitysession_accepted: (a: number) => number;
    readonly wasmvariantequitysession_done: (a: number) => number;
    readonly wasmvariantequitysession_failed: (a: number) => number;
    readonly wasmvariantequitysession_finish: (a: number, b: number) => void;
    readonly wasmvariantequitysession_hi_lo: (a: number) => number;
    readonly wasmvariantequitysession_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number, t: number, u: number, v: number, w: number, x: number, y: number, z: number, a1: number) => void;
    readonly wasmvariantequitysession_seed: (a: number) => number;
    readonly wasmvariantequitysession_snapshot: (a: number, b: number) => void;
    readonly wasmvariantequitysession_step: (a: number, b: number, c: number) => void;
    readonly wasmvariantequitysession_target: (a: number) => number;
    readonly wasmvariantequitysession_total_pot: (a: number) => number;
    readonly wasmvariantevsession_candidate_call_amount: (a: number, b: number) => number;
    readonly wasmvariantevsession_done: (a: number) => number;
    readonly wasmvariantevsession_failed: (a: number) => number;
    readonly wasmvariantevsession_finish: (a: number, b: number) => void;
    readonly wasmvariantevsession_hero_call: (a: number) => number;
    readonly wasmvariantevsession_hi_lo: (a: number) => number;
    readonly wasmvariantevsession_new: (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, j: number, k: number, l: number, m: number, n: number, o: number, p: number, q: number, r: number, s: number, t: number, u: number, v: number, w: number, x: number, y: number, z: number, a1: number, b1: number, c1: number, d1: number, e1: number, f1: number, g1: number, h1: number, i1: number, j1: number, k1: number, l1: number, m1: number, n1: number) => void;
    readonly wasmvariantevsession_seed: (a: number) => number;
    readonly wasmvariantevsession_step: (a: number, b: number, c: number) => void;
    readonly wasmvariantevsession_target: (a: number) => number;
    readonly evaluate7: (a: number, b: number, c: number, d: number, e: number, f: number, g: number) => number;
    readonly wasmvariantevsession_accepted: (a: number) => number;
    readonly wasmvariantevsession_total_pot: (a: number) => number;
    readonly evaluate5: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number) => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;
