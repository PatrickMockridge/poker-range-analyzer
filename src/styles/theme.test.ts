import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const CSS = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
const THEMES = ['midnight', 'ivory', 'club', 'contrast'] as const;

const REQUIRED = [
  '--bg',
  '--surface',
  '--surface-2',
  '--surface-3',
  '--border',
  '--border-strong',
  '--text',
  '--secondary',
  '--muted',
  '--brand',
  '--accent',
  '--accent-ink',
  '--focus',
  '--good',
  '--warning',
  '--critical',
  '--cell-empty',
  '--card-face',
  '--card-ink',
  '--card-back',
  '--card-back-2',
  '--card-back-ink',
  '--felt-center',
  '--felt-edge',
  '--suit-clubs',
  '--suit-diamonds',
  '--suit-hearts',
  '--suit-spades',
  '--suit-clubs-ui',
  '--suit-diamonds-ui',
  '--suit-hearts-ui',
  '--suit-spades-ui',
  '--comp-value',
  '--comp-medium',
  '--comp-draw',
  '--comp-air',
  '--shadow-1',
  '--shadow-2',
  '--overlay',
  ...Array.from({ length: 10 }, (_, index) => `--seat-${index + 1}`),
  ...Array.from({ length: 6 }, (_, index) => `--range-step-${index + 1}`),
  ...Array.from({ length: 6 }, (_, index) => `--range-ink-${index + 1}`),
];

function block(theme: string): string {
  const match = CSS.match(new RegExp(`\\[data-theme='${theme}'\\]\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`Missing [data-theme='${theme}'] block`);
  return match[1]!;
}

function value(css: string, token: string): string {
  const match = css.match(new RegExp(`${token}:\\s*([^;]+);`));
  if (!match) throw new Error(`Missing ${token}`);
  return match[1]!.trim();
}

function luminance(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/../g)!
    .map((pair) => parseInt(pair, 16) / 255)
    .map((channel) =>
      channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4),
    );
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(first: string, second: string): number {
  const light = Math.max(luminance(first), luminance(second));
  const dark = Math.min(luminance(first), luminance(second));
  return (light + 0.05) / (dark + 0.05);
}

describe('theme tokens', () => {
  it('defines every required token in every theme', () => {
    for (const theme of THEMES) {
      const css = block(theme);
      const missing = REQUIRED.filter((token) => !css.includes(`${token}:`));
      expect(missing, `${theme} is missing ${missing.join(', ')}`).toEqual([]);
    }
  });

  it('defines every token consumed by the stylesheet', () => {
    const declared = new Set([...CSS.matchAll(/(--[a-z0-9-]+):/g)].map((match) => match[1]!));
    const consumed = new Set([...CSS.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]!));
    const missing = [...consumed].filter((token) => !declared.has(token)).sort();
    expect(missing).toEqual([]);
  });

  it('keeps raw colors inside token declarations', () => {
    const offenders = CSS.split('\n')
      .map((line, index) => ({ line: index + 1, text: line.trim() }))
      .filter(({ text }) => /#[0-9a-fA-F]{3,6}/.test(text))
      .filter(({ text }) => !/^--[a-z0-9-]+:\s*/.test(text));
    expect(offenders).toEqual([]);
  });
});

describe('theme contrast', () => {
  it('meets text, control, card, suit, and range thresholds in all themes', () => {
    const failures: string[] = [];
    for (const theme of THEMES) {
      const css = block(theme);
      const pair = (foreground: string, background: string, minimum: number, label: string) => {
        const ratio = contrast(value(css, foreground), value(css, background));
        if (ratio < minimum) failures.push(`${theme} ${label}: ${ratio.toFixed(2)} < ${minimum}`);
      };
      pair('--text', '--surface', 4.5, 'text/surface');
      pair('--secondary', '--surface', 4.5, 'secondary/surface');
      pair('--muted', '--surface', 4.5, 'muted/surface');
      pair('--accent-ink', '--accent', 4.5, 'accent ink');
      pair('--good', '--surface', 4.5, 'good/surface');
      pair('--warning', '--surface', 4.5, 'warning/surface');
      pair('--critical', '--surface', 4.5, 'critical/surface');
      pair('--border-strong', '--surface', 3, 'control border');
      pair('--card-ink', '--card-face', 4.5, 'card ink');
      pair('--suit-clubs', '--card-face', 3, 'clubs');
      pair('--suit-diamonds', '--card-face', 3, 'diamonds');
      pair('--suit-hearts', '--card-face', 3, 'hearts');
      pair('--suit-spades', '--card-face', 3, 'spades');
      for (let step = 1; step <= 6; step += 1) {
        pair(`--range-ink-${step}`, `--range-step-${step}`, 4.5, `range step ${step}`);
      }
      for (let seat = 1; seat <= 10; seat += 1) {
        pair(`--seat-${seat}`, '--surface', 3, `seat ${seat}`);
      }
      for (const comp of ['value', 'medium', 'draw', 'air']) {
        pair(`--comp-${comp}`, '--surface', 3, `composition ${comp}`);
      }
    }
    expect(failures, failures.join('\n')).toEqual([]);
  });
});
