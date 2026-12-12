import { describe, expect, it } from 'vitest';
import { CONTROLS, CONTROL_IDS } from '../spec/controls';
import { ANALYZER_TABS, SCENARIOS, SCENARIOS_BY_ID } from './index';
import { SCENARIO_BOOK_CHAPTER } from './bookChapters';

const BOOK = import.meta.glob('/book/src/**/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const IMAGES = import.meta.glob('/book/src/images/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

const GENERATED_PREFIXES = ['book/src/examples/generated/', 'book/src/notebooks/generated/'];

function normalize(path: string): string {
  const parts: string[] = [];
  for (const part of path.replace(/^\//, '').split('/')) {
    if (part === '.' || part === '') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

function resolveFrom(file: string, target: string): string {
  const dir = file.split('/').slice(0, -1).join('/');
  return normalize(`${dir}/${target}`);
}

const BOOK_FILES = new Set(Object.keys(BOOK).map(normalize));
const IMAGE_FILES = new Set(Object.keys(IMAGES).map(normalize));

const ANCHOR = /<a\b[^>]*>/g;
const ATTRIBUTE = /([a-z-]+)="([^"]*)"/g;

function attributesOf(tag: string): Record<string, string> {
  return Object.fromEntries(
    [...tag.matchAll(ATTRIBUTE)].map((match) => [match[1]!, match[2]!] as const),
  );
}

function lineOf(content: string, index: number): number {
  return content.slice(0, index).split('\n').length;
}

function queryOf(href: string): URLSearchParams {
  const decoded = href.replaceAll('&amp;', '&');
  const index = decoded.indexOf('?');
  return new URLSearchParams(index >= 0 ? decoded.slice(index + 1) : '');
}

function sorted(params: URLSearchParams): string[][] {
  return [...params.entries()].sort(([a, av], [b, bv]) =>
    a === b ? av.localeCompare(bv) : a.localeCompare(b),
  );
}

describe('book links and includes', () => {
  it('has every book file in the summary', () => {
    const summary = BOOK['/book/src/SUMMARY.md'];
    expect(summary).toBeDefined();
    const listed = new Set(
      [...summary.matchAll(/\]\(([^)]+\.md)\)/g)].map((match) => normalize(`book/src/${match[1]}`)),
    );
    for (const file of listed) {
      expect(BOOK_FILES.has(file), `SUMMARY lists missing ${file}`).toBe(true);
    }
    for (const file of BOOK_FILES) {
      if (file === 'book/src/SUMMARY.md') continue;
      if (GENERATED_PREFIXES.some((prefix) => file.startsWith(prefix))) continue;
      expect(listed.has(file), `${file} is not listed in SUMMARY.md`).toBe(true);
    }
  });

  it('points every example link at a known scenario', () => {
    const linked = new Set<string>();
    for (const [file, content] of Object.entries(BOOK)) {
      for (const match of content.matchAll(/data-example="([^"]+)"/g)) {
        expect(SCENARIOS_BY_ID.has(match[1]), `${file}: unknown ${match[1]}`).toBe(true);
        linked.add(match[1]);
      }
      for (const match of content.matchAll(/[?&]example=([^"&\s)]+)/g)) {
        const id = decodeURIComponent(match[1]);
        expect(SCENARIOS_BY_ID.has(id), `${file}: unknown ${id}`).toBe(true);
        linked.add(id);
      }
    }
    for (const id of SCENARIOS_BY_ID.keys()) {
      expect(linked.has(id), `scenario ${id} is not linked from the book`).toBe(true);
    }
  });

  it('resolves every include', () => {
    for (const [key, content] of Object.entries(BOOK)) {
      const file = normalize(key);
      for (const match of content.matchAll(/\{\{#include\s+([^}]+)\}\}/g)) {
        const target = resolveFrom(file, match[1].trim());
        expect(BOOK_FILES.has(target), `${file} includes missing ${match[1].trim()}`).toBe(true);
      }
    }
  });

  it('resolves every image reference', () => {
    let references = 0;
    for (const [key, content] of Object.entries(BOOK)) {
      const file = normalize(key);
      for (const match of content.matchAll(/<img[^>]+src="([^"]+)"/g)) {
        const target = resolveFrom(file, match[1]);
        expect(IMAGE_FILES.has(target), `${file} references missing ${match[1]}`).toBe(true);
        references += 1;
      }
      for (const match of content.matchAll(/!\[[^\]]*\]\(([^)]+)\)/g)) {
        const target = resolveFrom(file, match[1]);
        expect(IMAGE_FILES.has(target), `${file} references missing ${match[1]}`).toBe(true);
        references += 1;
      }
    }
    expect(references).toBeGreaterThanOrEqual(8);
  });
});

const MANUAL_PREFIX = 'book/src/using-the-app/';
const REQUIRED_CONTROLS = CONTROLS.filter(
  (control) => control.kind !== 'output' && control.kind !== 'display',
).map((control) => control.id);

const NOTEBOOK_IDS = [
  '01-combinations',
  '02-range-edge',
  '03-significance',
  '04-ev-trees',
  '05-range-advantage',
  '06-bayes',
  '07-fold-equity',
  '08-variance',
];

const PART_I_LABS = [
  'book/src/where-youre-losing/overpairs-and-bluff-catching.md',
  'book/src/where-youre-losing/draws-and-semi-bluffs.md',
  'book/src/where-youre-losing/wet-boards-and-big-pots.md',
];

const REFRESHER_LABS = [
  'book/src/part-1-foundations/equity-pot-odds-ev.md',
  'book/src/part-1-foundations/ranges-and-buckets.md',
];

describe('notebook lab thread', () => {
  it('connects the Part I gateway to every notebook chapter', () => {
    const gateway = BOOK['/book/src/where-youre-losing/notebook-lab.md'];
    expect(gateway).toBeDefined();
    for (const id of NOTEBOOK_IDS) {
      expect(gateway, `gateway does not link ${id}`).toContain(`(../notebooks/${id}.md)`);
    }
  });

  it('puts a notebook lab in every Part I leak and Refresher lab chapter', () => {
    for (const file of [...PART_I_LABS, ...REFRESHER_LABS]) {
      const content = BOOK[`/${file}`];
      expect(content, `${file} is missing`).toBeDefined();
      expect(content, `${file} lacks a Notebook lab section`).toContain('## Notebook lab');
      expect(content, `${file} lacks a notebook link`).toMatch(
        /\]\(\.\.\/notebooks\/[^)]+\.md(?:#[^)]+)?\)/,
      );
    }
  });

  it('resolves every notebook link from Part I and the Refresher', () => {
    const failures: string[] = [];
    for (const [key, content] of Object.entries(BOOK)) {
      const file = normalize(key);
      if (
        !file.startsWith('book/src/where-youre-losing/') &&
        !file.startsWith('book/src/part-1-foundations/')
      ) {
        continue;
      }
      for (const match of content.matchAll(/\]\((\.\.\/notebooks\/[^)#]+)(#[^)]+)?\)/g)) {
        const target = resolveFrom(file, match[1]!);
        if (!BOOK_FILES.has(target)) failures.push(`${file}: broken lab link ${match[1]}`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});

describe('manual control citations', () => {
  it('uses known control ids with the ui class and documents every interactive family', () => {
    const cited = new Set<string>();
    const failures: string[] = [];
    for (const [key, content] of Object.entries(BOOK)) {
      const file = normalize(key);
      if (file === 'book/src/SUMMARY.md') continue;
      if (GENERATED_PREFIXES.some((prefix) => file.startsWith(prefix))) continue;
      for (const match of content.matchAll(/<span\b[^>]*>/g)) {
        const tag = match[0];
        const attrs = attributesOf(tag);
        const hasCitation = attrs['data-control'] || attrs['data-output'];
        if (!hasCitation) continue;
        const line = lineOf(content, match.index!);
        const classes = (attrs.class ?? '').split(/\s+/);
        if (!classes.includes('ui')) {
          failures.push(`${file}:${line}: citation must use class="ui"`);
        }
        for (const field of ['data-control', 'data-output'] as const) {
          const value = attrs[field];
          if (!value) continue;
          for (const id of value.split(/[\s,]+/).filter(Boolean)) {
            if (!CONTROL_IDS.has(id)) {
              failures.push(`${file}:${line}: unknown ${field} "${id}" (see src/spec/controls.ts)`);
            } else if (file.startsWith(MANUAL_PREFIX) && field === 'data-control') {
              cited.add(id);
            }
          }
        }
      }
    }
    const missing = REQUIRED_CONTROLS.filter((id) => !cited.has(id)).sort();
    if (missing.length > 0) {
      failures.push(
        `Part I does not cite ${missing.length} interactive control families:\n` +
          missing.map((id) => `  ${id}`).join('\n') +
          `\nAdd <span class="ui" data-control="...">Label</span> to a using-the-app chapter.`,
      );
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});

describe('book deep links', () => {
  it('carries valid example, tab, setup, and mode values and mirrors them in the href', () => {
    const failures: string[] = [];
    for (const [key, content] of Object.entries(BOOK)) {
      const file = normalize(key);
      if (file === 'book/src/SUMMARY.md') continue;
      for (const match of content.matchAll(ANCHOR)) {
        const tag = match[0];
        const attrs = attributesOf(tag);
        const line = lineOf(content, match.index!);
        const where = `${file}:${line}`;
        const params = queryOf(attrs.href ?? '');
        if (params.has('seed')) failures.push(`${where}: seeded simulator links are unsupported`);

        const example = attrs['data-example'];
        if (example) {
          if (!SCENARIOS_BY_ID.has(example)) {
            failures.push(`${where}: unknown example "${example}"`);
          }
          const expected = new URLSearchParams([['example', example]]);
          const tab = attrs['data-tab'];
          if (tab !== undefined) {
            if (!ANALYZER_TABS.includes(tab as (typeof ANALYZER_TABS)[number])) {
              failures.push(`${where}: invalid data-tab "${tab}"`);
            }
            expected.set('tab', tab);
          }
          const setup = attrs['data-setup'];
          if (setup !== undefined) {
            if (setup !== '0' && setup !== '1') {
              failures.push(`${where}: invalid data-setup "${setup}"`);
            }
            expected.set('setup', setup);
          }
          if (JSON.stringify(sorted(expected)) !== JSON.stringify(sorted(params))) {
            failures.push(`${where}: href query does not mirror data attributes`);
          }
        } else if (attrs['data-tab'] !== undefined || attrs['data-setup'] !== undefined) {
          failures.push(`${where}: data-tab/data-setup require data-example`);
        }

        const hasDataApp = /\bdata-app\b/.test(tag);
        if (hasDataApp) {
          const mode = attrs['data-mode'];
          if (mode !== undefined && mode !== 'analyzer' && mode !== 'sim') {
            failures.push(`${where}: invalid data-mode "${mode}"`);
          }
          const expected = new URLSearchParams();
          if (mode) expected.set('mode', mode);
          if (JSON.stringify(sorted(expected)) !== JSON.stringify(sorted(params))) {
            failures.push(`${where}: href query does not mirror data-mode`);
          }
        }
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});

describe('scenario book chapters', () => {
  it('maps every scenario to a chapter that links it', () => {
    expect(Object.keys(SCENARIO_BOOK_CHAPTER).sort()).toEqual(
      SCENARIOS.map((scenario) => scenario.id).sort(),
    );
    for (const scenario of SCENARIOS) {
      const chapter = SCENARIO_BOOK_CHAPTER[scenario.id]!;
      const source = `/book/src/${chapter.replace(/\.html$/, '.md')}`;
      expect(BOOK[source], `${scenario.id} → ${chapter} is missing`).toBeDefined();
      expect(BOOK[source], `${scenario.id} is not linked in ${chapter}`).toContain(
        `data-example="${scenario.id}"`,
      );
    }
  });
});
