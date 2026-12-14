import { CLASS_COUNT, classComboCount } from '../cards';
import { preflopPercentile } from '../belief/preflopStrength';
import type { Position } from '../hand/types';
import { PRESETS, PRESETS_BY_ID, presetRange } from '../presets';
import { weightedComboCount, type RangeWeights } from '../range';
import { VARIANT_PRESETS, VARIANT_PRESETS_BY_ID, variantPresetAsRange } from '../variant/presets';
import type { VariantId, VariantPatternEntry, VariantRange } from '../variant/types';

export type PriorAction = 'open' | 'defend' | '3bet';

export interface PriorInputs {
  variant: VariantId;
  position: Position;
  action: PriorAction;
  vs?: Position;
  /** Effective stack in big blinds. Bucketed to 20-BB steps before use. */
  stackBb: number;
}

export interface PriorMeta {
  modelVersion: 1;
  /** Whether the support came from the model threshold or an authored chart support. */
  basis: 'model' | 'chart';
  /** Model: order-position threshold. Chart: order position of the support core boundary. */
  threshold: number;
  /** Model: mix-band width. Chart/variant: fraction of the support in the taper. */
  band: number;
  /** Fraction of the support held at full weight (chart and variant taper). */
  core?: number;
  /** Effective combos in the derived range; null when the caller expands a sparse variant. */
  combos: number | null;
  /** Number of entries with a partial weight. */
  mixed: number;
}

export interface HoldemPriorResult {
  weights: RangeWeights;
  meta: PriorMeta;
}

export interface VariantPriorResult {
  range: VariantRange;
  meta: PriorMeta;
}

const CLASS_COUNT_MINUS_ONE = CLASS_COUNT - 1;

/**
 * Chart-derived class order.
 *
 * Design: the raw preflop percentile ranks speculative suited hands below offsuit broadways the
 * charts exclude, so the order is dominated by how often the charts include a class. The
 * percentile is a tie-break and a small smoothing term. The result is deterministic and static.
 *
 * @spec L-PRIOR
 */
const CLASS_ORDER = (() => {
  const inclusion = new Float64Array(CLASS_COUNT);
  for (const preset of PRESETS) {
    const weights = presetRange(preset.id);
    for (let id = 0; id < CLASS_COUNT; id++) {
      if (weights[id] > 0) inclusion[id] += 1;
    }
  }
  const order = Array.from({ length: CLASS_COUNT }, (_, id) => id);
  const score = (id: number): number =>
    0.85 * (inclusion[id]! / PRESETS.length) + 0.15 * preflopPercentile(id);
  order.sort((a, b) => score(b) - score(a) || preflopPercentile(b) - preflopPercentile(a) || a - b);
  const position = new Float64Array(CLASS_COUNT);
  order.forEach((id, index) => {
    position[id] = 1 - index / CLASS_COUNT_MINUS_ONE;
  });
  return position;
})();

function smoothstep(x: number): number {
  const clamped = Math.max(0, Math.min(1, x));
  return clamped * clamped * (3 - 2 * clamped);
}

function holdemFrequency(orderPosition: number, threshold: number, band: number): number {
  return smoothstep((orderPosition - threshold) / band + 0.5);
}

function bandForAction(action: PriorAction): number {
  if (action === 'defend') return 0.15;
  if (action === '3bet') return 0.08;
  return 0.12;
}

function holdemMass(threshold: number, band: number): number {
  let mass = 0;
  for (let id = 0; id < CLASS_COUNT; id++) {
    const weight = holdemFrequency(CLASS_ORDER[id]!, threshold, band);
    if (weight > 0) mass += weight * classComboCount(id);
  }
  return mass;
}

