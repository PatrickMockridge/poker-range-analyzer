//! Allocation-free 5/6/7-card evaluator with the same packed scores as
//! `src/engine/evaluator.ts`. Scores compare directly with `>`.

pub const HIGH_CARD: u32 = 0;
pub const PAIR: u32 = 1;
pub const TWO_PAIR: u32 = 2;
pub const TRIPS: u32 = 3;
pub const STRAIGHT: u32 = 4;
pub const FLUSH: u32 = 5;
pub const FULL_HOUSE: u32 = 6;
pub const QUADS: u32 = 7;
pub const STRAIGHT_FLUSH: u32 = 8;

const fn build_straight_high() -> [u8; 8192] {
    let mut table = [0u8; 8192];
    let mut mask: usize = 0;
    while mask < 8192 {
        let mut value: u8 = 0;
        let mut h: i32 = 12;
        while h >= 4 {
            let window = 0b11111usize << (h - 4);
            if (mask & window) == window {
                value = (h + 1) as u8;
                break;
            }
            h -= 1;
        }
        if value == 0 {
            let wheel = (1usize << 12) | 0b1111;
            if (mask & wheel) == wheel {
                value = 4;
            }
        }
        table[mask] = value;
        mask += 1;
    }
    table
}

pub static STRAIGHT_HIGH: [u8; 8192] = build_straight_high();

#[inline]
pub fn rank_of(card: u8) -> u8 {
    card >> 2
}

#[inline]
pub fn suit_of(card: u8) -> u8 {
    card & 3
}

#[inline]
fn pack(cat: u32, r0: u32, r1: u32, r2: u32, r3: u32, r4: u32) -> u32 {
    (cat << 20) | (r0 << 16) | (r1 << 12) | (r2 << 8) | (r3 << 4) | r4
}

#[inline]
fn fill_top5(mask: u32) -> [u32; 5] {
    let mut top = [0u32; 5];
    let mut n = 0usize;
    let mut r = 12i32;
    while r >= 0 && n < 5 {
        if mask & (1 << r) != 0 {
            top[n] = r as u32;
            n += 1;
        }
        r -= 1;
    }
    top
}

#[inline]
fn score(rank_counts: &[u8; 13], suit_counts: &[u8; 4], suit_masks: &[u32; 4], rank_mask: u32) -> u32 {
    let mut flush_suit: i32 = -1;
    let mut s = 0usize;
    while s < 4 {
        if suit_counts[s] >= 5 {
            flush_suit = s as i32;
            break;
        }
        s += 1;
    }

    if flush_suit >= 0 {
        let sh = STRAIGHT_HIGH[(suit_masks[flush_suit as usize] & 0x1fff) as usize];
        if sh != 0 {
            return pack(STRAIGHT_FLUSH, (sh - 1) as u32, 0, 0, 0, 0);
        }
    }

    let mut quad: i32 = -1;
    let mut trip1: i32 = -1;
    let mut r = 12i32;
    while r >= 0 {
        let c = rank_counts[r as usize];
        if c == 4 {
            quad = r;
            break;
        }
        if c == 3 && trip1 < 0 {
            trip1 = r;
        }
        r -= 1;
    }

    if quad >= 0 {
        let mut kicker = 0u32;
        let mut k = 12i32;
        while k >= 0 {
            if k != quad && rank_counts[k as usize] > 0 {
                kicker = k as u32;
                break;
            }
            k -= 1;
        }
        return pack(QUADS, quad as u32, kicker, 0, 0, 0);
    }

    if trip1 >= 0 {
        let mut pair_for_house: i32 = -1;
        let mut k = 12i32;
        while k >= 0 {
            if k != trip1 && rank_counts[k as usize] >= 2 {
                pair_for_house = k;
                break;
            }
            k -= 1;
        }
        if pair_for_house >= 0 {
            return pack(FULL_HOUSE, trip1 as u32, pair_for_house as u32, 0, 0, 0);
        }
    }

    if flush_suit >= 0 {
        let top = fill_top5(suit_masks[flush_suit as usize]);
        return pack(FLUSH, top[0], top[1], top[2], top[3], top[4]);
    }

    let sh = STRAIGHT_HIGH[(rank_mask & 0x1fff) as usize];
    if sh != 0 {
        return pack(STRAIGHT, (sh - 1) as u32, 0, 0, 0, 0);
    }

    if trip1 >= 0 {
        let mut k1 = 0u32;
        let mut k2 = 0u32;
        let mut found = 0usize;
        let mut k = 12i32;
        while k >= 0 && found < 2 {
            if k != trip1 && rank_counts[k as usize] > 0 {
                if found == 0 {
                    k1 = k as u32;
                } else {
                    k2 = k as u32;
                }
                found += 1;
            }
            k -= 1;
        }
        return pack(TRIPS, trip1 as u32, k1, k2, 0, 0);
    }

    let mut pair1: i32 = -1;
    let mut pair2: i32 = -1;
    let mut k = 12i32;
    while k >= 0 {
        if rank_counts[k as usize] == 2 {
            if pair1 < 0 {
                pair1 = k;
            } else if pair2 < 0 {
                pair2 = k;
            }
        }
        k -= 1;
    }

    if pair1 >= 0 {
        if pair2 >= 0 {
            let mut kicker = 0u32;
            let mut k = 12i32;
            while k >= 0 {
                if k != pair1 && k != pair2 && rank_counts[k as usize] > 0 {
                    kicker = k as u32;
                    break;
                }
                k -= 1;
            }
            return pack(TWO_PAIR, pair1 as u32, pair2 as u32, kicker, 0, 0);
        }
        let mut k1 = 0u32;
        let mut k2 = 0u32;
        let mut k3 = 0u32;
        let mut found = 0usize;
        let mut k = 12i32;
        while k >= 0 && found < 3 {
            if k != pair1 && rank_counts[k as usize] > 0 {
                if found == 0 {
                    k1 = k as u32;
                } else if found == 1 {
                    k2 = k as u32;
                } else {
                    k3 = k as u32;
                }
                found += 1;
            }
            k -= 1;
        }
        return pack(PAIR, pair1 as u32, k1, k2, k3, 0);
    }

    let top = fill_top5(rank_mask);
    pack(HIGH_CARD, top[0], top[1], top[2], top[3], top[4])
}

