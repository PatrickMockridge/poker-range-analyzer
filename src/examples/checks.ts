import { conditionHand } from '../engine/belief/conditioning';
import { conditionDrawHand } from '../engine/belief/conditioningDraw';
import { conditionVariantHand } from '../engine/belief/conditioningVariant';
import { DrawFeatureCache } from '../engine/belief/drawFeatures';
import { BoardFeatureCache } from '../engine/belief/features';
import { OmahaFeatureCache } from '../engine/belief/omahaFeatures';
import { formatCard } from '../engine/cards';
import { runCandidateEv } from '../engine/ev/candidateEv';
import { runVariantCandidateEv } from '../engine/ev/variantCandidateEv';
import { replayHand } from '../engine/hand/replay';
import { runSidePotEquity } from '../engine/equity/sidePotEquity';
import { runVariantEquity } from '../engine/equity/variantEquity';
import type { SparseBelief } from '../engine/variant/types';
import type { AnalyzerState, Precision } from '../state/analyzerReducer';
import { toHandState } from '../state/analyzerReducer';
import {
  buildDecision,
  buildHoldemEquityConfig,
  buildHoldemEvConfig,
  buildVariantCandidates,
  buildVariantEquityConfig,
  buildVariantEvConfig,
  profileMap,
} from '../state/jobConfigs';
import { isDrillScenario, SCENARIOS } from './index';
import { compileScenario } from './scenario';
import type { ScenarioDefinition } from './types';

export interface ExampleCheckOptions {
  seed: number;
  trials: number;
}

export interface EquityRow {
  id: number;
  label: string;
  equity: number;
  chipsEv: number;
  win: number;
  tie: number;
  ci95: number;
  highEquity?: number;
  lowEquity?: number;
  scoop?: number;
  quartered?: number;
}

export type EvKind = 'fold' | 'check' | 'call' | 'bet' | 'raise';

export interface EvRow {
  label: string;
  kind: EvKind;
  ev: number;
  ci95: number;
  foldEquity: number;
  calledEv: number;
  requiredEquity?: number;
  /** Chips added by the hero for a call candidate. */
  callAmount?: number;
  /** Sampled all-fold frequency (Hold'em); the fold branch probability for variants. */
  allFoldProbability?: number;
  /** Average payoff when the aggressive branch folds everyone out. */
  foldPayoff?: number;
  heroHighShare?: number;
  heroLowShare?: number;
}

export type SensitivityMode = 'ev' | 'equity' | 'fixed';

export interface SensitivityRow {
  label: string;
  callEv: number | null;
  checkEv: number | null;
  aggressiveEv: number | null;
  aggressiveLabel: string | null;
  foldEquity: number | null;
  equity: number | null;
  chips: number | null;
  ci95: number | null;
}

export interface SensitivityBlock {
  mode: SensitivityMode;
  note?: string;
  profiles: SensitivityRow[];
  trust: SensitivityRow[];
}

export interface SeedSweepRow {
  seed: number;
  checkEv: number | null;
  callEv: number | null;
  aggressiveEv: number | null;
  aggressiveLabel: string | null;
  foldEquity: number | null;
  ci95: number | null;
}

export interface DrawExchangeSummary {
  seat: string;
  discardCount: number;
  /** Exact discards when known; omitted when the model sampled them. */
  discards?: string;
  /** Exact replacements when known; omitted when the model sampled them. */
  replacements?: string;
}

export interface ScenarioNumbers {
  scenarioId: string;
  title: string;
  variant: AnalyzerState['variant'];
  street: string;
  toActLabel: string | null;
  toActId: number | null;
  handOver: boolean;
  multiPot: boolean;
  pot: number;
  actionCount: number;
  seed: number;
  trials: number;
  equity: EquityRow[];
  ev?: EvRow[];
  sensitivity?: SensitivityBlock;
  seedSweep?: SeedSweepRow[];
  draws?: DrawExchangeSummary[];
}

