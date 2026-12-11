/**
 * STRAIGHT_HIGH[mask] = highRank + 1 for the best 5-card straight inside a
 * 13-bit rank mask, or 0 if none. Rank values are 0..12 (2..A).
 * The wheel (A2345) is reported as high rank 3 (the five).
 */
export const STRAIGHT_HIGH = new Uint8Array(8192);

for (let mask = 0; mask < 8192; mask++) {
  let value = 0;
  for (let h = 12; h >= 4; h--) {
    const window = 0b11111 << (h - 4);
    if ((mask & window) === window) {
      value = h + 1;
      break;
    }
  }
  if (value === 0) {
    const wheel = (1 << 12) | 0b1111; // A, 5, 4, 3, 2
    if ((mask & wheel) === wheel) value = 4; // high rank 3 -> 5-high
  }
  STRAIGHT_HIGH[mask] = value;
}

/** High rank (0..12) of the best straight in the mask, or -1. */
export const straightHigh = (mask: number): number =>
  STRAIGHT_HIGH[mask] === 0 ? -1 : STRAIGHT_HIGH[mask] - 1;
