/**
 * 10-seat categorical palette, stepped for the dark chart surface (#1a1a19)
 * and validated (lightness band, chroma floor, adjacent CVD separation,
 * normal-vision floor, contrast) with the dataviz palette validator.
 */
export const SEAT_COLORS: readonly string[] = [
  '#3987e5', // blue
  '#d95926', // orange
  '#199e70', // aqua
  '#c98500', // yellow
  '#d55181', // magenta
  '#008300', // green
  '#9085e9', // violet
  '#e66767', // red
  '#00a3a3', // teal
  '#b0752f', // ochre
];

export function seatColor(index: number): string {
  return SEAT_COLORS[index % SEAT_COLORS.length];
}

/**
 * Sequential blue heatmap for range weights on a dark surface: near-zero
 * recedes into the surface (dark blue), 100 is the lightest step.
 */
export function rangeCellColors(weight: number): { background: string; color: string } {
  if (weight === 0) return { background: 'var(--cell-empty)', color: 'var(--muted)' };
  let background: string;
  if (weight >= 100) background = '#9ec5f4';
  else if (weight >= 80) background = '#6da7ec';
  else if (weight >= 60) background = '#3987e5';
  else if (weight >= 40) background = '#256abf';
  else if (weight >= 20) background = '#184f95';
  else background = '#0d366b';
  const color = weight >= 60 ? '#0b0b0b' : '#ffffff';
  return { background, color };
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
  '#199e70', // value
  '#3987e5', // medium
  '#c98500', // draw / semi-bluff
  '#898781', // air / bluff
];

export const COMPOSITION_LABELS: readonly string[] = [
  'Value',
  'Medium',
  'Draw / semi-bluff',
  'Air / bluff',
];

export function compositionColor(bucket: number): string {
  return COMPOSITION_COLORS[bucket % COMPOSITION_COLORS.length];
}