export const EXAMPLE_CHECKS: Record<string, ExampleCheckOptions> = {
  'holdem-aa-vs-kk': { seed: 20261211, trials: 20_000 },
  'holdem-turn-semi-bluff': { seed: 20261212, trials: 10_000 },
  'holdem-river-second-pair': { seed: 20261213, trials: 10_000 },
  'omaha-quartering': { seed: 20261214, trials: 8000 },
  'omaha-split-scoop': { seed: 20261215, trials: 8000 },
  'draw-pat-flush-value': { seed: 20261216, trials: 10_000 },
  'draw-missed-flush-bluff': { seed: 20261217, trials: 10_000 },
  'holdem-sidepot-river-seven': { seed: 20261218, trials: 10_000 },
  'drill-holdem-ak-facing-threebet': { seed: 20261219, trials: 6000 },
  'drill-holdem-bb-k9s-vs-btn': { seed: 20261220, trials: 6000 },
  'drill-holdem-cbet-dry-king': { seed: 20261221, trials: 6000 },
  'drill-holdem-turn-combo-draw-price': { seed: 20261222, trials: 6000 },
  'drill-holdem-river-ace-blocker': { seed: 20261223, trials: 6000 },
  'drill-holdem-thin-value-river': { seed: 20261224, trials: 6000 },
  'drill-omaha-nut-low-turn-price': { seed: 20261225, trials: 6000 },
  'drill-omaha-low-only-paired-board': { seed: 20261226, trials: 6000 },
  'drill-omaha-quartering-river-call': { seed: 20261227, trials: 6000 },
  'drill-draw-pat-two-pair-value': { seed: 20261228, trials: 8000 },
  'drill-draw-pair-vs-three-card-draw': { seed: 20261229, trials: 8000 },
  'drill-draw-bluffcatch-two-card-draw': { seed: 20261230, trials: 8000 },
};

function drawSamplesFor(precision: Precision): number {
  if (precision === 'fast') return 150;
  if (precision === 'precise') return 1200;
  return 400;
}

function compiled(def: ScenarioDefinition): AnalyzerState {
  const result = compileScenario(def);
  if (!result.state) {
    throw new Error(`${def.id}: ${result.errors.join('; ') || 'could not compile'}`);
  }
  return result.state;
}

function replayed(state: AnalyzerState) {
  const hand = toHandState(state);
  const { replay, errors } = replayHand(hand);
  if (errors.length > 0) {
    throw new Error(`${state.variant}: ${errors.map((error) => error.code).join(', ')}`);
  }
  return { hand, replay };
}

function holdemNumbers(
  state: AnalyzerState,
  replay: ReturnType<typeof replayHand>['replay'],
  options: ExampleCheckOptions,
): { equity: EquityRow[]; ev?: EvRow[] } {
  const profiles = new Map(Object.entries(state.profiles));
  const conditioning = conditionHand({
    hand: toHandState(state),
    replay,
    profiles,
    featureCache: new BoardFeatureCache(),
    trust: state.trust,
  });
  const equityResult = runSidePotEquity(
    buildHoldemEquityConfig(state, replay, conditioning, options),
  );
  const equity = equityResult.players.map((player) => ({
    id: player.id,
    label: player.label,
    equity: player.equity,
    chipsEv: player.chipsEv,
    win: player.win,
    tie: player.tie,
    ci95: player.ci95,
  }));

  const { decision } = buildDecision(state, replay);
  if (!decision) return { equity };
  const report = runCandidateEv({
    ...buildHoldemEvConfig(state, replay, conditioning, decision, options),
    profiles: profileMap(Object.values(state.profiles)),
  });
  const ev = report.candidates.map((candidate) => {
    const kind = candidate.candidate.kind;
    const aggressive = kind === 'bet' || kind === 'raise';
    return {
      label: candidate.candidate.label ?? kind,
      kind,
      ev: candidate.ev,
      ci95: candidate.ci95,
      foldEquity: candidate.foldEquity,
      calledEv: candidate.calledEv,
      requiredEquity: candidate.requiredEquity,
      ...(kind === 'call' && candidate.callAmount !== undefined
        ? { callAmount: candidate.callAmount }
        : {}),
      ...(aggressive
        ? {
            allFoldProbability: 1 - candidate.callProbability,
            foldPayoff: report.totalPot,
          }
        : {}),
    };
  });
  return { equity, ev };
}

