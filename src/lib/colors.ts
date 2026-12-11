/**
 * Theme-aware chart colors.
 *
 * Design: every data series resolves through a CSS custom property so the four themes can
 * re-step the same identities without a JavaScript color fork. The palettes themselves live in
 * `src/styles/app.css` and are validated per surface there.
 */

/** Ten seat identities, in fixed order. */
export const SEAT_COLORS: readonly string[] = Array.from(
  { length: 10 },
  (_, index) => `var(--seat-${index + 1})`,
);

export function seatColor(index: number): string {
  return SEAT_COLORS[index % SEAT_COLORS.length]!;
}

/**
 * Sequential range-weight ramp. Step 1 is the darkest, step 6 the lightest; the ink token
 * flips to dark on the light steps.
 */
export function rangeCellColors(weight: number): { background: string; color: string } {
  if (weight === 0) return { background: 'var(--cell-empty)', color: 'var(--muted)' };
  let step: number;
  if (weight >= 100) step = 6;
  else if (weight >= 80) step = 5;
  else if (weight >= 60) step = 4;
  else if (weight >= 40) step = 3;
  else if (weight >= 20) step = 2;
  else step = 1;
  return {
    background: `var(--range-step-${step})`,
    color: `var(--range-ink-${step})`,
  };
}

/** Ordinal ramp used for per-player equity bar fills. */
export function barColor(index: number): string {
  return seatColor(index);
}

/**
 * Range-composition identities. Fixed order, always paired with a text label:
 * value / medium / draw (semi-bluff) / air (bluff).
 */
export const COMPOSITION_COLORS: readonly string[] = [
  'var(--comp-value)',
  'var(--comp-medium)',
  'var(--comp-draw)',
  'var(--comp-air)',
];

export const COMPOSITION_LABELS: readonly string[] = [
  'Value',
  'Medium',
  'Draw / semi-bluff',
  'Air / bluff',
];

export function compositionColor(bucket: number): string {
  return COMPOSITION_COLORS[bucket % COMPOSITION_COLORS.length]!;
}
