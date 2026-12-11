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

/**
 * The id prefix shared by one-decision practice drills.
 *
 * Design: drills are ordinary scenarios with a pending hero decision; the prefix lets tests,
 * the book pipeline, and the manual count worked examples and drills without a second registry.
 *
 * @spec U-CONTROL
 */
export const DRILL_PREFIX = 'drill-';

/** True when a scenario id names a practice drill rather than a full worked example. */
export function isDrillScenario(id: string): boolean {
  return id.startsWith(DRILL_PREFIX);
}

export {
  ANALYZER_TABS,
  compileScenario,
  exampleHref,
  parseExampleId,
  parsePresentationOverrides,
} from './scenario';
export type { ScenarioDefinition } from './types';
