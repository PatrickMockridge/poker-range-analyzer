import { conditionHand } from '../engine/belief/conditioning';
import { conditionDrawHand } from '../engine/belief/conditioningDraw';
import { conditionVariantHand } from '../engine/belief/conditioningVariant';
import { DrawFeatureCache } from '../engine/belief/drawFeatures';
import { BoardFeatureCache } from '../engine/belief/features';
import { OmahaFeatureCache } from '../engine/belief/omahaFeatures';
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
import { SCENARIOS } from './index';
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

export interface EvRow {
  label: string;
  ev: number;
  ci95: number;
  foldEquity: number;
  calledEv: number;
  requiredEquity?: number;
  heroHighShare?: number;
  heroLowShare?: number;
}

export interface SensitivityRow {
  label: string;
  callEv: number | null;
  aggressiveEv: number | null;
  aggressiveLabel: string | null;
  foldEquity: number | null;
}

export interface ScenarioNumbers {
  scenarioId: string;
  title: string;
  variant: AnalyzerState['variant'];
  street: string;
  toActLabel: string | null;
  handOver: boolean;
  multiPot: boolean;
  pot: number;
  actionCount: number;
  seed: number;
  trials: number;
  equity: EquityRow[];
  ev?: EvRow[];
  sensitivity?: {
    profiles: SensitivityRow[];
    trust: SensitivityRow[];
  };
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
  const ev = report.candidates.map((candidate) => ({
    label: candidate.candidate.label ?? candidate.candidate.kind,
    ev: candidate.ev,
    ci95: candidate.ci95,
    foldEquity: candidate.foldEquity,
    calledEv: candidate.calledEv,
    requiredEquity: candidate.requiredEquity,
  }));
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
  const ev = report.candidates.map((candidate) => ({
    label: candidate.label,
    ev: candidate.ev,
    ci95: candidate.ci95,
    foldEquity: candidate.foldEquity,
    calledEv: candidate.calledEv,
    requiredEquity: candidate.requiredEquity,
    ...(state.variant === 'omaha-hilo'
      ? {
          heroHighShare: candidate.heroHighShare,
          heroLowShare: candidate.heroLowShare,
        }
      : {}),
  }));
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
  return {
    scenarioId: def.id,
    title: def.title,
    variant: state.variant,
    street: replay.street,
    toActLabel: replay.toAct !== null ? (state.seats[replay.toAct]?.label ?? null) : null,
    handOver: replay.handOver,
    multiPot: replay.pot.layers.length > 1,
    pot,
    actionCount: state.actions.length,
    seed: options.seed,
    trials: options.trials,
    equity: numbers.equity,
    ev: numbers.ev,
    sensitivity:
      def.id === 'holdem-river-second-pair' ? measureRiverSensitivity(def, options) : undefined,
  };
}

function evSummary(
  state: AnalyzerState,
  options: ExampleCheckOptions,
): {
  callEv: number | null;
  aggressiveEv: number | null;
  aggressiveLabel: string | null;
  foldEquity: number | null;
} {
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
  if (!decision) {
    return { callEv: null, aggressiveEv: null, aggressiveLabel: null, foldEquity: null };
  }
  const report = runCandidateEv({
    ...buildHoldemEvConfig(state, replay, conditioning, decision, options),
    profiles: profileMap(Object.values(state.profiles)),
  });
  const call = report.candidates.find((candidate) => candidate.candidate.kind === 'call');
  const aggressive = report.candidates
    .filter(
      (candidate) => candidate.candidate.kind === 'bet' || candidate.candidate.kind === 'raise',
    )
    .sort((a, b) => b.ev - a.ev)[0];
  return {
    callEv: call?.ev ?? null,
    aggressiveEv: aggressive?.ev ?? null,
    aggressiveLabel: aggressive?.candidate.label ?? null,
    foldEquity: aggressive?.foldEquity ?? null,
  };
}

function measureRiverSensitivity(
  def: ScenarioDefinition,
  options: ExampleCheckOptions,
): { profiles: SensitivityRow[]; trust: SensitivityRow[] } {
  const profiles: SensitivityRow[] = ['balanced', 'tight', 'lag', 'bluffy'].map((profileId) => {
    const state = compiled(def);
    state.seats[1] = { ...state.seats[1], profileId };
    return { label: profileId, ...evSummary(state, options) };
  });
  const trust: SensitivityRow[] = [0, 0.25, 0.5, 0.8, 1].map((value) => {
    const state = compiled(def);
    state.trust = value;
    return { label: `${Math.round(value * 100)}%`, ...evSummary(state, options) };
  });
  return { profiles, trust };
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

  if (numbers.ev && numbers.ev.length > 0) {
    lines.push('');
    lines.push('| Action | EV | Fold equity | Called EV | Required | ±95% (chips) |');
    lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');
    for (const row of numbers.ev) {
      lines.push(
        `| ${cell(row.label)} | ${chips(row.ev)} | ${pct(row.foldEquity)} | ${chips(row.calledEv)} | ${row.requiredEquity !== undefined ? pct(row.requiredEquity) : '—'} | ±${row.ci95.toFixed(1)} |`,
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
    lines.push('');
    lines.push('### Same river decision, different opponent assumptions');
    lines.push('');
    lines.push(
      '| Villain profile | Call EV | Best aggressive EV | Aggressive action | Fold equity |',
    );
    lines.push('| --- | ---: | ---: | --- | ---: |');
    for (const row of numbers.sensitivity.profiles) {
      lines.push(sensitivityLine(row));
    }
    lines.push('');
    lines.push('| Trust | Call EV | Best aggressive EV | Aggressive action | Fold equity |');
    lines.push('| --- | ---: | ---: | --- | ---: |');
    for (const row of numbers.sensitivity.trust) {
      lines.push(sensitivityLine(row));
    }
  }

  lines.push('');
  lines.push(
    'Monte Carlo estimates at the seed and trial count shown; another seed moves these values within the 95% interval.',
  );
  return `${lines.join('\n')}\n`;
}

function sensitivityLine(row: SensitivityRow): string {
  return `| ${cell(row.label)} | ${row.callEv !== null ? chips(row.callEv) : '—'} | ${row.aggressiveEv !== null ? chips(row.aggressiveEv) : '—'} | ${row.aggressiveLabel ? cell(row.aggressiveLabel) : '—'} | ${row.foldEquity !== null ? pct(row.foldEquity) : '—'} |`;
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
