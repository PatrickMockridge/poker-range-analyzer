import { DRAW_SCENARIOS } from './definitions/draw';
import { HOLDEM_SCENARIOS } from './definitions/holdem';
import { MIXED_SCENARIOS } from './definitions/mixed';
import { OMAHA_SCENARIOS } from './definitions/omaha';
import type { ScenarioDefinition } from './types';

export const SCENARIOS: readonly ScenarioDefinition[] = [
  ...HOLDEM_SCENARIOS,
  ...OMAHA_SCENARIOS,
  ...DRAW_SCENARIOS,
  ...MIXED_SCENARIOS,
];

export const SCENARIOS_BY_ID: ReadonlyMap<string, ScenarioDefinition> = new Map(
  SCENARIOS.map((scenario) => [scenario.id, scenario]),
);

export function scenarioById(id: string | null | undefined): ScenarioDefinition | undefined {
  return id ? SCENARIOS_BY_ID.get(id) : undefined;
}

export {
  compileScenario,
  exampleHref,
  parseExampleId,
  parsePresentationOverrides,
} from './scenario';
export type { ScenarioDefinition } from './types';
