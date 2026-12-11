//! Card encoding and the dense 1,326-combo tables used by Hold'em.
//! The layout matches `src/engine/cards.ts` exactly.

pub const CLASS_COUNT: usize = 169;
pub const COMBO_COUNT: usize = 1326;

#[inline]
pub fn rank_of(card: u8) -> u8 {
    card >> 2
}

#[inline]
pub fn suit_of(card: u8) -> u8 {
    card & 3
}

#[inline]
pub const fn class_id_from_ranks(hi: u8, lo: u8, suited: bool) -> u16 {
    if hi == lo {
        return hi as u16;
    }
    let idx = (hi as u16 * (hi as u16 - 1)) / 2 + lo as u16;
    if suited {
        13 + idx
    } else {
        91 + idx
    }
}

#[inline]
pub fn combo_class_id(a: u8, b: u8) -> u16 {
    let ra = rank_of(a);
    let rb = rank_of(b);
    let (hi, lo) = if ra > rb { (ra, rb) } else { (rb, ra) };
    class_id_from_ranks(hi, lo, suit_of(a) == suit_of(b))
}

const fn build_combo_cards() -> [[u8; 2]; COMBO_COUNT] {
    let mut out = [[0u8; 2]; COMBO_COUNT];
    let mut index = 0usize;
    let mut a: u8 = 0;
    while a < 52 {
        let mut b = a + 1;
        while b < 52 {
            out[index][0] = a;
            out[index][1] = b;
            index += 1;
            b += 1;
        }
        a += 1;
    }
    out
}

const COMBO_CARDS: [[u8; 2]; COMBO_COUNT] = build_combo_cards();

const fn build_combo_class() -> [u16; COMBO_COUNT] {
    let mut out = [0u16; COMBO_COUNT];
    let mut i = 0usize;
    while i < COMBO_COUNT {
        let a = COMBO_CARDS[i][0];
        let b = COMBO_CARDS[i][1];
        let ra = a >> 2;
        let rb = b >> 2;
        let (hi, lo) = if ra > rb { (ra, rb) } else { (rb, ra) };
        let suited = (a & 3) == (b & 3);
        out[i] = class_id_from_ranks(hi, lo, suited);
        i += 1;
    }
    out
}

pub static COMBO_CLASS: [u16; COMBO_COUNT] = build_combo_class();

const fn build_combo_masks() -> ([u32; COMBO_COUNT], [u32; COMBO_COUNT]) {
    let mut lo_masks = [0u32; COMBO_COUNT];
    let mut hi_masks = [0u32; COMBO_COUNT];
    let mut i = 0usize;
    while i < COMBO_COUNT {
        let a = COMBO_CARDS[i][0];
        let b = COMBO_CARDS[i][1];
        let mut lo = 0u32;
        let mut hi = 0u32;
        if a < 32 {
            lo |= 1 << a;
        } else {
            hi |= 1 << (a - 32);
        }
        if b < 32 {
            lo |= 1 << b;
        } else {
            hi |= 1 << (b - 32);
        }
        lo_masks[i] = lo;
        hi_masks[i] = hi;
        i += 1;
    }
    (lo_masks, hi_masks)
}

const COMBO_MASKS: ([u32; COMBO_COUNT], [u32; COMBO_COUNT]) = build_combo_masks();
pub static COMBO_MASK_LO: [u32; COMBO_COUNT] = COMBO_MASKS.0;
pub static COMBO_MASK_HI: [u32; COMBO_COUNT] = COMBO_MASKS.1;

#[inline]
pub fn combo_cards(combo: usize) -> (u8, u8) {
    let entry = COMBO_CARDS[combo];
    (entry[0], entry[1])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn combo_tables_are_consistent() {
        assert_eq!(COMBO_CARDS[0], [0, 1]);
        assert_eq!(COMBO_CARDS[COMBO_COUNT - 1], [50, 51]);
        // AKo (offsuit) is class 91+ (12*11/2 + 11) = 91 + 77 = 168.
        let a = 12 * 4;
        let k = 11 * 4 + 1;
        assert_eq!(combo_class_id(a, k), 168);
        let a2 = 12 * 4 + 2;
        let k2 = 11 * 4 + 2;
        assert_eq!(combo_class_id(a2, k2), 13 + 77);
    }

    #[test]
    fn masks_match_cards() {
        let (a, b) = combo_cards(5);
        let lo = COMBO_MASK_LO[5];
        let hi = COMBO_MASK_HI[5];
        for card in 0u8..52 {
            let present = if card < 32 {
                lo & (1 << card) != 0
            } else {
                hi & (1 << (card - 32)) != 0
            };
            assert_eq!(present, card == a || card == b);
        }
    }
}
