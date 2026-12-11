//! Omaha high/low evaluation using exactly two hole cards and three board
//! cards. Scores match `src/engine/evaluatorOmaha.ts` bit-for-bit.

use crate::evaluator::{evaluate5, rank_of};

const HOLE_PAIRS: [(usize, usize); 6] = [(0, 1), (0, 2), (0, 3), (1, 2), (1, 3), (2, 3)];

const TRIPLES_3: [(usize, usize, usize); 1] = [(0, 1, 2)];
const TRIPLES_4: [(usize, usize, usize); 4] = [(0, 1, 2), (0, 1, 3), (0, 2, 3), (1, 2, 3)];
const TRIPLES_5: [(usize, usize, usize); 10] = [
    (0, 1, 2),
    (0, 1, 3),
    (0, 1, 4),
    (0, 2, 3),
    (0, 2, 4),
    (0, 3, 4),
    (1, 2, 3),
    (1, 2, 4),
    (1, 3, 4),
    (2, 3, 4),
];

pub const LOW_NONE: u32 = 0;

#[inline]
fn triples_for(board_len: usize) -> &'static [(usize, usize, usize)] {
    match board_len {
        3 => &TRIPLES_3,
        4 => &TRIPLES_4,
        _ => &TRIPLES_5,
    }
}

/// Low value of a rank: A=1, 2..=8, and 0 for ranks that cannot make an 8-low.
#[inline]
pub fn low_rank_value(rank: u8) -> u8 {
    if rank == 12 {
        1
    } else if rank <= 6 {
        rank + 2
    } else {
        0
    }
}

pub fn evaluate_omaha_high(hole: &[u8], board: &[u8]) -> Option<u32> {
    if hole.len() != 4 || !(3..=5).contains(&board.len()) {
        return None;
    }
    let triples = triples_for(board.len());
    let mut best = 0u32;
    for &(h0, h1) in &HOLE_PAIRS {
        for &(b0, b1, b2) in triples {
            let score = evaluate5(hole[h0], hole[h1], board[b0], board[b1], board[b2]);
            if score > best {
                best = score;
            }
        }
    }
    Some(best)
}

pub fn evaluate_omaha_low(hole: &[u8], board: &[u8]) -> Option<u32> {
    if hole.len() != 4 || !(3..=5).contains(&board.len()) {
        return None;
    }
    let triples = triples_for(board.len());
    let mut best = LOW_NONE;
    for &(h0, h1) in &HOLE_PAIRS {
        for &(b0, b1, b2) in triples {
            let values = [
                low_rank_value(rank_of(hole[h0])),
                low_rank_value(rank_of(hole[h1])),
                low_rank_value(rank_of(board[b0])),
                low_rank_value(rank_of(board[b1])),
                low_rank_value(rank_of(board[b2])),
            ];
            if values.contains(&0) {
                continue;
            }
            let mut seen = [false; 9];
            let mut paired = false;
            for &value in &values {
                if seen[value as usize] {
                    paired = true;
                    break;
                }
                seen[value as usize] = true;
            }
            if paired {
                continue;
            }
            let mut strengths = [
                8 - values[0],
                8 - values[1],
                8 - values[2],
                8 - values[3],
                8 - values[4],
            ];
            // Insertion sort, descending.
            let mut i = 1;
            while i < 5 {
                let value = strengths[i];
                let mut j = i;
                while j > 0 && strengths[j - 1] < value {
                    strengths[j] = strengths[j - 1];
                    j -= 1;
                }
                strengths[j] = value;
                i += 1;
            }
            let score = ((strengths[0] as u32) << 16)
                | ((strengths[1] as u32) << 12)
                | ((strengths[2] as u32) << 8)
                | ((strengths[3] as u32) << 4)
                | strengths[4] as u32;
            if score > best {
                best = score;
            }
        }
    }
    Some(best)
}

/// The wheel A2345 is the best low and no qualifying low is 0.
pub fn evaluate_omaha(hole: &[u8], board: &[u8]) -> Option<(u32, u32)> {
    Some((
        evaluate_omaha_high(hole, board)?,
        evaluate_omaha_low(hole, board)?,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cards(text: &[u8]) -> Vec<u8> {
        text.to_vec()
    }

    #[test]
    fn wheel_is_best_low() {
        // Hero: A2xx, board: 345xx gives A2345.
        let hole = cards(&[12 * 4, 0 * 4 + 1, 11 * 4, 10 * 4]);
        let board = cards(&[1 * 4, 2 * 4, 3 * 4, 9 * 4, 8 * 4 + 1]);
        let low = evaluate_omaha_low(&hole, &board).unwrap();
        assert_ne!(low, LOW_NONE);
        // 8-7-6-5-4 is worse.
        let hole2 = cards(&[4 * 4, 6 * 4 + 1, 11 * 4, 10 * 4]);
        let board2 = cards(&[5 * 4, 3 * 4, 2 * 4, 9 * 4, 8 * 4 + 1]);
        let low2 = evaluate_omaha_low(&hole2, &board2).unwrap();
        assert!(low > low2);
    }

    #[test]
    fn nine_high_is_not_a_low() {
        let hole = cards(&[12 * 4, 0 * 4, 11 * 4, 10 * 4]);
        // Board has 9,8,7 so the best low would need the 9.
        let board = cards(&[7 * 4, 6 * 4, 5 * 4, 9 * 4, 8 * 4]);
        // A2 + 9,8,7 -> 9-high, invalid.
        assert_eq!(evaluate_omaha_low(&hole, &board).unwrap(), LOW_NONE);
    }

    #[test]
    fn exactly_two_hole_cards() {
        // Four aces in hand cannot make quads; only two aces play.
        let hole = cards(&[12 * 4, 12 * 4 + 1, 12 * 4 + 2, 12 * 4 + 3]);
        let board = cards(&[0 * 4, 1 * 4, 2 * 4, 3 * 4, 4 * 4]);
        let high = evaluate_omaha_high(&hole, &board).unwrap();
        assert_eq!(crate::evaluator::category_of(high), crate::evaluator::PAIR);
    }
}
