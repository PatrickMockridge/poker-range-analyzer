// @spec T-DOCSTRING L-DET
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { CLAUSE_IDS } from './clauses';
import { CONTROL_IDS, LEGACY_UNUSED } from './controls';

const ROOT = process.cwd();
const LEGACY = new Set(LEGACY_UNUSED.map((entry) => entry.file));

function walk(directory: string, predicate: (file: string) => boolean): string[] {
  const found: string[] = [];
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    const stat = statSync(path);
    if (stat.isDirectory()) found.push(...walk(path, predicate));
    else if (predicate(path)) found.push(path);
  }
  return found;
}

function repoPath(path: string): string {
  return relative(ROOT, path).replaceAll('\\', '/');
}

function scopeFiles(): string[] {
  const files: string[] = [];
  const add = (directory: string, predicate: (file: string) => boolean): void => {
    for (const file of walk(join(ROOT, directory), predicate)) {
      if (!LEGACY.has(repoPath(file))) files.push(repoPath(file));
    }
  };
  add('src/state', (file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
  add('src/sim', (file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
  add('src/hooks', (file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
  add('src/workers', (file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
  add('src/components', (file) => file.endsWith('.tsx') && !file.endsWith('.test.tsx'));
  files.push('src/App.tsx', 'src/examples/useExampleLoader.ts');
  return files;
}

function docBlockBefore(lines: string[], index: number): string | null {
  let cursor = index - 1;
  while (cursor >= 0 && lines[cursor]!.trim() === '') cursor--;
  if (cursor < 0 || !lines[cursor]!.trim().endsWith('*/')) return null;
  const end = cursor;
  while (cursor >= 0 && !lines[cursor]!.trim().startsWith('/**')) cursor--;
  if (cursor < 0) return null;
  return lines.slice(cursor, end + 1).join('\n');
}

function specIds(block: string): string[] {
  const match = block.match(/@spec\s+([A-Z0-9,\s-]+)/);
  if (!match) return [];
  return match[1]!
    .split(/[,\s]+/)
    .map((id) => id.trim())
    .filter(Boolean);
}

function controlIds(block: string): string[] {
  const match = block.match(/@control\s+([\s\S]*?)(?:\n\s*\*\s*@|\*\/)/);
  if (!match) return [];
  return match[1]!
    .replaceAll('*', ' ')
    .split(/[,\s]+/)
    .map((id) => id.trim())
    .filter(Boolean);
}

const DECLARATION = /^export (?:default )?(?:async )?(?:function|class|const) (\w+)/;

describe('spec docstrings', () => {
  it('requires @spec on every scoped export and valid @control tags on components', () => {
    const failures: string[] = [];
    for (const file of scopeFiles()) {
      const text = readFileSync(join(ROOT, file), 'utf8');
      const lines = text.split('\n');
      let hasControlTag = false;
      for (let index = 0; index < lines.length; index++) {
        const line = lines[index]!;
        if (!DECLARATION.test(line)) continue;
        const block = docBlockBefore(lines, index);
        const ids = block ? specIds(block) : [];
        if (ids.length === 0) {
          failures.push(`${file}:${index + 1}: ${line.trim()} lacks a @spec docstring`);
          continue;
        }
        for (const id of ids) {
          if (!CLAUSE_IDS.has(id)) failures.push(`${file}:${index + 1}: unknown @spec ${id}`);
        }
      }
      for (const block of text.matchAll(/\/\*\*[\s\S]*?\*\//g)) {
        if (!block[0].includes('@control')) continue;
        hasControlTag = true;
        for (const id of controlIds(block[0])) {
          if (!CONTROL_IDS.has(id)) failures.push(`${file}: unknown @control ${id}`);
        }
      }
      if (file.endsWith('.tsx') && !hasControlTag) {
        failures.push(`${file}: missing a @control tag`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });

  it('keeps pure reducers and selectors free of ambient effects', () => {
    const pure = [
      'src/state/analyzerReducer.ts',
      'src/state/analyzerSelectors.ts',
      'src/state/jobReducer.ts',
      'src/sim/reducer.ts',
      'src/sim/controller.ts',
      'src/sim/machine.ts',
    ];
    const failures: string[] = [];
    for (const file of pure) {
      const text = readFileSync(join(ROOT, file), 'utf8');
      for (const pattern of ['Date.now(', 'Math.random(', 'performance.now(']) {
        if (text.includes(pattern)) failures.push(`${file} contains ${pattern}`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});