function variantBeliefs(
  state: AnalyzerState,
  replay: ReturnType<typeof replayHand>['replay'],
): SparseBelief[] {
  const hand = toHandState(state);
  const profiles = new Map(Object.entries(state.profiles));
  if (state.variant === 'omaha-hilo') {
    const conditioning = conditionVariantHand({
      hand,
      replay,
      profiles,
      featureCache: new OmahaFeatureCache(),
      trust: state.trust,
    });
    return conditioning.seats.map((timeline) => timeline.current);
  }
  const conditioning = conditionDrawHand({
    hand,
    replay,
    profiles,
    featureCache: new DrawFeatureCache(),
    trust: state.trust,
    samplesPerDraw: drawSamplesFor(state.ui.precision),
  });
  return conditioning.seats.map((timeline) => timeline.current);
}

function variantNumbers(
  state: AnalyzerState,
  replay: ReturnType<typeof replayHand>['replay'],
  options: ExampleCheckOptions,
): { equity: EquityRow[]; ev?: EvRow[] } {
  const beliefs = variantBeliefs(state, replay);
  const equityResult = runVariantEquity(buildVariantEquityConfig(state, replay, beliefs, options));
  const equity = equityResult.players.map((player) => ({
    id: player.id,
    label: player.label,
    equity: player.equity,
    chipsEv: player.chipsEv,
    win: player.win,
    tie: player.tie,
    ci95: player.ci95,
    ...(state.variant === 'omaha-hilo'
      ? {
          highEquity: player.highEquity,
          lowEquity: player.lowEquity,
          scoop: player.scoop,
          quartered: player.quartered,
        }
      : {}),
  }));

  const heroId = replay.toAct;
  if (heroId === null) return { equity };
  const candidates = buildVariantCandidates(state, replay, heroId);
  if (candidates.length === 0) return { equity };
  const report = runVariantCandidateEv({
    ...buildVariantEvConfig(state, replay, beliefs, heroId, candidates, options),
    profiles: profileMap(Object.values(state.profiles)),
  });
  const ev = report.candidates.map((candidate) => {
    const aggressive = candidate.kind === 'bet' || candidate.kind === 'raise';
    return {
      label: candidate.label,
      kind: candidate.kind,
      ev: candidate.ev,
      ci95: candidate.ci95,
      foldEquity: candidate.foldEquity,
      calledEv: candidate.calledEv,
      requiredEquity: candidate.requiredEquity,
      ...(candidate.kind === 'call'
        ? { callAmount: candidates.find((entry) => entry.id === candidate.id)?.amount }
        : {}),
      ...(aggressive
        ? {
            allFoldProbability: candidate.foldEquity,
            foldPayoff: candidate.foldEv,
          }
        : {}),
      ...(state.variant === 'omaha-hilo'
        ? {
            heroHighShare: candidate.heroHighShare,
            heroLowShare: candidate.heroLowShare,
          }
        : {}),
    };
  });
  return { equity, ev };
}

export function measureScenario(
  def: ScenarioDefinition,
  options: ExampleCheckOptions = EXAMPLE_CHECKS[def.id] ?? { seed: 1, trials: 5000 },
): ScenarioNumbers {
  const state = compiled(def);
  const { replay } = replayed(state);
  const numbers =
    state.variant === 'holdem'
      ? holdemNumbers(state, replay, options)
      : variantNumbers(state, replay, options);
  const pot = replay.contributions.reduce((sum, chips) => sum + chips, 0);
  const worked = !isDrillScenario(def.id);
  const draws = state.actions
    .filter(
      (action) =>
        action.kind === 'draw' &&
        action.draw &&
        (action.draw.discardCount > 0 || (action.draw.discards?.length ?? 0) > 0),
    )
    .map((action) => ({
      seat: state.seats[action.seatId]?.label ?? `Seat ${action.seatId}`,
      discardCount: action.draw!.discardCount,
      discards: action.draw!.discards?.map(formatCard).join(' '),
      replacements: action.draw!.replacements?.map(formatCard).join(' '),
    }));
  return {
    scenarioId: def.id,
    title: def.title,
    variant: state.variant,
    street: replay.street,
    toActLabel: replay.toAct !== null ? (state.seats[replay.toAct]?.label ?? null) : null,
    toActId: replay.toAct,
    handOver: replay.handOver,
    multiPot: replay.pot.layers.length > 1,
    pot,
    actionCount: state.actions.length,
    seed: options.seed,
    trials: options.trials,
    equity: numbers.equity,
    ev: numbers.ev,
    sensitivity: worked ? measureSensitivity(def, options) : undefined,
    seedSweep: worked ? measureSeedSweep(def, options) : undefined,
    draws: draws.length > 0 ? draws : undefined,
  };
}

