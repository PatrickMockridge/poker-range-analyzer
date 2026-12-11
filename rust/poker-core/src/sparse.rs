//! Combinadic ids and sparse weighted sampling for Omaha/draw beliefs.

use crate::sampling::UsedCards;

const fn build_binomial() -> [[u32; 6]; 53] {
    let mut table = [[0u32; 6]; 53];
    let mut n = 0usize;
    while n <= 52 {
        table[n][0] = 1;
        let max_k = if n < 5 { n } else { 5 };
        let mut k = 1usize;
        while k <= max_k {
            let above = if n > 0 { table[n - 1][k - 1] } else { 0 };
            let same = if n > 0 { table[n - 1][k] } else { 0 };
            table[n][k] = above + same;
            k += 1;
        }
        n += 1;
    }
    table
}

pub static BINOMIAL: [[u32; 6]; 53] = build_binomial();

pub const COMBO_COUNTS: [u32; 6] = [1, 52, 1326, 22_100, 270_725, 2_598_960];

#[inline]
pub fn combo_count_for(hole_size: usize) -> Option<u32> {
    COMBO_COUNTS.get(hole_size).copied().filter(|_| (1..=5).contains(&hole_size))
}

/// Colexicographic rank of an unordered N-card combo (cards 0..=51).
pub fn combo_rank(cards: &[u8]) -> Option<u32> {
    if cards.is_empty() || cards.len() > 5 {
        return None;
    }
    let mut sorted = [0u8; 5];
    sorted[..cards.len()].copy_from_slice(cards);
    let n = cards.len();
    let mut i = 1usize;
    while i < n {
        let value = sorted[i];
        let mut j = i;
        while j > 0 && sorted[j - 1] > value {
            sorted[j] = sorted[j - 1];
            j -= 1;
        }
        sorted[j] = value;
        i += 1;
    }
    let mut rank = 0u32;
    for index in 0..n {
        let card = sorted[index];
        if card > 51 {
            return None;
        }
        if index > 0 && sorted[index - 1] == card {
            return None;
        }
        rank += BINOMIAL[card as usize][index + 1];
    }
    Some(rank)
}

/// Decode a combinadic id into `out[..hole_size]`, ascending.
pub fn combo_unrank(id: u32, hole_size: usize, out: &mut [u8; 5]) -> Option<()> {
    if !(1..=5).contains(&hole_size) || id >= COMBO_COUNTS[hole_size] {
        return None;
    }
    let mut remaining = id;
    let mut i = hole_size;
    while i >= 1 {
        let mut card = i as u32 - 1;
        while card + 1 <= 51 && BINOMIAL[(card + 1) as usize][i] <= remaining {
            card += 1;
        }
        out[i - 1] = card as u8;
        remaining -= BINOMIAL[card as usize][i];
        i -= 1;
    }
    Some(())
}

pub struct SparseSampler {
    pub hole_size: usize,
    pub combo_ids: Vec<u32>,
    pub weights: Vec<f64>,
    pub cumulative: Vec<f64>,
    pub total_weight: f64,
}

impl SparseSampler {
    pub fn from_belief(hole_size: usize, combo_ids: &[u32], weights: &[f32]) -> Self {
        let mut ids = Vec::with_capacity(combo_ids.len());
        let mut ws = Vec::with_capacity(combo_ids.len());
        let mut cumulative = Vec::with_capacity(combo_ids.len());
        let mut running = 0.0f64;
        for (index, &id) in combo_ids.iter().enumerate() {
            let weight = weights[index] as f64;
            running += weight;
            ids.push(id);
            ws.push(weight);
            cumulative.push(running);
        }
        SparseSampler {
            hole_size,
            combo_ids: ids,
            weights: ws,
            cumulative,
            total_weight: running,
        }
    }

    #[inline]
    fn allows(&self, id: u32, used: &UsedCards) -> bool {
        let mut buffer = [0u8; 5];
        if combo_unrank(id, self.hole_size, &mut buffer).is_none() {
            return false;
        }
        for &card in &buffer[..self.hole_size] {
            if used.has(card) {
                return false;
            }
        }
        true
    }

    pub fn allows_any(&self, used: &UsedCards) -> bool {
        self.combo_ids.iter().any(|&id| self.allows(id, used))
    }

    /// Weighted rejection sampling with a filtered fallback, identical to
    /// `sampleSparse` in TypeScript.
    pub fn sample(&self, rng: &mut crate::rng::Rng, used: &UsedCards) -> i32 {
        if self.total_weight <= 0.0 || self.combo_ids.is_empty() {
            return -1;
        }
        for _ in 0..48 {
            let target = rng.next() * self.total_weight;
            let mut lo = 0usize;
            let mut hi = self.cumulative.len() - 1;
            while lo < hi {
                let mid = (lo + hi) >> 1;
                if self.cumulative[mid] <= target {
                    lo = mid + 1;
                } else {
                    hi = mid;
                }
            }
            let id = self.combo_ids[lo];
            if self.allows(id, used) {
                return id as i32;
            }
        }
        let mut total = 0.0f64;
        for (index, &id) in self.combo_ids.iter().enumerate() {
            if self.allows(id, used) {
                total += self.weights[index];
            }
        }
        if total <= 0.0 {
            return -1;
        }
        let mut target = rng.next() * total;
        for (index, &id) in self.combo_ids.iter().enumerate() {
            if !self.allows(id, used) {
                continue;
            }
            target -= self.weights[index];
            if target < 0.0 {
                return id as i32;
            }
        }
        -1
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rank_and_unrank_round_trip() {
        for cards in [
            [0u8, 1, 2, 3, 4],
            [0, 51, 50, 49, 48],
            [10, 20, 30, 40, 51],
            [5, 4, 3, 2, 1],
        ] {
            let rank = combo_rank(&cards).unwrap();
            let mut out = [0u8; 5];
            combo_unrank(rank, 5, &mut out).unwrap();
            let mut sorted = cards;
            sorted.sort();
            assert_eq!(out, sorted);
        }
    }

    #[test]
    fn four_card_ids_cover_the_space() {
        assert_eq!(combo_rank(&[0, 1, 2, 3]).unwrap(), 0);
        let last = [48u8, 49, 50, 51];
        assert_eq!(combo_rank(&last).unwrap(), COMBO_COUNTS[4] - 1);
    }
}