function calibrateThreshold(targetCombos: number, band: number): number {
  let lo = -0.2;
  let hi = 1.2;
  for (let step = 0; step < 40; step++) {
    const mid = (lo + hi) / 2;
    if (holdemMass(mid, band) > targetCombos) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

interface HoldemPriorProfile {
  threshold: number;
  band: number;
}

/**
 * Precomputed thresholds for the 14 Hold'em charts. Each chart's combo breadth is the target;
 * the threshold is solved once so the computed model has the same breadth at 100 BB.
 *
 * @spec L-PRIOR
 */
const HOLDEM_PROFILES: ReadonlyMap<string, HoldemPriorProfile> = new Map(
  PRESETS.map((preset) => {
    const band = bandForAction(preset.action);
    return [
      preset.id,
      { band, threshold: calibrateThreshold(weightedComboCount(presetRange(preset.id)), band) },
    ];
  }),
);

function candidatePresetIds(input: PriorInputs, prefix = ''): string[] {
  const p = prefix ? `${prefix}_` : '';
  const vs = input.vs ?? 'BTN';
  if (input.action === 'open') {
    return [`${p}${input.position}_open`];
  }
  if (input.action === 'defend') {
    return [
      `${p}${input.position}_defend_vs_${vs}`,
      `${p}BB_defend_vs_${vs}`,
      `${p}BB_defend_vs_BTN`,
      `${p}BB_defend_vs_SB`,
    ];
  }
  return [
    `${p}${input.position}_3bet_vs_${vs}`,
    `${p}${input.position}_3bet_vs_BTN`,
    `${p}BB_3bet_vs_${vs}`,
    `${p}BB_3bet_vs_BTN`,
    `${p}SB_3bet_vs_BTN`,
    `${p}BB_3bet_vs_SB`,
  ];
}

function resolveHoldemPreset(input: PriorInputs): string {
  for (const id of candidatePresetIds(input)) {
    if (PRESETS_BY_ID.has(id)) return id;
  }
  if (input.action === 'open') return 'BTN_open';
  return input.action === '3bet' ? 'BB_3bet_vs_BTN' : 'BB_defend_vs_BTN';
}

function resolveVariantPreset(input: PriorInputs): string {
  const prefix = input.variant === 'omaha-hilo' ? 'omaha' : 'draw';
  for (const id of candidatePresetIds(input, prefix)) {
    if (VARIANT_PRESETS_BY_ID.has(id)) return id;
  }
  const fallback = VARIANT_PRESETS.find(
    (preset) => preset.variant === input.variant && preset.action === input.action,
  );
  const any = VARIANT_PRESETS.find((preset) => preset.variant === input.variant);
  return (fallback ?? any)!.id;
}

function bucketStackBb(stackBb: number): number {
  if (!Number.isFinite(stackBb) || stackBb <= 0) return 100;
  return Math.max(20, Math.min(300, Math.round(stackBb / 20) * 20));
}

function stackShift(stackBb: number): number {
  return Math.max(-1.5, Math.min(1.5, Math.log2(bucketStackBb(stackBb) / 100)));
}

/**
 * Derive a frequency-weighted Hold'em opening range.
 *
 * Design: a chart-calibrated threshold sets breadth; a smooth band around the threshold turns
 * boundary classes into mixed frequencies. Stack depth shifts the threshold and widens the band
 * slightly. Pure and deterministic (`L-PRIOR`).
 *
 * @spec L-PRIOR
 */
export function deriveHoldemPrior(input: PriorInputs): HoldemPriorResult {
  const presetId = resolveHoldemPreset(input);
  const profile = HOLDEM_PROFILES.get(presetId)!;
  const shift = stackShift(input.stackBb);
  const threshold = profile.threshold - 0.015 * shift;
  const band = Math.max(0.04, Math.min(0.3, profile.band + 0.01 * shift));
  const weights = new Uint8Array(CLASS_COUNT);
  let combos = 0;
  let mixed = 0;
  for (let id = 0; id < CLASS_COUNT; id++) {
    const weight = Math.round(100 * holdemFrequency(CLASS_ORDER[id]!, threshold, band));
    weights[id] = weight;
    if (weight > 0) combos += (weight / 100) * classComboCount(id);
    if (weight > 0 && weight < 100) mixed += 1;
  }
  return {
    weights,
    meta: { modelVersion: 1, basis: 'model', threshold, band, combos, mixed },
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function chartCoreFraction(stackBb: number): number {
  return clamp(0.6 - 0.05 * stackShift(stackBb), 0.35, 0.85);
}

/**
 * Derive a frequency-weighted Hold'em range from an authored chart's exact support.
 *
 * Design: the chart decides which classes are in the range; the same boundary taper used by the
 * variant model turns the weakest part of that support into partial weights. Authored `:NN`
 * weights are preserved. This removes the binary 100/0 Chart source while keeping the chart's
 * exact support. Pure and deterministic (`L-PRIOR`).
 *
 * @spec L-PRIOR
 */
export function deriveHoldemChartPrior(
  input: PriorInputs,
  chartId?: string | null,
): HoldemPriorResult {
  const presetId = chartId && PRESETS_BY_ID.has(chartId) ? chartId : resolveHoldemPreset(input);
  const base = presetRange(presetId);
  const supported: Array<{ id: number; position: number; authored: number }> = [];
  for (let id = 0; id < CLASS_COUNT; id++) {
    const authored = base[id]!;
    if (authored > 0) supported.push({ id, position: CLASS_ORDER[id]!, authored });
  }
  supported.sort((a, b) => b.position - a.position || a.id - b.id);
  const total = supported.length;
  const coreFraction = chartCoreFraction(input.stackBb);
  const core = Math.max(1, Math.floor(total * coreFraction));
  const weights = new Uint8Array(CLASS_COUNT);
  let combos = 0;
  let mixed = 0;
  for (let index = 0; index < total; index++) {
    const entry = supported[index]!;
    let taper = 1;
    if (index >= core && total > core) {
      const x = (index - core + 1) / (total - core);
      taper = 1 - 0.75 * smoothstep(x);
    }
    const weight = Math.max(1, Math.min(100, Math.round(entry.authored * taper)));
    weights[entry.id] = weight;
    combos += (weight / 100) * classComboCount(entry.id);
    if (weight < 100) mixed += 1;
  }
  const boundary = supported[Math.min(core, total - 1)];
  return {
    weights,
    meta: {
      modelVersion: 1,
      basis: 'chart',
      threshold: boundary?.position ?? 0,
      band: 1 - coreFraction,
      core: coreFraction,
      combos,
      mixed,
    },
  };
}

const VARIANT_PRESET_RANGES = new Map<string, VariantRange>();

function variantEntries(preset: (typeof VARIANT_PRESETS)[number]): VariantRange {
  const cached = VARIANT_PRESET_RANGES.get(preset.id);
  if (cached) return cached;
  const range = variantPresetAsRange(preset);
  VARIANT_PRESET_RANGES.set(preset.id, range);
  return range;
}

function taperVariantPreset(
  input: PriorInputs,
  presetId: string,
  basis: 'model' | 'chart',
): VariantPriorResult {
  if (input.variant === 'holdem') {
    throw new Error("deriveVariantPrior does not handle Hold'em");
  }
  const preset = VARIANT_PRESETS_BY_ID.get(presetId);
  if (!preset || preset.variant !== input.variant) {
    throw new Error(`Unknown variant preset for ${input.variant}: ${presetId}`);
  }
  const entries = variantEntries(preset).entries.filter(
    (entry): entry is VariantPatternEntry => entry.kind === 'pattern',
  );
  const total = entries.length;
  const coreFraction = chartCoreFraction(input.stackBb);
  const core = Math.max(1, Math.floor(total * coreFraction));
  const mixedEntries: VariantPatternEntry[] = entries.map((entry, index) => {
    if (index < core || total === core) return { ...entry, weight: 100 };
    const x = (index - core + 1) / (total - core);
    const weight = Math.max(40, Math.round(100 - 60 * Math.min(1, x)));
    return { ...entry, weight };
  });
  const range: VariantRange = { variant: input.variant, entries: mixedEntries };
  return {
    range,
    meta: {
      modelVersion: 1,
      basis,
      threshold: coreFraction,
      band: 1 - coreFraction,
      core: coreFraction,
      combos: null,
      mixed: mixedEntries.filter((entry) => entry.weight < 100).length,
    },
  };
}

/**
 * Derive a frequency-weighted variant range from the variant chart's pattern support.
 *
 * Design: keep the source chart's support and taper its weakest patterns; stack depth adjusts how
 * much of the support is tapered. Pure and deterministic (`L-PRIOR`).
 *
 * @spec L-PRIOR
 */
export function deriveVariantPrior(input: PriorInputs): VariantPriorResult {
  return taperVariantPreset(input, resolveVariantPreset(input), 'model');
}

/**
 * Derive a frequency-weighted variant range from a named chart's exact support.
 *
 * @spec L-PRIOR
 */
export function deriveVariantChartPrior(
  input: PriorInputs,
  chartId?: string | null,
): VariantPriorResult {
  const preset = chartId ? VARIANT_PRESETS_BY_ID.get(chartId) : undefined;
  const presetId =
    preset && preset.variant === input.variant ? preset.id : resolveVariantPreset(input);
  return taperVariantPreset(input, presetId, 'chart');
}

/**
 * Derive a prior from the model for any supported variant.
 *
 * @spec L-PRIOR
 */
export function derivePrior(input: PriorInputs): HoldemPriorResult | VariantPriorResult {
  return input.variant === 'holdem' ? deriveHoldemPrior(input) : deriveVariantPrior(input);
}

/**
 * Derive a frequency-weighted prior from an authored chart's exact support.
 *
 * @spec L-PRIOR
 */
export function deriveChartPrior(
  input: PriorInputs,
  chartId?: string | null,
): HoldemPriorResult | VariantPriorResult {
  return input.variant === 'holdem'
    ? deriveHoldemChartPrior(input, chartId)
    : deriveVariantChartPrior(input, chartId);
}
