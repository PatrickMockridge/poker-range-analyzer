/**
 * Theme preference model.
 *
 * Design: the user chooses a *preference* (`system` or one of four themes); the *resolved theme*
 * is the concrete `data-theme` value applied to the document. Resolution is pure so the boot
 * script, the store, and the tests all share the same rules.
 *
 * @spec U-LOCAL
 */

export const THEME_CHOICES = ['system', 'midnight', 'ivory', 'club', 'contrast'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

export const THEMES = ['midnight', 'ivory', 'club', 'contrast'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: 'Match system',
  midnight: 'Midnight',
  ivory: 'Ivory',
  club: 'Club',
  contrast: 'High contrast',
};

export const THEME_STORAGE_KEY = 'poker.theme.v1';
export const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

const DEFAULT_CHOICE: ThemeChoice = 'system';
const FALLBACK_THEME: Theme = 'midnight';

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function safeStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function isThemeChoice(value: unknown): value is ThemeChoice {
  return typeof value === 'string' && (THEME_CHOICES as readonly string[]).includes(value);
}

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

/** `system` follows the OS; every explicit choice resolves to itself. */
export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): Theme {
  if (choice === 'system') return prefersDark ? 'midnight' : 'ivory';
  return choice;
}

export function readThemeChoice(storage: StorageLike | null = safeStorage()): ThemeChoice {
  if (!storage) return DEFAULT_CHOICE;
  try {
    const stored = storage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(stored) ? stored : DEFAULT_CHOICE;
  } catch {
    return DEFAULT_CHOICE;
  }
}

export function writeThemeChoice(
  choice: ThemeChoice,
  storage: StorageLike | null = safeStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // A blocked or full storage must not break the app.
  }
}

export function systemPrefersDark(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
    return window.matchMedia(DARK_MEDIA_QUERY).matches;
  } catch {
    return true;
  }
}

export function resolveChoice(choice: ThemeChoice): Theme {
  return resolveTheme(choice, systemPrefersDark());
}

export { DEFAULT_CHOICE, FALLBACK_THEME };
