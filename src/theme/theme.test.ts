import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CHOICE,
  THEME_CHOICES,
  THEME_LABELS,
  THEME_STORAGE_KEY,
  isTheme,
  isThemeChoice,
  readThemeChoice,
  resolveTheme,
  writeThemeChoice,
} from './theme';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe('theme resolution', () => {
  it('follows the OS for system and stays explicit otherwise', () => {
    expect(resolveTheme('system', true)).toBe('midnight');
    expect(resolveTheme('system', false)).toBe('ivory');
    for (const theme of ['midnight', 'ivory', 'club', 'contrast'] as const) {
      expect(resolveTheme(theme, true)).toBe(theme);
      expect(resolveTheme(theme, false)).toBe(theme);
    }
  });

  it('defaults to system and rejects unknown values', () => {
    expect(DEFAULT_CHOICE).toBe('system');
    expect(readThemeChoice(null)).toBe('system');
    expect(readThemeChoice(memoryStorage())).toBe('system');
    expect(readThemeChoice(memoryStorage({ [THEME_STORAGE_KEY]: 'neon' }))).toBe('system');
    expect(isThemeChoice('club')).toBe(true);
    expect(isThemeChoice('neon')).toBe(false);
    expect(isTheme('ivory')).toBe(true);
    expect(isTheme('system')).toBe(false);
  });

  it('round-trips the preference through storage', () => {
    const storage = memoryStorage();
    writeThemeChoice('contrast', storage);
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('contrast');
    expect(readThemeChoice(storage)).toBe('contrast');
  });

  it('survives storage failures', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readThemeChoice(broken)).toBe('system');
    expect(() => writeThemeChoice('club', broken)).not.toThrow();
  });

  it('labels every choice', () => {
    for (const choice of THEME_CHOICES) expect(THEME_LABELS[choice]).toBeTruthy();
  });
});

describe('boot script parity', () => {
  it('uses the same storage key and theme ids as the module', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain(THEME_STORAGE_KEY);
    for (const theme of ['midnight', 'ivory', 'club', 'contrast']) {
      expect(html).toContain(theme);
    }
    expect(html).toContain('prefers-color-scheme: dark');
  });
});
