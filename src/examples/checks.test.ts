import { describe, expect, it } from 'vitest';
import { generateExampleArtifacts, renderScenarioNumbers, measureScenario } from './checks';
import { SCENARIOS } from './index';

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
  });

  it('measures every scenario with equity and the expected metadata', () => {
    expect(SCENARIOS.length).toBe(8);
    for (const scenario of SCENARIOS) {
      const numbers = measureScenario(scenario);
      expect(numbers.scenarioId).toBe(scenario.id);
      expect(numbers.equity.length).toBeGreaterThanOrEqual(2);
      expect(numbers.trials).toBeGreaterThan(0);
      expect(renderScenarioNumbers(numbers)).toContain('| Player | Equity |');
    }
  });

  it('renders the river sensitivity tables', () => {
    const river = SCENARIOS.find((scenario) => scenario.id === 'holdem-river-second-pair')!;
    const numbers = measureScenario(river);
    expect(numbers.sensitivity?.profiles).toHaveLength(4);
    expect(numbers.sensitivity?.trust).toHaveLength(5);
    const markdown = renderScenarioNumbers(numbers);
    expect(markdown).toContain('Same river decision');
    expect(markdown).toContain('| Villain profile |');
  });
});
