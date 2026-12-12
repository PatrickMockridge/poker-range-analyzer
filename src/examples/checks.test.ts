import { describe, expect, it } from 'vitest';
import {
  EXAMPLE_CHECKS,
  generateExampleArtifacts,
  renderScenarioNumbers,
  measureScenario,
} from './checks';
import { isDrillScenario, SCENARIOS } from './index';

const GENERATED = import.meta.glob('../../book/src/examples/generated/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const MANIFEST = import.meta.glob('../../book/src/reference/example-numbers.json', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const CACHE = new Map<string, ReturnType<typeof measureScenario>>();

function measured(scenario: (typeof SCENARIOS)[number]): ReturnType<typeof measureScenario> {
  const cached = CACHE.get(scenario.id);
  if (cached) return cached;
  const numbers = measureScenario(scenario);
  CACHE.set(scenario.id, numbers);
  return numbers;
}

describe('generated book numbers', () => {
  it('is deterministic and matches the committed snippets', () => {
    const artifacts = generateExampleArtifacts();
    for (const [relative, content] of Object.entries(artifacts.files)) {
      const file = GENERATED[`../../${relative}`];
      expect(file, `${relative} is missing; run npm run book:numbers`).toBeDefined();
      expect(content, `${relative} is stale; run npm run book:numbers`).toBe(file);
    }
    const manifestPath = Object.keys(MANIFEST)[0];
    expect(manifestPath, 'example-numbers.json is missing; run npm run book:numbers').toBeDefined();
    const committed = JSON.parse(MANIFEST[manifestPath]) as unknown;
    expect(JSON.parse(JSON.stringify(artifacts.manifest))).toEqual(committed);
  }, 120_000);

  it('measures every scenario with equity and the expected metadata', () => {
    expect(SCENARIOS.length).toBe(20);
    expect(SCENARIOS.filter((scenario) => !isDrillScenario(scenario.id))).toHaveLength(8);
    expect(SCENARIOS.filter((scenario) => isDrillScenario(scenario.id))).toHaveLength(12);
    expect(Object.keys(EXAMPLE_CHECKS).sort()).toEqual(SCENARIOS.map((s) => s.id).sort());
    for (const scenario of SCENARIOS) {
      const numbers = measured(scenario);
      expect(numbers.scenarioId).toBe(scenario.id);
      expect(numbers.equity.length).toBeGreaterThanOrEqual(2);
      expect(numbers.trials).toBeGreaterThan(0);
      expect(renderScenarioNumbers(numbers)).toContain('| Player | Equity |');
    }
  }, 120_000);

  it('gives every drill a pending hero decision and an EV table', () => {
    for (const drill of SCENARIOS.filter((scenario) => isDrillScenario(scenario.id))) {
      const numbers = measured(drill);
      expect(numbers.handOver, drill.id).toBe(false);
      expect(numbers.toActLabel, drill.id).not.toBeNull();
      expect(numbers.ev?.length ?? 0, drill.id).toBeGreaterThan(0);
    }
  }, 120_000);

  it('renders sensitivity for every worked example and seed sweeps for two', () => {
    const worked = SCENARIOS.filter((scenario) => !isDrillScenario(scenario.id));
    const modes: string[] = [];
    for (const scenario of worked) {
      const numbers = measured(scenario);
      expect(numbers.sensitivity, scenario.id).toBeDefined();
      const block = numbers.sensitivity!;
      modes.push(block.mode);
      const markdown = renderScenarioNumbers(numbers);
      expect(markdown).toContain('Same decision, different opponent assumptions');
      if (block.mode === 'fixed') {
        expect(block.profiles, scenario.id).toHaveLength(0);
        expect(block.trust, scenario.id).toHaveLength(0);
        expect(markdown).toContain('All hands are fixed');
      } else {
        expect(block.profiles, scenario.id).toHaveLength(4);
        expect(block.trust, scenario.id).toHaveLength(5);
      }
    }
    expect(modes.filter((mode) => mode === 'ev')).toHaveLength(4);
    expect(modes.filter((mode) => mode === 'fixed')).toHaveLength(4);

    const turn = measured(SCENARIOS.find((scenario) => scenario.id === 'holdem-turn-semi-bluff')!);
    const river = measured(
      SCENARIOS.find((scenario) => scenario.id === 'holdem-river-second-pair')!,
    );
    expect(turn.seedSweep).toHaveLength(5);
    expect(river.seedSweep).toHaveLength(5);
    expect(renderScenarioNumbers(turn)).toContain('### Seed sweep');
    const checkLine = renderScenarioNumbers(turn)
      .split('\n')
      .find((line) => line.startsWith('| Check |'));
    expect(checkLine).toContain('| — | — |');
  }, 120_000);

  it("keeps generated draw fragments free of Hold'em boilerplate", () => {
    const drawScenarios = SCENARIOS.filter((scenario) => scenario.variant === 'five-card-draw');
    expect(drawScenarios.length).toBeGreaterThan(0);
    for (const scenario of drawScenarios) {
      const markdown = renderScenarioNumbers(measured(scenario));
      expect(markdown, scenario.id).not.toContain("Hold'em");
      expect(markdown, scenario.id).toContain('### Draw exchanges');
    }
  });

  it('records the fields the book arithmetic needs', () => {
    for (const scenario of SCENARIOS) {
      const numbers = measured(scenario);
      expect(numbers.toActId === null, scenario.id).toBe(numbers.toActLabel === null);
      for (const row of numbers.ev ?? []) {
        expect(['fold', 'check', 'call', 'bet', 'raise'], scenario.id).toContain(row.kind);
        if (row.kind === 'bet' || row.kind === 'raise') {
          expect(row.allFoldProbability, scenario.id).toBeGreaterThanOrEqual(0);
          expect(row.allFoldProbability, scenario.id).toBeLessThanOrEqual(1);
          expect(row.foldPayoff, scenario.id).toBeTypeOf('number');
        }
        if (row.kind === 'call') {
          expect(row.callAmount, scenario.id).toBeGreaterThan(0);
          expect(row.requiredEquity, scenario.id).toBeGreaterThan(0);
        }
      }
    }
  }, 120_000);
});