const SENSITIVITY_PROFILES = ['balanced', 'tight', 'lag', 'passive', 'station', 'bluffy'] as const;
const SENSITIVITY_TRUST = [0, 0.25, 0.5, 0.8, 1] as const;
const INSPECTED_SEAT = 1;

const SEED_SWEEP: Record<string, readonly number[]> = {
  'holdem-turn-semi-bluff': [20261212, 20261213, 20261214, 20261215, 20261216],
  'holdem-river-second-pair': [20261213, 20261214, 20261215, 20261216, 20261217],
};

type Summary = Omit<SensitivityRow, 'label'>;

function emptySummary(): Summary {
  return {
    callEv: null,
    checkEv: null,
    aggressiveEv: null,
    aggressiveLabel: null,
    foldEquity: null,
    equity: null,
    chips: null,
    ci95: null,
  };
}

function holdemEvSummary(state: AnalyzerState, options: ExampleCheckOptions): Summary {
  const { replay } = replayed(state);
  const profiles = new Map(Object.entries(state.profiles));
  const conditioning = conditionHand({
    hand: toHandState(state),
    replay,
    profiles,
    featureCache: new BoardFeatureCache(),
    trust: state.trust,
  });
  const { decision } = buildDecision(state, replay);
  if (!decision) return emptySummary();
  const report = runCandidateEv({
    ...buildHoldemEvConfig(state, replay, conditioning, decision, options),
    profiles: profileMap(Object.values(state.profiles)),
  });
  const call = report.candidates.find((candidate) => candidate.candidate.kind === 'call');
  const check = report.candidates.find((candidate) => candidate.candidate.kind === 'check');
  const aggressive = report.candidates
    .filter(
      (candidate) => candidate.candidate.kind === 'bet' || candidate.candidate.kind === 'raise',
    )
    .sort((a, b) => b.ev - a.ev)[0];
  return {
    ...emptySummary(),
    callEv: call?.ev ?? null,
    checkEv: check?.ev ?? null,
    aggressiveEv: aggressive?.ev ?? null,
    aggressiveLabel: aggressive?.candidate.label ?? null,
    foldEquity: aggressive?.foldEquity ?? null,
    ci95: aggressive?.ci95 ?? null,
  };
}

function variantEvSummary(state: AnalyzerState, options: ExampleCheckOptions): Summary {
  const { replay } = replayed(state);
  const heroId = replay.toAct;
  if (heroId === null) return emptySummary();
  const beliefs = variantBeliefs(state, replay);
  const candidates = buildVariantCandidates(state, replay, heroId);
  if (candidates.length === 0) return emptySummary();
  const report = runVariantCandidateEv({
    ...buildVariantEvConfig(state, replay, beliefs, heroId, candidates, options),
    profiles: profileMap(Object.values(state.profiles)),
  });
  const call = report.candidates.find((candidate) => candidate.kind === 'call');
  const check = report.candidates.find((candidate) => candidate.kind === 'check');
  const aggressive = report.candidates
    .filter((candidate) => candidate.kind === 'bet' || candidate.kind === 'raise')
    .sort((a, b) => b.ev - a.ev)[0];
  return {
    ...emptySummary(),
    callEv: call?.ev ?? null,
    checkEv: check?.ev ?? null,
    aggressiveEv: aggressive?.ev ?? null,
    aggressiveLabel: aggressive?.label ?? null,
    foldEquity: aggressive?.foldEquity ?? null,
    ci95: aggressive?.ci95 ?? null,
  };
}

