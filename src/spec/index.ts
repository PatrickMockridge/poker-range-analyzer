/**
 * Executable specification registry.
 *
 * Design: test-only exports of clauses, controls, internal processes, and the legacy allowlist.
 * The app never imports this module.
 *
 * @spec T-DOC
 */
export * from './types';
export { CLAUSES, CLAUSE_IDS } from './clauses';
export { CONTROLS, CONTROL_IDS, INTERNAL_PROCESSES, LEGACY_UNUSED } from './controls';
