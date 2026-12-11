//! Classify flush/straight draw shapes for a two-card Hold'em or Omaha pair.
//! Ported from `classifyDrawShape` in `src/engine/draws.ts`.

use crate::evaluator::STRAIGHT_HIGH;

pub const DRAW_NONE: u8 = 0;
pub const DRAW_GUTSHOT: u8 = 1;
pub const DRAW_OESD: u8 = 2;
pub const DRAW_DOUBLE_GUTSHOT: u8 = 3;
pub const DRAW_COMPLETE: u8 = 4;

#[derive(Clone, Copy, Debug, Default)]
pub struct DrawShape {
    pub flush_draw: bool,
    pub backdoor_flush_draw: bool,
    pub straight_draw: u8,
    pub backdoor_straight_draw: bool,
    pub overcards: u8,
}

fn straight_window(high: i32) -> u32 {
    if high == 3 {
        (1 << 12) | 0b1111
    } else {
        0b11111u32 << (high - 4)
    }
}

fn window_includes_hero(high: i32, hero_mask: u32) -> bool {
    straight_window(high) & hero_mask != 0
}

fn has_backdoor_straight(mask: u32, hero_mask: u32) -> bool {
    let highs = [12i32, 11, 10, 9, 8, 7, 6, 5, 4, 3];
    let mut index = 0usize;
    while index < highs.len() {
        let high = highs[index];
        let window = straight_window(high);
        if window & hero_mask != 0 {
            let count = (window & mask).count_ones();
            if count >= 3 {
                return true;
            }
        }
        index += 1;
    }
    false
}

pub fn classify_draw_shape(hero: (u8, u8), board: &[u8]) -> DrawShape {
    let mut shape = DrawShape::default();
    if board.is_empty() || board.len() >= 5 {
        return shape;
    }
    let hero_mask = (1u32 << (hero.0 >> 2)) | (1u32 << (hero.1 >> 2));
    let hero_suits = [hero.0 & 3, hero.1 & 3];

    let mut rank_mask = 0u32;
    let mut rank_counts = [0u8; 13];
    let mut suit_counts = [0u8; 4];
    for &card in &[hero.0, hero.1] {
        rank_mask |= 1 << (card >> 2);
        rank_counts[(card >> 2) as usize] += 1;
        suit_counts[(card & 3) as usize] += 1;
    }
    for &card in board {
        rank_mask |= 1 << (card >> 2);
        rank_counts[(card >> 2) as usize] += 1;
        suit_counts[(card & 3) as usize] += 1;
    }

    for suit in 0..4usize {
        if suit_counts[suit] == 4 && (hero_suits[0] as usize == suit || hero_suits[1] as usize == suit)
        {
            shape.flush_draw = true;
        } else if board.len() == 3
            && suit_counts[suit] == 3
            && (hero_suits[0] as usize == suit || hero_suits[1] as usize == suit)
        {
            shape.backdoor_flush_draw = true;
        }
    }

    if STRAIGHT_HIGH[(rank_mask & 0x1fff) as usize] != 0 {
        shape.straight_draw = DRAW_COMPLETE;
    } else {
        let mut completing: [i32; 13] = [-1; 13];
        let mut completing_count = 0usize;
        for rank in 0..13u32 {
            if rank_mask & (1 << rank) != 0 {
                continue;
            }
            let high = STRAIGHT_HIGH[((rank_mask | (1 << rank)) & 0x1fff) as usize];
            if high == 0 || !window_includes_hero(high as i32 - 1, hero_mask) {
                continue;
            }
            completing[completing_count] = rank as i32;
            completing_count += 1;
        }
        if completing_count == 1 {
            shape.straight_draw = DRAW_GUTSHOT;
        } else if completing_count >= 2 {
            let diff = (completing[0] - completing[completing_count - 1]).abs();
            shape.straight_draw = if diff == 5 { DRAW_OESD } else { DRAW_DOUBLE_GUTSHOT };
        }
        if board.len() == 3 && shape.straight_draw == DRAW_NONE {
            shape.backdoor_straight_draw = has_backdoor_straight(rank_mask, hero_mask);
        }
    }

    let max_board_rank = board.iter().map(|card| card >> 2).max().unwrap_or(0);
    let mut board_ranks = 0u32;
    for &card in board {
        board_ranks |= 1 << (card >> 2);
    }
    let (ra, rb) = (hero.0 >> 2, hero.1 >> 2);
    if ra != rb {
        let mut overcards = 0u8;
        if ra > max_board_rank && board_ranks & (1 << ra) == 0 {
            overcards += 1;
        }
        if rb > max_board_rank && board_ranks & (1 << rb) == 0 {
            overcards += 1;
        }
        shape.overcards = overcards;
    }

    shape
}

#[inline]
pub fn straight_quality(kind: u8) -> f64 {
    match kind {
        DRAW_OESD => 1.0,
        DRAW_DOUBLE_GUTSHOT => 0.75,
        DRAW_GUTSHOT => 0.5,
        _ => 0.0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn four_flush_is_a_flush_draw() {
        // Ah Kh on Qh 7h 2c: four hearts including both hole cards.
        let shape = classify_draw_shape((12 * 4 + 2, 11 * 4 + 2), &[10 * 4 + 2, 5 * 4 + 2, 0]);
        assert!(shape.flush_draw);
    }

    #[test]
    fn gutshot_detected() {
        // 9T on 8 6 2 needs a 7 (gutshot); one missing rank completes.
        let shape = classify_draw_shape((7 * 4, 8 * 4), &[6 * 4, 4 * 4, 0]);
        assert!(shape.straight_draw != DRAW_NONE);
    }
}