function equitySummary(state: AnalyzerState, options: ExampleCheckOptions): Summary {
  const { replay } = replayed(state);
  if (state.variant === 'holdem') {
    const profiles = new Map(Object.entries(state.profiles));
    const conditioning = conditionHand({
      hand: toHandState(state),
      replay,
      profiles,
      featureCache: new BoardFeatureCache(),
      trust: state.trust,
    });
    const result = runSidePotEquity(buildHoldemEquityConfig(state, replay, conditioning, options));
    const hero = result.players[0];
    return {
      ...emptySummary(),
      equity: hero?.equity ?? null,
      chips: hero?.chipsEv ?? null,
      ci95: hero?.ci95 ?? null,
    };
  }
  const beliefs = variantBeliefs(state, replay);
  const result = runVariantEquity(buildVariantEquityConfig(state, replay, beliefs, options));
  const hero = result.players[0];
  return {
    ...emptySummary(),
    equity: hero?.equity ?? null,
    chips: hero?.chipsEv ?? null,
    ci95: hero?.ci95 ?? null,
  };
}

function summaryFor(
  state: AnalyzerState,
  options: ExampleCheckOptions,
  mode: SensitivityMode,
): Summary {
  if (mode === 'equity') return equitySummary(state, options);
  return state.variant === 'holdem'
    ? holdemEvSummary(state, options)
    : variantEvSummary(state, options);
}

function sensitivityMode(
  def: ScenarioDefinition,
  replay: ReturnType<typeof replayHand>['replay'],
): SensitivityMode {
  if (replay.handOver || replay.toAct === null) {
    return def.seats.every((seat) => seat.holeCards !== undefined) ? 'fixed' : 'equity';
  }
  return 'ev';
}

function measureSensitivity(
  def: ScenarioDefinition,
  options: ExampleCheckOptions,
): SensitivityBlock {
  const state = compiled(def);
  const { replay } = replayed(state);
  const mode = sensitivityMode(def, replay);
  if (mode === 'fixed') {
    return {
      mode,
      note: 'All hands are fixed; profile and trust cannot move these numbers. The interval reflects the runout sample.',
      profiles: [],
      trust: [],
    };
  }
  const profiles = SENSITIVITY_PROFILES.map((profileId) => {
    const next = compiled(def);
    next.seats[INSPECTED_SEAT] = { ...next.seats[INSPECTED_SEAT]!, profileId };
    return { label: profileId, ...summaryFor(next, options, mode) };
  });
  const trust = SENSITIVITY_TRUST.map((value) => {
    const next = compiled(def);
    next.trust = value;
    return { label: `${Math.round(value * 100)}%`, ...summaryFor(next, options, mode) };
  });
  return { mode, profiles, trust };
}

