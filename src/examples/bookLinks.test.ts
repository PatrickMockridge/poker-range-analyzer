import { describe, expect, it } from 'vitest';
import { SCENARIOS_BY_ID } from './index';

const BOOK = import.meta.glob('/book/src/**/*.md', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

const IMAGES = import.meta.glob('/book/src/images/app/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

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
      if (file.startsWith('book/src/examples/generated/')) continue;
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
