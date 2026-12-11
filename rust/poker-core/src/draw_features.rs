//! Five-card draw features, ported from `src/engine/belief/drawFeatures.ts`.

use crate::evaluator::{category_of, evaluate5, FLUSH, FULL_HOUSE, PAIR, STRAIGHT, TRIPS, TWO_PAIR};
use crate::evaluator::STRAIGHT_HIGH;
use crate::sparse::combo_unrank;

pub const STRAIGHT_NONE: f64 = 0.0;
pub const STRAIGHT_GUTSHOT: f64 = 1.0;
pub const STRAIGHT_OESD: f64 = 2.0;
pub const STRAIGHT_DOUBLE_GUTSHOT: f64 = 3.0;

fn straight_draw_of(cards: &[u8]) -> f64 {
    let mut mask = 0u32;
    for &card in cards {
        mask |= 1 << (card >> 2);
    }
    if STRAIGHT_HIGH[(mask & 0x1fff) as usize] != 0 {
        return STRAIGHT_NONE;
    }
    let mut completing: [i32; 13] = [-1; 13];
    let mut count = 0usize;
    for rank in 0..13i32 {
        if mask & (1 << rank) != 0 {
            continue;
        }
        if STRAIGHT_HIGH[((mask | (1 << rank)) & 0x1fff) as usize] != 0 {
            completing[count] = rank;
            count += 1;
        }
    }
    if count == 1 {
        return STRAIGHT_GUTSHOT;
    }
    if count >= 2 {
        return if completing[count - 1] - completing[0] == 5 {
            STRAIGHT_OESD
        } else {
            STRAIGHT_DOUBLE_GUTSHOT
        };
    }
    STRAIGHT_NONE
}

fn quality_of(flush_draw: bool, straight: f64) -> f64 {
    if flush_draw {
        return 1.0;
    }
    if straight == STRAIGHT_OESD {
        return 0.9;
    }
    if straight == STRAIGHT_DOUBLE_GUTSHOT {
        return 0.75;
    }
    if straight == STRAIGHT_GUTSHOT {
        return 0.5;
    }
    0.0
}

/// Per combo: score, category, pairRank, tripsRank, maxSuit, flushDraw,
/// straightDraw, drawQuality, highCards, drawCountHint, bucket.
pub fn draw_features(combo_ids: &[u32], hole_size: usize) -> Vec<f64> {
    let mut out = Vec::with_capacity(combo_ids.len() * 11);
    let mut cards = [0u8; 5];
    for &id in combo_ids {
        if hole_size != 5 || combo_unrank(id, 5, &mut cards).is_none() {
            out.extend_from_slice(&[0.0; 11]);
            continue;
        }
        let score = evaluate5(cards[0], cards[1], cards[2], cards[3], cards[4]);
        let category = category_of(score);
        let pair_rank = if category == PAIR {
            ((score >> 16) & 0xf) as f64
        } else {
            -1.0
        };
        let trips_rank = if category == TRIPS || category == FULL_HOUSE {
            ((score >> 16) & 0xf) as f64
        } else {
            -1.0
        };
        let mut suits = [0u8; 4];
        for &card in &cards {
            suits[(card & 3) as usize] += 1;
        }
        let max_suit = *suits.iter().max().unwrap_or(&0) as f64;
        let flush_draw = max_suit == 4.0 && category != FLUSH;
        let straight = straight_draw_of(&cards);
        let quality = quality_of(flush_draw, straight);
        let high_cards = cards.iter().filter(|&&card| card >> 2 >= 10).count() as f64;

        let bucket = if category >= STRAIGHT {
            0.0
        } else if category == TRIPS || category == TWO_PAIR {
            0.0
        } else if category == PAIR {
            if pair_rank >= 10.0 {
                0.0
            } else {
                1.0
            }
        } else if flush_draw || straight != STRAIGHT_NONE {
            2.0
        } else {
            3.0
        };

        let draw_count_hint = if category >= STRAIGHT {
            0.0
        } else if category == TRIPS {
            2.0
        } else if category == TWO_PAIR {
            1.0
        } else if category == PAIR {
            3.0
        } else if flush_draw || straight != STRAIGHT_NONE {
            1.0
        } else if high_cards >= 3.0 {
            3.0
        } else {
            5.0
        };

        out.push(score as f64);
        out.push(category as f64);
        out.push(pair_rank);
        out.push(trips_rank);
        out.push(max_suit);
        out.push(if flush_draw { 1.0 } else { 0.0 });
        out.push(straight);
        out.push(quality);
        out.push(high_cards);
        out.push(draw_count_hint);
        out.push(bucket);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sparse::combo_rank;

    #[test]
    fn four_flush_is_a_draw() {
        // Ah Kh Qh Jh 2c
        let id = combo_rank(&[12 * 4 + 2, 11 * 4 + 2, 10 * 4 + 2, 9 * 4 + 2, 0]).unwrap();
        let packet = draw_features(&[id], 5);
        assert_eq!(packet[5], 1.0);
        assert_eq!(packet[10], 2.0);
    }
}