#[inline]
fn add_card(
    card: u8,
    rank_counts: &mut [u8; 13],
    suit_counts: &mut [u8; 4],
    suit_masks: &mut [u32; 4],
    rank_mask: &mut u32,
) {
    let r = rank_of(card) as usize;
    let s = suit_of(card) as usize;
    rank_counts[r] += 1;
    suit_counts[s] += 1;
    suit_masks[s] |= 1 << r;
    *rank_mask |= 1 << r;
}

macro_rules! evaluate_fixed {
    ($name:ident, $($card:ident),+) => {
        #[inline]
        pub fn $name($($card: u8),+) -> u32 {
            let mut rank_counts = [0u8; 13];
            let mut suit_counts = [0u8; 4];
            let mut suit_masks = [0u32; 4];
            let mut rank_mask = 0u32;
            $(add_card($card, &mut rank_counts, &mut suit_counts, &mut suit_masks, &mut rank_mask);)+
            score(&rank_counts, &suit_counts, &suit_masks, rank_mask)
        }
    };
}

evaluate_fixed!(evaluate5, a, b, c, d, e);
evaluate_fixed!(evaluate6, a, b, c, d, e, f);
evaluate_fixed!(evaluate7, a, b, c, d, e, f, g);

pub fn evaluate_best(cards: &[u8]) -> u32 {
    let mut rank_counts = [0u8; 13];
    let mut suit_counts = [0u8; 4];
    let mut suit_masks = [0u32; 4];
    let mut rank_mask = 0u32;
    for &card in cards {
        add_card(
            card,
            &mut rank_counts,
            &mut suit_counts,
            &mut suit_masks,
            &mut rank_mask,
        );
    }
    score(&rank_counts, &suit_counts, &suit_masks, rank_mask)
}

#[inline]
pub fn category_of(hand_score: u32) -> u32 {
    hand_score >> 20
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn straight_table_boundaries() {
        let wheel = (1u32 << 12) | 0b1111;
        assert_eq!(STRAIGHT_HIGH[wheel as usize], 4);
        let broadway = 0b1_1111 << 8;
        assert_eq!(STRAIGHT_HIGH[broadway as usize], 13);
        let none = 0b1010_1010_1010;
        assert_eq!(STRAIGHT_HIGH[none as usize], 0);
    }

    #[test]
    fn categories() {
        // Ah Kd Qc Js Td -> straight, ranks: A=12,K=11,Q=10,J=9,T=8
        assert_eq!(category_of(evaluate5(12 * 4, 11 * 4 + 1, 10 * 4 + 2, 9 * 4 + 3, 8 * 4 + 1)), STRAIGHT);
        // Flush: Ah Kh Qh Jh 9h
        assert_eq!(category_of(evaluate5(12 * 4 + 2, 11 * 4 + 2, 10 * 4 + 2, 9 * 4 + 2, 7 * 4 + 2)), FLUSH);
        // Quads with kicker
        assert_eq!(category_of(evaluate5(5 * 4, 5 * 4 + 1, 5 * 4 + 2, 5 * 4 + 3, 12 * 4)), QUADS);
    }

    #[test]
    fn seven_card_beats_five_card_subset() {
        let score = evaluate7(12 * 4 + 2, 11 * 4 + 2, 10 * 4 + 2, 9 * 4 + 2, 7 * 4 + 2, 2 * 4, 3 * 4);
        assert_eq!(category_of(score), FLUSH);
    }
}
