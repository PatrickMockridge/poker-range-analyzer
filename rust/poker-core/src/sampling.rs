//! Weighted combo samplers, ported exactly from `src/engine/sampling.ts`.

use crate::cards::{self, COMBO_CLASS, COMBO_COUNT, COMBO_MASK_HI, COMBO_MASK_LO};
use crate::rng::Rng;

const DEFAULT_RETRY_ATTEMPTS: usize = 48;

#[derive(Clone, Copy, Debug, Default)]
pub struct UsedCards {
    pub lo: u32,
    pub hi: u32,
}

impl UsedCards {
    #[inline]
    pub fn clear(&mut self) {
        self.lo = 0;
        self.hi = 0;
    }

    #[inline]
    pub fn add(&mut self, card: u8) {
        if card < 32 {
            self.lo |= 1 << card;
        } else {
            self.hi |= 1 << (card - 32);
        }
    }

    #[inline]
    pub fn remove(&mut self, card: u8) {
        if card < 32 {
            self.lo &= !(1 << card);
        } else {
            self.hi &= !(1 << (card - 32));
        }
    }

    #[inline]
    pub fn has(&self, card: u8) -> bool {
        if card < 32 {
            (self.lo >> card) & 1 != 0
        } else {
            (self.hi >> (card - 32)) & 1 != 0
        }
    }

    /// True when the two-card combo shares no card with the dead set.
    #[inline]
    pub fn allows(&self, combo: usize) -> bool {
        (self.lo & COMBO_MASK_LO[combo]) == 0 && (self.hi & COMBO_MASK_HI[combo]) == 0
    }
}

pub struct ComboSampler {
    pub combo_ids: Vec<u16>,
    pub weights: Vec<u32>,
    pub cumulative: Vec<u32>,
    pub total_weight: u32,
}

impl ComboSampler {
    pub fn from_range(range: &[u8]) -> Self {
        assert_eq!(range.len(), cards::CLASS_COUNT, "range must have 169 weights");
        let mut combo_ids = Vec::with_capacity(COMBO_COUNT);
        let mut weights = Vec::with_capacity(COMBO_COUNT);
        let mut total_weight = 0u32;
        for combo in 0..COMBO_COUNT {
            let weight = range[COMBO_CLASS[combo] as usize] as u32;
            if weight != 0 {
                combo_ids.push(combo as u16);
                weights.push(weight);
                total_weight += weight;
            }
        }
        let mut cumulative = Vec::with_capacity(combo_ids.len());
        let mut running = 0u32;
        for &weight in &weights {
            running += weight;
            cumulative.push(running);
        }
        ComboSampler {
            combo_ids,
            weights,
            cumulative,
            total_weight,
        }
    }

    pub fn allows_any(&self, used: &UsedCards) -> bool {
        self.combo_ids
            .iter()
            .any(|&combo| used.allows(combo as usize))
    }
}

/// Weighted rejection sampling with a filtered fallback, identical to
/// `sampleCombo` in TypeScript. Returns -1 when no combo is available.
pub fn sample_combo(rng: &mut Rng, sampler: &ComboSampler, used: &UsedCards) -> i32 {
    if sampler.total_weight == 0 {
        return -1;
    }
    for _ in 0..DEFAULT_RETRY_ATTEMPTS {
        let target = rng.next_int(sampler.total_weight);
        let mut lo = 0usize;
        let mut hi = sampler.cumulative.len() - 1;
        while lo < hi {
            let mid = (lo + hi) >> 1;
            if sampler.cumulative[mid] <= target {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        let combo = sampler.combo_ids[lo];
        if used.allows(combo as usize) {
            return combo as i32;
        }
    }

    let mut total = 0u32;
    for (i, &combo) in sampler.combo_ids.iter().enumerate() {
        if used.allows(combo as usize) {
            total += sampler.weights[i];
        }
    }
    if total == 0 {
        return -1;
    }
    let mut target = rng.next_int(total) as i64;
    for (i, &combo) in sampler.combo_ids.iter().enumerate() {
        if !used.allows(combo as usize) {
            continue;
        }
        target -= sampler.weights[i] as i64;
        if target < 0 {
            return combo as i32;
        }
    }
    -1
}

pub struct BeliefSampler {
    pub combo_ids: Vec<u16>,
    pub weights: Vec<f64>,
    pub cumulative: Vec<f64>,
    pub total_weight: f64,
}

impl BeliefSampler {
    pub fn from_belief(belief: &[f32]) -> Self {
        assert_eq!(belief.len(), COMBO_COUNT, "belief must have 1326 weights");
        let mut combo_ids = Vec::with_capacity(COMBO_COUNT);
        let mut weights = Vec::with_capacity(COMBO_COUNT);
        let mut total_weight = 0.0f64;
        for combo in 0..COMBO_COUNT {
            let weight = belief[combo] as f64;
            if weight > 0.0 {
                combo_ids.push(combo as u16);
                weights.push(weight);
                total_weight += weight;
            }
        }
        let mut cumulative = Vec::with_capacity(combo_ids.len());
        let mut running = 0.0f64;
        for &weight in &weights {
            running += weight;
            cumulative.push(running);
        }
        BeliefSampler {
            combo_ids,
            weights,
            cumulative,
            total_weight,
        }
    }

    pub fn allows_any(&self, used: &UsedCards) -> bool {
        self.combo_ids
            .iter()
            .any(|&combo| used.allows(combo as usize))
    }
}

pub fn sample_belief_combo(rng: &mut Rng, sampler: &BeliefSampler, used: &UsedCards) -> i32 {
    if sampler.total_weight <= 0.0 {
        return -1;
    }
    for _ in 0..DEFAULT_RETRY_ATTEMPTS {
        let target = rng.next() * sampler.total_weight;
        let mut lo = 0usize;
        let mut hi = sampler.cumulative.len() - 1;
        while lo < hi {
            let mid = (lo + hi) >> 1;
            if sampler.cumulative[mid] <= target {
                lo = mid + 1;
            } else {
                hi = mid;
            }
        }
        let combo = sampler.combo_ids[lo];
        if used.allows(combo as usize) {
            return combo as i32;
        }
    }

    let mut total = 0.0f64;
    for (i, &combo) in sampler.combo_ids.iter().enumerate() {
        if used.allows(combo as usize) {
            total += sampler.weights[i];
        }
    }
    if total <= 0.0 {
        return -1;
    }
    let mut target = rng.next() * total;
    for (i, &combo) in sampler.combo_ids.iter().enumerate() {
        if !used.allows(combo as usize) {
            continue;
        }
        target -= sampler.weights[i];
        if target < 0.0 {
            return combo as i32;
        }
    }
    -1
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn masks_round_trip() {
        let mut used = UsedCards::default();
        used.add(0);
        used.add(51);
        assert!(used.has(0) && used.has(51));
        assert!(!used.allows(0)); // combo 0 is cards 0 and 1
        used.remove(0);
        assert!(!used.has(0));
        assert!(used.allows(0));
        used.remove(51);
        assert!(!used.has(51));
    }

    #[test]
    fn sampler_respects_seed() {
        let mut range = [0u8; 169];
        range[12] = 100; // AA
        let sampler = ComboSampler::from_range(&range);
        assert_eq!(sampler.combo_ids.len(), 6);
        let used = UsedCards::default();
        let mut a = Rng::new(11);
        let mut b = Rng::new(11);
        for _ in 0..100 {
            assert_eq!(
                sample_combo(&mut a, &sampler, &used),
                sample_combo(&mut b, &sampler, &used)
            );
        }
    }
}
