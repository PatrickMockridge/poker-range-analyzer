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

  it('renders the river sensitivity tables', () => {
    const river = SCENARIOS.find((scenario) => scenario.id === 'holdem-river-second-pair')!;
    const numbers = measured(river);
    expect(numbers.sensitivity?.profiles).toHaveLength(4);
    expect(numbers.sensitivity?.trust).toHaveLength(5);
    const markdown = renderScenarioNumbers(numbers);
    expect(markdown).toContain('Same river decision');
    expect(markdown).toContain('| Villain profile |');
  }, 60_000);
});
