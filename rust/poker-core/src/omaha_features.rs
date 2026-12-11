//! Batch Omaha feature computation for sparse beliefs, ported from
//! `src/engine/belief/omahaFeatures.ts`.

use crate::draws::{classify_draw_shape, straight_quality};
use crate::evaluator::{category_of, PAIR, TWO_PAIR};
use crate::omaha::{evaluate_omaha_high, evaluate_omaha_low, low_rank_value, LOW_NONE};
use crate::sparse::combo_unrank;

const HOLE_PAIRS: [(usize, usize); 6] = [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3), (2, 3)];

// High buckets: value=0, medium=1, draw=2, air=3.
const HIGH_VALUE: f64 = 0.0;
const HIGH_MEDIUM: f64 = 1.0;
const HIGH_DRAW: f64 = 2.0;
const HIGH_AIR: f64 = 3.0;
// Low buckets: made=0, draw=1, none=2.
const LOW_MADE: f64 = 0.0;
const LOW_DRAW: f64 = 1.0;
const LOW_NONE_BUCKET: f64 = 2.0;

fn policy_bucket(high_bucket: f64, low_bucket: f64, two_way: bool, high_q: f64, low_q: f64) -> f64 {
    if high_bucket == HIGH_VALUE {
        return 0.0;
    }
    if two_way {
        return 0.0;
    }
    if low_bucket == LOW_MADE {
        return 1.0;
    }
    if high_bucket == HIGH_MEDIUM {
        return 1.0;
    }
    if high_bucket == HIGH_DRAW || low_bucket == LOW_DRAW {
        if high_q >= 0.2 || low_q >= 0.2 {
            return 2.0;
        }
    }
    3.0
}

fn low_ranks_count(cards: &[u8]) -> usize {
    let mut seen = [false; 13];
    let mut count = 0usize;
    for &card in cards {
        let rank = (card >> 2) as usize;
        if low_rank_value(card >> 2) > 0 && !seen[rank] {
            seen[rank] = true;
            count += 1;
        }
    }
    count
}

fn low_draw_quality(hole: &[u8], board: &[u8]) -> f64 {
    if board.is_empty() {
        let hole_lows = low_ranks_count(hole);
        return if hole_lows >= 2 {
            (0.2 * hole_lows as f64).min(0.5)
        } else {
            0.0
        };
    }
    if board.len() >= 5 {
        return 0.0;
    }
    let hole_lows = low_ranks_count(hole);
    let board_lows = low_ranks_count(board);
    if hole_lows < 2 {
        return 0.0;
    }
    let needed_board = 3usize;
    let future = 5 - board.len();
    if board_lows + future < needed_board {
        return 0.0;
    }
    let quality =
        0.35 + 0.15 * board_lows as f64 - if needed_board > board_lows + future { 0.1 } else { 0.0 };
    quality.clamp(0.0, 1.0)
}

fn high_draw_quality(hole: &[u8], board: &[u8]) -> f64 {
    if board.is_empty() || board.len() >= 5 {
        return 0.0;
    }
    let mut best = 0.0f64;
    for &(a, b) in &HOLE_PAIRS {
        let shape = classify_draw_shape((hole[a], hole[b]), board);
        if shape.flush_draw {
            best = best.max(1.0);
        }
        best = best.max(straight_quality(shape.straight_draw));
        if shape.backdoor_flush_draw {
            best = best.max(0.25);
        }
        if shape.backdoor_straight_draw {
            best = best.max(0.2);
        }
    }
    best
}

