import { useSyncExternalStore } from 'react';
import {
  DARK_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  readThemeChoice,
  resolveTheme,
  systemPrefersDark,
  writeThemeChoice,
  type ThemeChoice,
} from './theme';

/**
 * External store for the appearance preference.
 *
 * Design: the preference is ambient UI state, not analyzer state. The store owns the single
 * source of truth, applies the resolved `data-theme` to `<html>`, and notifies subscribers.
 * `useSyncExternalStore` keeps React views consistent with the boot-time attribute.
 *
 * @spec U-LOCAL
 */

let choice: ThemeChoice = readThemeChoice();
let listening = false;
const listeners = new Set<() => void>();

function apply(): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(choice, systemPrefersDark());
  root.dataset.themeChoice = choice;
}

function emit(): void {
  for (const listener of listeners) listener();
}

function onChange(): void {
  apply();
  emit();
}

function onStorage(event: StorageEvent): void {
  if (event.key !== null && event.key !== THEME_STORAGE_KEY) return;
  choice = readThemeChoice();
  onChange();
}

function onMediaChange(): void {
  if (choice === 'system') onChange();
}

function listen(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('storage', onStorage);
  try {
    window.matchMedia?.(DARK_MEDIA_QUERY).addEventListener?.('change', onMediaChange);
  } catch {
    // Older engines may not expose addEventListener on MediaQueryList.
  }
}

export function getThemeChoice(): ThemeChoice {
  return choice;
}

export function setThemeChoice(next: ThemeChoice): void {
  choice = next;
  writeThemeChoice(next);
  listen();
  onChange();
}

export function subscribeTheme(listener: () => void): () => void {
  listeners.add(listener);
  listen();
  return () => {
    listeners.delete(listener);
  };
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(subscribeTheme, getThemeChoice, getThemeChoice);
}

// Apply before React mounts so a deep link or a reload paints the right theme immediately.
apply();
