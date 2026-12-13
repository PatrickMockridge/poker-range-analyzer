// @spec T-DOC T-MANIFEST T-ACTIONS T-ORPHAN U-CONTROL U-OUTPUT U-DISPATCH U-LOCAL U-RESPONSE
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { ANALYZER_ACTION_TYPES } from '../state/analyzerReducer';
import { JOB_ACTION_TYPES } from '../state/jobReducer';
import { SIM_ACTION_TYPES } from '../sim/types';
import { CLAUSES, CLAUSE_IDS } from './clauses';
import { CONTROLS, CONTROL_IDS, INTERNAL_PROCESSES, LEGACY_UNUSED } from './controls';

const ROOT = process.cwd();
const LEGACY = new Set(LEGACY_UNUSED.map((entry) => entry.file));

function walk(directory: string, predicate: (file: string) => boolean): string[] {
  const found: string[] = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) found.push(...walk(path, predicate));
    else if (predicate(path)) found.push(path);
  }
  return found;
}

function repoPath(path: string): string {
  return relative(ROOT, path).replaceAll('\\', '/');
}

function read(path: string): string {
  return readFileSync(join(ROOT, path), 'utf8');
}

function testFiles(): string[] {
  return walk(join(ROOT, 'src'), (file) => /\.test\.tsx?$/.test(file)).map(repoPath);
}

function liveComponents(): string[] {
  return walk(
    join(ROOT, 'src/components'),
    (file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'),
  )
    .map(repoPath)
    .filter((file) => !LEGACY.has(file));
}

function resolveImport(from: string, specifier: string): string | null {
  const base = resolve(ROOT, dirname(from), specifier);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return repoPath(candidate);
  }
  return null;
}

function reachableFromApp(): Set<string> {
  const seen = new Set<string>();
  const queue = ['src/App.tsx'];
  while (queue.length > 0) {
    const file = queue.shift()!;
    if (seen.has(file)) continue;
    seen.add(file);
    const text = read(file);
    for (const match of text.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const resolved = resolveImport(file, match[1]!);
      if (resolved && !seen.has(resolved)) queue.push(resolved);
    }
  }
  return seen;
}