function measureSeedSweep(
  def: ScenarioDefinition,
  options: ExampleCheckOptions,
): SeedSweepRow[] | undefined {
  const seeds = SEED_SWEEP[def.id];
  if (!seeds) return undefined;
  return seeds.map((seed) => {
    const state = compiled(def);
    const summary = holdemEvSummary(state, { ...options, seed });
    return {
      seed,
      checkEv: summary.checkEv,
      callEv: summary.callEv,
      aggressiveEv: summary.aggressiveEv,
      aggressiveLabel: summary.aggressiveLabel,
      foldEquity: summary.foldEquity,
      ci95: summary.ci95,
    };
  });
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function chips(value: number): string {
  return value.toFixed(1);
}

function cell(value: string): string {
  return value.replaceAll('|', '\\|');
}

export function renderScenarioNumbers(numbers: ScenarioNumbers): string {
  const lines: string[] = [];
  lines.push(
    `**Street:** ${numbers.street} · **Pot:** ${numbers.pot} chips · **Actions:** ${numbers.actionCount} · **To act:** ${numbers.toActLabel ?? (numbers.handOver ? 'hand over' : '—')}`,
  );
  lines.push('');
  lines.push(`**Seed:** ${numbers.seed} · **Trials:** ${numbers.trials.toLocaleString()}`);
  lines.push('');
  if (numbers.multiPot) {
    lines.push('| Player | Equity | Chips | ±95% |');
    lines.push('| --- | ---: | ---: | ---: |');
    for (const row of numbers.equity) {
      lines.push(
        `| ${cell(row.label)} | ${pct(row.equity)} | ${chips(row.chipsEv)} | ${(row.ci95 * 100).toFixed(2)}pp |`,
      );
    }
    lines.push('');
    lines.push(
      'Multi-pot hand: equity is the share of the whole pot; chips show how the layers settle.',
    );
  } else {
    lines.push('| Player | Equity | Chips | Win | Tie | ±95% |');
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');
    for (const row of numbers.equity) {
      lines.push(
        `| ${cell(row.label)} | ${pct(row.equity)} | ${chips(row.chipsEv)} | ${pct(row.win)} | ${pct(row.tie)} | ${(row.ci95 * 100).toFixed(2)}pp |`,
      );
    }
  }

  if (
    numbers.variant === 'omaha-hilo' &&
    numbers.equity.some((row) => row.highEquity !== undefined)
  ) {
    lines.push('');
    lines.push('| Player | High | Low | Scoop | Quartered |');
    lines.push('| --- | ---: | ---: | ---: | ---: |');
    for (const row of numbers.equity) {
      lines.push(
        `| ${cell(row.label)} | ${pct(row.highEquity ?? 0)} | ${pct(row.lowEquity ?? 0)} | ${pct(row.scoop ?? 0)} | ${pct(row.quartered ?? 0)} |`,
      );
    }
  }

  if (numbers.draws && numbers.draws.length > 0) {
    lines.push('');
    lines.push('### Draw exchanges');
    lines.push('');
    lines.push('| Player | Drawn | Discards | Replacements |');
    lines.push('| --- | ---: | --- | --- |');
    for (const row of numbers.draws) {
      lines.push(
        `| ${cell(row.seat)} | ${row.discardCount} | ${row.discards ?? 'sampled'} | ${row.replacements ?? 'sampled'} |`,
      );
    }
  }

  if (numbers.ev && numbers.ev.length > 0) {
    lines.push('');
    const foldHeader = numbers.variant === 'holdem' ? 'Expected all-fold' : 'Sampled all-fold';
    lines.push(`| Action | EV | ${foldHeader} | Called EV | Required | ±95% (chips) |`);
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');
    for (const row of numbers.ev) {
      const aggressive = row.kind === 'bet' || row.kind === 'raise';
      lines.push(
        `| ${cell(row.label)} | ${chips(row.ev)} | ${aggressive ? pct(row.foldEquity) : '—'} | ${aggressive ? chips(row.calledEv) : '—'} | ${row.requiredEquity !== undefined ? pct(row.requiredEquity) : '—'} | ±${row.ci95.toFixed(1)} |`,
      );
    }
    if (
      numbers.variant === 'omaha-hilo' &&
      numbers.ev.some((row) => row.heroHighShare !== undefined)
    ) {
      lines.push('');
      lines.push('| Action | High share | Low share |');
      lines.push('| --- | ---: | ---: |');
      for (const row of numbers.ev) {
        lines.push(
          `| ${cell(row.label)} | ${(row.heroHighShare ?? 0).toFixed(1)} | ${(row.heroLowShare ?? 0).toFixed(1)} |`,
        );
      }
    }
  } else {
    lines.push('');
    lines.push(
      numbers.handOver
        ? 'EV is not available after the hand is over; the equity table is the showdown view.'
        : 'No betting decision is available here (for example, an all-in runout); the equity table is the showdown view.',
    );
  }

  if (numbers.sensitivity) {
    lines.push(...renderSensitivity(numbers.sensitivity));
  }
  if (numbers.seedSweep && numbers.seedSweep.length > 0) {
    lines.push(...renderSeedSweep(numbers.seedSweep));
  }

  if (numbers.ev && numbers.ev.length > 0) {
    lines.push('');
    lines.push(
      numbers.variant === 'holdem'
        ? "Hold'em fold equity is the model's expected all-fold probability; variant fold equity is the sampled all-fold frequency. The EV identity uses the sampled all-fold probability."
        : numbers.variant === 'five-card-draw'
          ? 'Draw fold equity is the sampled all-fold frequency from the draw model. The EV identity uses the sampled all-fold probability.'
          : 'Omaha Hi-Lo fold equity is the sampled all-fold frequency. The EV identity uses the sampled all-fold probability.',
    );
  }
  lines.push('');
  lines.push(
    'Monte Carlo estimates at the seed and trial count shown; another seed moves these values within the 95% interval.',
  );
  return `${lines.join('\n')}\n`;
}

function numberCell(value: number | null): string {
  return value === null ? '—' : chips(value);
}

function evSensitivityLine(row: SensitivityRow): string {
  return `| ${cell(row.label)} | ${numberCell(row.callEv)} | ${numberCell(row.checkEv)} | ${numberCell(row.aggressiveEv)} | ${row.aggressiveLabel ? cell(row.aggressiveLabel) : '—'} | ${row.foldEquity !== null ? pct(row.foldEquity) : '—'} |`;
}

function equitySensitivityLine(row: SensitivityRow): string {
  return `| ${cell(row.label)} | ${row.equity !== null ? pct(row.equity) : '—'} | ${numberCell(row.chips)} | ${row.ci95 !== null ? `±${(row.ci95 * 100).toFixed(2)}pp` : '—'} |`;
}

function renderSensitivity(block: SensitivityBlock): string[] {
  const lines: string[] = ['', '### Same decision, different opponent assumptions', ''];
  if (block.mode === 'fixed') {
    lines.push(block.note ?? 'All hands are fixed; profile and trust cannot move these numbers.');
    return lines;
  }
  if (block.mode === 'equity') {
    lines.push('| Assumption | Hero equity | Hero chips | ±95% |');
    lines.push('| --- | ---: | ---: | ---: |');
    for (const row of block.profiles) lines.push(equitySensitivityLine(row));
    lines.push('');
    lines.push('| Trust | Hero equity | Hero chips | ±95% |');
    lines.push('| --- | ---: | ---: | ---: |');
    for (const row of block.trust) lines.push(equitySensitivityLine(row));
    return lines;
  }
  lines.push(
    '| Villain profile | Call EV | Check EV | Best aggressive EV | Aggressive action | Fold equity |',
  );
  lines.push('| --- | ---: | ---: | ---: | --- | ---: |');
  for (const row of block.profiles) lines.push(evSensitivityLine(row));
  lines.push('');
  lines.push(
    '| Trust | Call EV | Check EV | Best aggressive EV | Aggressive action | Fold equity |',
  );
  lines.push('| --- | ---: | ---: | ---: | --- | ---: |');
  for (const row of block.trust) lines.push(evSensitivityLine(row));
  return lines;
}

function renderSeedSweep(rows: SeedSweepRow[]): string[] {
  const lines: string[] = [
    '',
    '### Seed sweep: noise versus the interval',
    '',
    '| Seed | Check EV | Call EV | Best aggressive EV | Aggressive action | Fold equity | ±95% (chips) |',
    '| --- | ---: | ---: | ---: | --- | ---: | ---: |',
  ];
  for (const row of rows) {
    lines.push(
      `| ${row.seed} | ${numberCell(row.checkEv)} | ${numberCell(row.callEv)} | ${numberCell(row.aggressiveEv)} | ${row.aggressiveLabel ? cell(row.aggressiveLabel) : '—'} | ${row.foldEquity !== null ? pct(row.foldEquity) : '—'} | ${row.ci95 !== null ? `±${row.ci95.toFixed(1)}` : '—'} |`,
    );
  }
  return lines;
}

export function generateExampleArtifacts(): {
  files: Record<string, string>;
  manifest: Record<string, ScenarioNumbers>;
} {
  const files: Record<string, string> = {};
  const manifest: Record<string, ScenarioNumbers> = {};
  for (const scenario of SCENARIOS) {
    const numbers = measureScenario(scenario);
    manifest[scenario.id] = numbers;
    files[`book/src/examples/generated/${scenario.id}.md`] = renderScenarioNumbers(numbers);
  }
  return { files, manifest };
}
