// @spec T-DOC T-MANIFEST T-ACTIONS T-ORPHAN U-CONTROL U-PURPOSE U-OUTPUT U-DISPATCH U-DISABLED U-LOCAL U-RESPONSE L-ONE
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { ANALYZER_ACTION_TYPES } from '../state/analyzerReducer';
import { JOB_ACTION_TYPES } from '../state/jobReducer';
import { SIM_ACTION_TYPES } from '../sim/types';
import { CLAUSES, CLAUSE_IDS } from './clauses';
import { CONTROLS, CONTROL_IDS, INTERNAL_PROCESSES, LEGACY_UNUSED } from './controls';
import { CONTROL_INTENT } from './intent';
import { LOCAL_CELLS, LOCAL_CELL_IDS } from './localCells';
import { analyzeWiring } from './wiring';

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
        const text = read(component);
        if (control.kind === 'output' || control.kind === 'display') {
          if (
            text.includes(`data-output-id="${control.id}"`) ||
            (text.includes('data-output-id={') &&
              (text.includes(`'${control.id}'`) || text.includes(`"${control.id}"`)))
          ) {
            found = true;
          }
        } else if (
          text.includes(`data-control-id="${control.id}"`) ||
          text.includes(`controlId="${control.id}"`) ||
          text.includes(`cardControlId="${control.id}"`) ||
          text.includes(`removeControlId="${control.id}"`) ||
          text.includes(`'${control.id}'`) ||
          text.includes(`"${control.id}"`)
        ) {
          found = true;
        }
      }
      if (!found) {
        failures.push(
          `${control.id}: rendered attribute not found in ${control.components.join(', ')}`,
        );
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

  it('U-PURPOSE every interactive family states its purpose, visibility, and justification', () => {
    const failures: string[] = [];
    const interactive = CONTROLS.filter(
      (control) => control.kind !== 'output' && control.kind !== 'display',
    );
    const seenIds = new Set<string>();
    const purposes = new Map<string, string>();
    const justifications = new Map<string, string>();
    for (const control of CONTROLS) {
      if (seenIds.has(control.id)) failures.push(`duplicate manifest id ${control.id}`);
      seenIds.add(control.id);
    }
    for (const control of interactive) {
      for (const field of ['purpose', 'visibility', 'justification'] as const) {
        const value = control[field];
        if (!value || value.trim().length < 10) {
          failures.push(`${control.id}: missing or trivial ${field}`);
        }
      }
      if (control.purpose) {
        const prior = purposes.get(control.purpose);
        if (prior) failures.push(`${control.id}: duplicates purpose of ${prior}`);
        else purposes.set(control.purpose, control.id);
      }
      if (control.justification) {
        const prior = justifications.get(control.justification);
        if (prior) failures.push(`${control.id}: duplicates justification of ${prior}`);
        else justifications.set(control.justification, control.id);
      }
    }
    const interactiveIds = new Set(interactive.map((control) => control.id));
    for (const id of Object.keys(CONTROL_INTENT)) {
      if (!interactiveIds.has(id)) failures.push(`intent row ${id} is not an interactive control`);
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('U-DISPATCH verifies manifest transitions and handler wiring in source', () => {
    const failures: string[] = [];
    const interactive = CONTROLS.filter(
      (control) => control.kind !== 'output' && control.kind !== 'display',
    );
    for (const control of CONTROLS) {
      const isInteractive = control.kind !== 'output' && control.kind !== 'display';
      const categories =
        Number(control.dispatches.length > 0) +
        Number(Boolean(control.localState)) +
        Number(Boolean(control.command));
      if (isInteractive) {
        if (categories !== 1) {
          failures.push(`${control.id}: declares ${categories} transition categories`);
        }
        if (control.dispatches.length > 1) {
          failures.push(`${control.id}: declares ${control.dispatches.length} dispatches`);
        }
      } else if (categories !== 0) {
        failures.push(`${control.id}: output declares a transition`);
      }
      if (control.localState && !LOCAL_CELL_IDS.has(control.localState)) {
        failures.push(
          `${control.id}: localState ${control.localState} is not declared in LOCAL_CELLS`,
        );
      }
    }

    const wiring = analyzeWiring([...liveComponents(), 'src/App.tsx']);
    const commandWitnesses: Record<string, string[]> = {
      'theme.select': ['setThemeChoice'],
      'clipboard.write': ['writeText'],
      'spot.download': ['download'],
      'worker.cancel': ['cancel'],
    };
    for (const control of interactive) {
      const occurrences = wiring.occurrences.get(control.id) ?? [];
      if (occurrences.length === 0) {
        failures.push(`${control.id}: no rendered occurrence found in source`);
        continue;
      }
      for (const occurrence of occurrences) {
        const where = `${control.id} at ${occurrence.context}`;
        if (control.dispatches.length > 0) {
          for (const action of control.dispatches) {
            if (!occurrence.actions.has(action)) {
              failures.push(
                `${where}: handler does not resolve to ${action} (got ${
                  [...occurrence.actions].join(', ') || 'none'
                })`,
              );
            }
          }
        }
        if (control.localState) {
          if (control.kind === 'card-picker' && control.localState === 'CardPicker.open') {
            const picker = read('src/components/CardPicker.tsx');
            if (!picker.includes('setOpen') || !picker.includes('data-control-id={controlId}')) {
              failures.push(`${where}: CardPicker trigger does not wire CardPicker.open`);
            }
            continue;
          }
          const cell = control.localState.split('.').pop()!;
          const setter = `set${cell.charAt(0).toUpperCase()}${cell.slice(1)}`;
          if (!occurrence.setters.has(setter)) {
            failures.push(
              `${where}: handler does not update ${control.localState} (expected ${setter}, got ${
                [...occurrence.setters].join(', ') || 'none'
              })`,
            );
          }
        }
        if (control.command && control.command !== 'navigate') {
          const witnesses = commandWitnesses[control.command] ?? [];
          const tokens = [...occurrence.tokens].join(' ').toLowerCase();
          if (!witnesses.some((witness) => tokens.includes(witness.toLowerCase()))) {
            failures.push(
              `${where}: handler does not resolve to command ${control.command} (tokens: ${
                [...occurrence.tokens].slice(0, 12).join(', ') || 'none'
              })`,
            );
          }
        }
        if (control.kind === 'link' && control.command === 'navigate') {
          const text = read(occurrence.file);
          if (!text.includes(`data-control-id="${control.id}"`) || !text.includes('href=')) {
            failures.push(`${where}: link is not rendered as an anchor with href`);
          }
        }
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('U-DISABLED controls that claim disabling render a disabled attribute', () => {
    const failures: string[] = [];
    const disabled = CONTROLS.filter(
      (control) =>
        control.kind !== 'output' &&
        control.kind !== 'display' &&
        control.clauses.includes('U-DISABLED'),
    );
    const wiring = analyzeWiring([...liveComponents(), 'src/App.tsx']);
    for (const control of disabled) {
      const occurrences = wiring.occurrences.get(control.id) ?? [];
      if (occurrences.length === 0) {
        failures.push(`${control.id}: no rendered occurrence found`);
        continue;
      }
      for (const occurrence of occurrences) {
        if (!occurrence.hasDisabled) {
          failures.push(
            `${control.id} at ${occurrence.context}: claims U-DISABLED without disabled`,
          );
        }
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('U-LOCAL declares every live useState/useRef cell and every localState reference', () => {
    const failures: string[] = [];
    const scope = [
      ...liveComponents(),
      'src/App.tsx',
      'src/hooks/useEquityWorker.ts',
      'src/hooks/useSimController.ts',
      'src/components/analyzer/VariantApp.tsx',
      'src/examples/useExampleLoader.ts',
    ];
    const files = [...new Set(scope)].filter((file) => existsSync(join(ROOT, file)));
    const sourceCells = new Set<string>();
    for (const file of files) {
      const text = read(file);
      for (const match of text.matchAll(/const\s*\[\s*(\w+)\s*,\s*\w+\s*\]\s*=\s*useState/g)) {
        sourceCells.add(`${file}::${match[1]}`);
      }
      for (const match of text.matchAll(/const\s+(\w+)\s*=\s*useRef/g)) {
        sourceCells.add(`${file}::${match[1]}`);
      }
    }
    const declared = new Set<string>();
    for (const cell of LOCAL_CELLS) {
      declared.add(`${cell.file}::${cell.cell}`);
      if (!existsSync(join(ROOT, cell.file))) {
        failures.push(`${cell.id}: missing owner ${cell.file}`);
        continue;
      }
      if (cell.kind === 'state') {
        if (!new RegExp(`const\\s*\\[\\s*${cell.cell}\\s*,`).test(read(cell.file))) {
          failures.push(`${cell.id}: useState cell ${cell.cell} not found in ${cell.file}`);
        }
      } else if (!new RegExp(`const\\s+${cell.cell}\\s*=\\s*useRef`).test(read(cell.file))) {
        failures.push(`${cell.id}: useRef cell ${cell.cell} not found in ${cell.file}`);
      }
      if (!cell.reset.trim()) failures.push(`${cell.id}: missing reset rule`);
      if (!cell.purpose.trim()) failures.push(`${cell.id}: missing purpose`);
      if (cell.tests.length === 0) failures.push(`${cell.id}: missing test locator`);
      for (const locator of cell.tests) {
        if (!existsSync(join(ROOT, locator.file))) {
          failures.push(`${cell.id}: missing test file ${locator.file}`);
        }
      }
    }
    for (const key of sourceCells) {
      if (!declared.has(key))
        failures.push(`${key}: live state/ref cell is not declared in LOCAL_CELLS`);
    }
    for (const key of declared) {
      if (!sourceCells.has(key))
        failures.push(`${key}: declared local cell is not a live state/ref`);
    }
    for (const control of CONTROLS) {
      if (control.localState && !LOCAL_CELL_IDS.has(control.localState)) {
        failures.push(`${control.id}: localState ${control.localState} is undeclared`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('T-MULTIPLICITY validates declared instance counts and tabs', () => {
    const failures: string[] = [];
    for (const control of CONTROLS) {
      if (control.multiplicity !== undefined && !control.multiplicity.trim()) {
        failures.push(`${control.id}: empty multiplicity`);
      }
      const match = control.multiplicity?.match(/^(\d+)\s+(.+)$/);
      if (match) {
        const count = Number(match[1]);
        if (!Number.isInteger(count) || count <= 0) {
          failures.push(`${control.id}: invalid multiplicity ${control.multiplicity}`);
        }
        if (/tabs?$/.test(match[2]!)) {
          const file = control.components[0]!;
          const text = read(file);
          const tabs = text.match(/const TABS[^=]*=\s*\[([\s\S]*?)\];/);
          const actual = tabs ? (tabs[1]!.match(/\{\s*id:/g) ?? []).length : -1;
          if (actual !== count) {
            failures.push(`${control.id}: declares ${count} tabs but ${file} renders ${actual}`);
          }
        }
      }
      if (control.kind === 'range-grid' && !control.multiplicity) {
        failures.push(`${control.id}: range-grid lacks multiplicity`);
      }
      if (control.kind === 'slider' && !control.multiplicity && control.id === 'policy.frequency') {
        failures.push(`${control.id}: frequency slider family lacks multiplicity`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('T-PROJECTION rejects empty or ghost-state projections', () => {
    const failures: string[] = [];
    const ghost =
      /\b(startingRange|variantRange|manualRange|manualVariantRange|priorSource|priorMemory|coverageFallback)\b/;
    for (const control of CONTROLS) {
      if (!control.projection.trim()) failures.push(`${control.id}: empty projection`);
      if (ghost.test(control.projection)) {
        failures.push(`${control.id}: projection names ghost state: ${control.projection}`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('L-ONE keeps one canonical state field per concept in reducer and component source', () => {
    const failures: string[] = [];
    const seatState = read('src/state/analyzerReducer.ts').match(
      /export interface AnalyzerSeatState \{[\s\S]*?\n\}/,
    );
    if (!seatState) failures.push('AnalyzerSeatState interface not found');
    else if (/\b(startingRange|variantRange)\b/.test(seatState[0])) {
      failures.push('AnalyzerSeatState stores resolved weights alongside PriorState');
    }
    const simSeat = read('src/sim/types.ts').match(
      /export interface SimHandSeat[^{]*\{[\s\S]*?\n\}/,
    );
    if (!simSeat) failures.push('SimHandSeat interface not found');
    else if (/\b(startingRange|variantRange|rangeNotation)\b/.test(simSeat[0])) {
      failures.push('SimHandSeat stores parallel range fields');
    }
    const actionRecord = read('src/engine/hand/types.ts').match(
      /export interface ActionRecord \{[\s\S]*?\n\}/,
    );
    if (!actionRecord) failures.push('ActionRecord interface not found');
    else if (/^\s*(source|presetId|manualRange|manualVariantRange)\??:/m.test(actionRecord[0])) {
      failures.push('ActionRecord stores parallel range-source fields');
    }
    const forbidden = ['priorMemory', 'matchingPreset', 'coverageFallback'];
    for (const file of [...liveComponents(), 'src/App.tsx', 'src/state/prior.ts']) {
      const text = read(file);
      for (const token of forbidden) {
        if (text.includes(token)) failures.push(`${file}: contains ghost state token ${token}`);
      }
    }
    const variantApp = read('src/components/analyzer/VariantApp.tsx');
    for (const file of ['src/App.tsx', 'src/components/analyzer/VariantApp.tsx']) {
      const text = read(file);
      if (
        text.includes('setTimeout') &&
        /coverage/i.test(text.match(/setTimeout[\s\S]{0,200}/)?.[0] ?? '')
      ) {
        failures.push(`${file}: timer-based coverage fallback remains`);
      }
    }
    void variantApp;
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
