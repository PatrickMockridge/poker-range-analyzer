//! Hold'em board feature buckets used by candidate EV response sampling.
//! Ported from `src/engine/belief/features.ts`, `preflopStrength.ts`,
//! `buckets.ts`, and the draw-shape classifier in `draws.ts`.

use crate::cards::{combo_cards, COMBO_COUNT, COMBO_MASK_HI, COMBO_MASK_LO, CLASS_COUNT};
use crate::draws::{classify_draw_shape, DRAW_DOUBLE_GUTSHOT, DRAW_GUTSHOT, DRAW_OESD};
use crate::evaluator::{category_of, evaluate_best};
use crate::evaluator::{PAIR, TWO_PAIR};
use crate::sampling::UsedCards;

pub const BUCKET_VALUE: u8 = 0;
pub const BUCKET_MEDIUM: u8 = 1;
pub const BUCKET_DRAW: u8 = 2;
pub const BUCKET_AIR: u8 = 3;

fn class_ranks(id: usize) -> (u8, u8, bool, bool) {
    if id < 13 {
        return (id as u8, id as u8, false, true);
    }
    let suited = id < 91;
    let idx = if suited { id - 13 } else { id - 91 };
    let mut hi = 1usize;
    while ((hi + 1) * hi) / 2 <= idx {
        hi += 1;
    }
    let lo = idx - (hi * (hi - 1)) / 2;
    (hi as u8, lo as u8, suited, false)
}

fn class_score(id: usize) -> f64 {
    let (hi, lo, suited, pair) = class_ranks(id);
    if pair {
        return 60.0 + hi as f64 * 2.2;
    }
    let mut score = hi as f64 * 2.8 + lo as f64;
    let gap = hi as f64 - lo as f64 - 1.0;
    score -= gap * 1.5;
    if suited {
        score += 5.0;
    }
    if hi == 12 {
        score += 2.0;
    }
    score
}

fn preflop_percentiles() -> [f32; CLASS_COUNT] {
    let mut ids: [usize; CLASS_COUNT] = [0; CLASS_COUNT];
    for (index, slot) in ids.iter_mut().enumerate() {
        *slot = index;
    }
    // Stable insertion sort with the same comparator as the TS engine.
    let mut i = 1;
    while i < CLASS_COUNT {
        let value = ids[i];
        let mut j = i;
        while j > 0 {
            let a = ids[j - 1];
            let b = value;
            let score_a = class_score(a);
            let score_b = class_score(b);
            let ordered = score_b > score_a || (score_b == score_a && b < a);
            if !ordered {
                break;
            }
            ids[j] = a;
            j -= 1;
        }
        ids[j] = value;
        i += 1;
    }
    let mut out = [0f32; CLASS_COUNT];
    let denom = (CLASS_COUNT - 1) as f64;
    for (rank, &id) in ids.iter().enumerate() {
        // TypeScript computes the percentile in f64 and stores it in a
        // Float32Array; round at the same point for bit-identical tables.
        out[id] = (1.0 - rank as f64 / denom) as f32;
    }
    out
}

fn bucket_for_preflop_percentile(percentile: f32) -> u8 {
    if percentile >= 0.85 {
        BUCKET_VALUE
    } else if percentile >= 0.55 {
        BUCKET_MEDIUM
    } else if percentile >= 0.25 {
        BUCKET_DRAW
    } else {
        BUCKET_AIR
    }
}

pub struct FeatureTable {
    pub bucket: [u8; COMBO_COUNT],
}

impl FeatureTable {
    pub fn build(board: &[u8]) -> FeatureTable {
        let mut bucket = [BUCKET_AIR; COMBO_COUNT];

        if board.is_empty() {
            let percentiles = preflop_percentiles();
            for combo in 0..COMBO_COUNT {
                // Recover the class id without the dense table: classIdFromRanks.
                let (a, b) = combo_cards(combo);
                let ra = a >> 2;
                let rb = b >> 2;
                let (hi, lo) = if ra > rb { (ra, rb) } else { (rb, ra) };
                let suited = (a & 3) == (b & 3);
                let class = if hi == lo {
                    hi as usize
                } else {
                    let idx = (hi as usize * (hi as usize - 1)) / 2 + lo as usize;
                    if suited {
                        13 + idx
                    } else {
                        91 + idx
                    }
                };
                bucket[combo] = bucket_for_preflop_percentile(percentiles[class]);
            }
            return FeatureTable { bucket };
        }

        let mut used = UsedCards::default();
        for &card in board {
            used.add(card);
        }
        let mut scores = [0u32; COMBO_COUNT];
        let mut valid_combos: Vec<u16> = Vec::with_capacity(COMBO_COUNT);
        let mut cards = [0u8; 7];
        for combo in 0..COMBO_COUNT {
            if used.lo & COMBO_MASK_LO[combo] != 0 || used.hi & COMBO_MASK_HI[combo] != 0 {
                continue;
            }
            let (a, b) = combo_cards(combo);
            cards[0] = a;
            cards[1] = b;
            cards[2..2 + board.len()].copy_from_slice(board);
            let score = evaluate_best(&cards[..2 + board.len()]);
            scores[combo] = score;
            valid_combos.push(combo as u16);
        }
        valid_combos.sort_unstable_by(|&a, &b| {
            scores[b as usize]
                .cmp(&scores[a as usize])
                .then(a.cmp(&b))
        });
        let denominator = (valid_combos.len().max(1) - 1) as f64;
        for (rank, &combo) in valid_combos.iter().enumerate() {
            let percentile = (1.0 - rank as f64 / denominator) as f32;
            let category = category_of(scores[combo as usize]);
            let (a, b) = combo_cards(combo as usize);
            let shape = classify_draw_shape((a, b), board);
            let strong = shape.flush_draw
                || matches!(
                    shape.straight_draw,
                    DRAW_GUTSHOT | DRAW_OESD | DRAW_DOUBLE_GUTSHOT
                );
            bucket[combo as usize] = if category >= TWO_PAIR {
                BUCKET_VALUE
            } else if category == PAIR {
                if percentile >= 0.8 {
                    BUCKET_VALUE
                } else {
                    BUCKET_MEDIUM
                }
            } else if category == 0 && strong {
                // HIGH_CARD
                BUCKET_DRAW
            } else {
                BUCKET_AIR
            };
        }
        FeatureTable { bucket }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn preflop_buckets_cover_every_class() {
        let table = FeatureTable::build(&[]);
        assert!(table.bucket.iter().any(|&b| b == BUCKET_VALUE));
        assert!(table.bucket.iter().any(|&b| b == BUCKET_AIR));
    }

    #[test]
    fn postflop_runs() {
        let table = FeatureTable::build(&[0, 5, 10]);
        assert_eq!(table.bucket.len(), COMBO_COUNT);
    }
}