fn preflop_feature(hole: &[u8]) -> [f64; 9] {
    let mut rank_counts = [0u8; 13];
    let mut first_order: [usize; 13] = [usize::MAX; 13];
    let mut high_ranks = 0usize;
    let mut suits = [0u8; 4];
    for (position, &card) in hole.iter().enumerate() {
        let rank = (card >> 2) as usize;
        rank_counts[rank] += 1;
        if first_order[rank] == usize::MAX {
            first_order[rank] = position;
        }
        if rank >= 10 {
            high_ranks += 1;
        }
        suits[(card & 3) as usize] += 1;
    }
    let max_suit = *suits.iter().max().unwrap_or(&0);

    let mut pairs: [(usize, u8); 4] = [(0, 0); 4];
    let mut pair_count = 0usize;
    let mut ranks: Vec<usize> = (0..13).filter(|&rank| rank_counts[rank] > 0).collect();
    ranks.sort_by_key(|&rank| first_order[rank]);
    for rank in ranks {
        if rank_counts[rank] >= 2 {
            pairs[pair_count] = (rank, rank_counts[rank]);
            pair_count += 1;
        }
    }

    let mut distinct: Vec<usize> = (0..13).filter(|&rank| rank_counts[rank] > 0).collect();
    distinct.sort_unstable_by(|a, b| b.cmp(a));
    let mut connected = 0usize;
    for index in 1..distinct.len() {
        if distinct[index - 1].saturating_sub(distinct[index]) <= 2 {
            connected += 1;
        }
    }

    let high_bucket = if pair_count >= 2 {
        HIGH_VALUE
    } else if pair_count == 1 {
        if pairs[0].0 >= 10 || high_ranks >= 3 {
            HIGH_VALUE
        } else {
            HIGH_MEDIUM
        }
    } else if max_suit >= 2 && high_ranks >= 2 {
        HIGH_DRAW
    } else if connected >= 2 && high_ranks >= 2 {
        HIGH_DRAW
    } else if max_suit >= 3 {
        HIGH_DRAW
    } else {
        HIGH_AIR
    };

    let suit_quality: f64 = if max_suit >= 4 {
        0.85
    } else if max_suit >= 3 {
        0.65
    } else if max_suit >= 2 {
        0.4
    } else {
        0.0
    };
    let quality: f64 = suit_quality.max(if connected >= 2 { 0.45 } else { 0.0 });

    let low_lows = low_ranks_count(hole);
    let low_bucket = if low_lows >= 2 { LOW_DRAW } else { LOW_NONE_BUCKET };
    let low_quality = if low_lows >= 2 {
        (0.2 * low_lows as f64).min(0.6)
    } else {
        0.0
    };
    let two_way = (high_bucket == HIGH_VALUE || high_bucket == HIGH_MEDIUM)
        && low_bucket != LOW_NONE_BUCKET;
    let policy = policy_bucket(high_bucket, low_bucket, two_way, quality, low_quality);

    [
        0.0,
        0.0, // HIGH_CARD
        high_bucket,
        0.0, // LOW_NONE
        low_bucket,
        if two_way { 1.0 } else { 0.0 },
        quality,
        low_quality,
        policy,
    ]
}

/// Per combo: highScore, highCategory, highBucket, lowScore, lowBucket,
/// twoWay, highDrawQuality, lowDrawQuality, policyBucket.
pub fn omaha_features(combo_ids: &[u32], hole_size: usize, board: &[u8]) -> Vec<f64> {
    let mut out = Vec::with_capacity(combo_ids.len() * 9);
    let mut cards = [0u8; 5];
    for &id in combo_ids {
        if combo_unrank(id, hole_size, &mut cards).is_none() || hole_size != 4 {
            out.extend_from_slice(&[0.0; 9]);
            continue;
        }
        let hole = &cards[..4];
        if board.is_empty() {
            out.extend_from_slice(&preflop_feature(hole));
            continue;
        }
        let high_score = evaluate_omaha_high(hole, board).unwrap_or(0);
        let high_category = category_of(high_score);
        let draw_quality = high_draw_quality(hole, board);
        let high_bucket = if high_category >= TWO_PAIR {
            HIGH_VALUE
        } else if high_category == PAIR {
            let pair_rank = ((high_score >> 16) & 0xf) as u8;
            let top_board = board.iter().map(|card| card >> 2).max().unwrap_or(0);
            if pair_rank >= top_board || pair_rank >= 10 {
                HIGH_VALUE
            } else {
                HIGH_MEDIUM
            }
        } else if draw_quality >= 0.2 {
            HIGH_DRAW
        } else {
            HIGH_AIR
        };

        let low_score = evaluate_omaha_low(hole, board).unwrap_or(0);
        let low_q = low_draw_quality(hole, board);
        let low_bucket = if low_score > LOW_NONE {
            LOW_MADE
        } else if low_q > 0.0 {
            LOW_DRAW
        } else {
            LOW_NONE_BUCKET
        };
        let low_quality = if low_bucket == LOW_MADE { 0.0 } else { low_q };
        let two_way = (high_bucket == HIGH_VALUE || high_bucket == HIGH_MEDIUM)
            && low_bucket != LOW_NONE_BUCKET;
        let policy = policy_bucket(high_bucket, low_bucket, two_way, draw_quality, low_quality);

        out.push(high_score as f64);
        out.push(high_category as f64);
        out.push(high_bucket);
        out.push(low_score as f64);
        out.push(low_bucket);
        out.push(if two_way { 1.0 } else { 0.0 });
        out.push(draw_quality);
        out.push(low_quality);
        out.push(policy);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sparse::combo_rank;

    #[test]
    fn preflop_aces_are_value() {
        let id = combo_rank(&[48, 49, 50, 51]).unwrap();
        let packet = omaha_features(&[id], 4, &[]);
        assert_eq!(packet[2], HIGH_VALUE);
        assert_eq!(packet[8], 0.0);
    }
}
