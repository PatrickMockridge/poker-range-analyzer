//! Full Hold'em board feature table for main-thread conditioning.

use crate::cards::{combo_cards, COMBO_COUNT, COMBO_MASK_HI, COMBO_MASK_LO, CLASS_COUNT};
use crate::draws::{
    classify_draw_shape, DRAW_DOUBLE_GUTSHOT, DRAW_GUTSHOT, DRAW_OESD,
};
use crate::evaluator::{category_of, evaluate_best, PAIR, TWO_PAIR};
use crate::sampling::UsedCards;

const FLAG_FLUSH: u8 = 1;
const FLAG_OESD: u8 = 2;
const FLAG_GUTSHOT: u8 = 4;
const FLAG_DOUBLE_GUTSHOT: u8 = 8;
const FLAG_BACKDOOR_FLUSH: u8 = 16;
const FLAG_BACKDOOR_STRAIGHT: u8 = 32;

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
    score -= (hi as f64 - lo as f64 - 1.0) * 1.5;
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
    let mut i = 1usize;
    while i < CLASS_COUNT {
        let value = ids[i];
        let mut j = i;
        while j > 0 {
            let a = ids[j - 1];
            let score_a = class_score(a);
            let score_b = class_score(value);
            let ordered = score_b > score_a || (score_b == score_a && value < a);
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
        out[id] = (1.0 - rank as f64 / denom) as f32;
    }
    out
}

fn bucket_for_preflop(percentile: f32) -> u8 {
    if percentile >= 0.85 {
        0
    } else if percentile >= 0.55 {
        1
    } else if percentile >= 0.25 {
        2
    } else {
        3
    }
}

/// Layout: [valid, category, percentile, bucket, drawFlags, overcards, score],
/// each of length 1326.
pub fn holdem_feature_packet(board: &[u8]) -> Vec<f64> {
    let mut valid = vec![0f64; COMBO_COUNT];
    let mut category = vec![0f64; COMBO_COUNT];
    let mut percentile = vec![0f64; COMBO_COUNT];
    let mut bucket = vec![3f64; COMBO_COUNT];
    let mut flags = vec![0f64; COMBO_COUNT];
    let mut overcards = vec![0f64; COMBO_COUNT];
    let mut score = vec![0f64; COMBO_COUNT];

    if board.is_empty() {
        let percentiles = preflop_percentiles();
        for combo in 0..COMBO_COUNT {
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
            valid[combo] = 1.0;
            category[combo] = if ra == rb { 1.0 } else { 0.0 };
            percentile[combo] = percentiles[class] as f64;
            bucket[combo] = bucket_for_preflop(percentiles[class]) as f64;
            score[combo] = percentiles[class] as f64;
        }
        return [valid, category, percentile, bucket, flags, overcards, score].concat();
    }

    let mut used = UsedCards::default();
    for &card in board {
        used.add(card);
    }
    let mut valid_combos: Vec<u16> = Vec::with_capacity(COMBO_COUNT);
    let mut scores = [0u32; COMBO_COUNT];
    let mut cards = [0u8; 7];
    for combo in 0..COMBO_COUNT {
        if used.lo & COMBO_MASK_LO[combo] != 0 || used.hi & COMBO_MASK_HI[combo] != 0 {
            continue;
        }
        let (a, b) = combo_cards(combo);
        cards[0] = a;
        cards[1] = b;
        cards[2..2 + board.len()].copy_from_slice(board);
        let hand_score = evaluate_best(&cards[..2 + board.len()]);
        scores[combo] = hand_score;
        score[combo] = hand_score as f64;
        valid[combo] = 1.0;
        category[combo] = category_of(hand_score) as f64;
        let shape = classify_draw_shape((a, b), board);
        let mut draw_flags = 0u8;
        if shape.flush_draw {
            draw_flags |= FLAG_FLUSH;
        }
        draw_flags |= match shape.straight_draw {
            DRAW_OESD => FLAG_OESD,
            DRAW_GUTSHOT => FLAG_GUTSHOT,
            DRAW_DOUBLE_GUTSHOT => FLAG_DOUBLE_GUTSHOT,
            _ => 0,
        };
        if shape.backdoor_flush_draw {
            draw_flags |= FLAG_BACKDOOR_FLUSH;
        }
        if shape.backdoor_straight_draw {
            draw_flags |= FLAG_BACKDOOR_STRAIGHT;
        }
        flags[combo] = draw_flags as f64;
        overcards[combo] = shape.overcards as f64;
        valid_combos.push(combo as u16);
    }

    valid_combos.sort_unstable_by(|&a, &b| {
        scores[b as usize]
            .cmp(&scores[a as usize])
            .then(a.cmp(&b))
    });
    let denominator = (valid_combos.len().max(1) - 1) as f64;
    for (rank, &combo) in valid_combos.iter().enumerate() {
        let combo = combo as usize;
        let pct = (1.0 - rank as f64 / denominator) as f32;
        percentile[combo] = pct as f64;
        let cat = category[combo] as u32;
        let strong = flags[combo] as u8 & (FLAG_FLUSH | FLAG_OESD | FLAG_GUTSHOT | FLAG_DOUBLE_GUTSHOT) != 0;
        bucket[combo] = if cat >= TWO_PAIR {
            0.0
        } else if cat == PAIR {
            if pct >= 0.8 {
                0.0
            } else {
                1.0
            }
        } else if cat == 0 && strong {
            2.0
        } else {
            3.0
        };
    }

    [valid, category, percentile, bucket, flags, overcards, score].concat()
}