describe('spec traceability', () => {
  it('T-DOC matches clause ids to document headings', () => {
    const doc = read('docs/state-management.md');
    const headings = [...doc.matchAll(/^### ([A-Z]+-[A-Z]+) ·/gm)].map((match) => match[1]!);
    expect(new Set(headings)).toEqual(new Set(CLAUSE_IDS));
    for (const clause of CLAUSES) {
      expect(clause.tests.length, `${clause.id} has no test locator`).toBeGreaterThan(0);
      for (const locator of clause.tests) {
        expect(existsSync(join(ROOT, locator.file)), `${clause.id} missing ${locator.file}`).toBe(
          true,
        );
        const text = read(locator.file);
        expect(
          text.includes(locator.contains) || text.includes(clause.id),
          `${clause.id} not witnessed in ${locator.file} (${locator.contains})`,
        ).toBe(true);
      }
    }
  });

  it('T-DOCSTRING test tags reference known clauses', () => {
    const failures: string[] = [];
    for (const file of testFiles()) {
      const text = read(file);
      for (const match of text.matchAll(/@spec\s+([A-Z0-9,\s-]+)/g)) {
        for (const id of match[1]!.split(/[,\s]+/).filter(Boolean)) {
          if (!CLAUSE_IDS.has(id)) failures.push(`${file}: unknown @spec ${id}`);
        }
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('U-CONTROL and U-OUTPUT register every source id and component', () => {
    const failures: string[] = [];
    const components = [...liveComponents(), 'src/App.tsx'];
    for (const control of CONTROLS) {
      let found = false;
      for (const component of control.components) {
        if (!existsSync(join(ROOT, component))) {
          failures.push(`${control.id}: missing component ${component}`);
          continue;
        }
        if (read(component).includes(control.id)) found = true;
      }
      if (!found) {
        failures.push(`${control.id}: not found in ${control.components.join(', ')}`);
      }
    }
    for (const file of components) {
      const text = read(file);
      for (const match of text.matchAll(/data-(?:control|output)-id="([^"]+)"/g)) {
        if (!CONTROL_IDS.has(match[1]!)) failures.push(`${file}: orphan id ${match[1]}`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('U-RESPONSE every slider declares and tests a rendered response', () => {
    const failures: string[] = [];
    const byId = new Map(CONTROLS.map((control) => [control.id, control]));

    for (const control of CONTROLS) {
      const targets = control.response ?? [];
      if (control.kind === 'slider' && targets.length === 0) {
        failures.push(`${control.id}: slider has no response target`);
        continue;
      }
      if (targets.length === 0) continue;

      if (
        !targets.some((target) => {
          const entry = byId.get(target);
          return entry?.kind === 'output' || entry?.kind === 'display';
        })
      ) {
        failures.push(`${control.id}: response needs at least one output/display target`);
      }
      for (const target of targets) {
        if (!CONTROL_IDS.has(target)) {
          failures.push(`${control.id}: response target ${target} is not registered`);
        }
        if (target === control.id) {
          failures.push(`${control.id}: response target must not be itself`);
        }
      }
      if (new Set(targets).size !== targets.length) {
        failures.push(`${control.id}: duplicate response target`);
      }
      if (control.kind === 'slider' && control.dispatches.length > 1) {
        failures.push(`${control.id}: slider declares more than one transition`);
      }

      for (const locator of control.tests) {
        if (!existsSync(join(ROOT, locator.file))) continue;
        const text = read(locator.file);
        if (!text.includes('U-RESPONSE')) {
          failures.push(`${control.id}: ${locator.file} lacks a U-RESPONSE witness`);
        }
        for (const target of targets) {
          if (!text.includes(`('${target}')`) && !text.includes(`("${target}")`)) {
            failures.push(`${control.id}: ${locator.file} does not query response ${target}`);
          }
        }
      }
    }

    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('T-MANIFEST has one test per control and no orphan test tags', () => {
    const failures: string[] = [];
    for (const control of CONTROLS) {
      for (const locator of control.tests) {
        if (!existsSync(join(ROOT, locator.file))) {
          failures.push(`${control.id}: missing test file ${locator.file}`);
          continue;
        }
        if (!read(locator.file).includes(locator.contains)) {
          failures.push(`${control.id}: ${locator.file} lacks "${locator.contains}"`);
        }
      }
    }
    for (const file of testFiles()) {
      for (const match of read(file).matchAll(/control: ([a-z0-9.-]+)/g)) {
        if (!CONTROL_IDS.has(match[1]!)) failures.push(`${file}: orphan control tag ${match[1]}`);
      }
    }
    // Every interactive JSX element must opt into the manifest, even before it is registered.
    const interactive = /<(button|input|select|textarea|a)\b[\s\S]*?>/g;
    for (const file of [...liveComponents(), 'src/App.tsx']) {
      const text = read(file);
      for (const match of text.matchAll(interactive)) {
        if (!/data-(?:control|output)-id\s*=/.test(match[0])) {
          const line = text.slice(0, match.index).split('\n').length;
          failures.push(`${file}:${line}: <${match[1]}> lacks a data-control-id`);
        }
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('T-ACTIONS covers every action constructor by dispatch or test', () => {
    const all = new Set<string>([
      ...ANALYZER_ACTION_TYPES,
      ...SIM_ACTION_TYPES,
      ...JOB_ACTION_TYPES,
    ]);
    const declared = new Set<string>();
    for (const control of CONTROLS) for (const action of control.dispatches) declared.add(action);
    for (const process of INTERNAL_PROCESSES) {
      for (const action of process.dispatches) declared.add(action);
    }
    const corpus = testFiles()
      .map((file) => read(file))
      .join('\n');
    const failures: string[] = [];
    for (const action of all) {
      if (!declared.has(action) && !corpus.includes(`'${action}'`)) {
        failures.push(`${action} is neither declared nor tested`);
      }
    }
    for (const action of declared) {
      if (!all.has(action)) failures.push(`${action} is declared but is not an action constructor`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('T-ORPHAN keeps live components reachable and the legacy list unreachable', () => {
    const reachable = reachableFromApp();
    const failures: string[] = [];
    for (const file of liveComponents()) {
      if (!reachable.has(file)) failures.push(`${file} is not reachable from App.tsx`);
    }
    for (const legacy of LEGACY_UNUSED) {
      if (reachable.has(legacy.file)) failures.push(`${legacy.file} should be unreachable`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('keeps law and component suites snapshot-free', () => {
    const failures: string[] = [];
    for (const file of testFiles()) {
      const text = read(file);
      if (/toMatch(?:Inline)?Snapshot/.test(text)) failures.push(`${file} uses snapshots`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});
