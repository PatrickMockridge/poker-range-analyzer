//! Canonical keep/discard and post-draw belief sampling, ported from
//! `src/engine/belief/drawModel.ts`.

use crate::rng::Rng;
use crate::sampling::UsedCards;
use crate::sparse::{combo_rank, combo_unrank, SparseSampler};
use std::collections::BTreeMap;

fn best_straight_window(cards: &[u8; 5]) -> Option<[bool; 13]> {
    let mut present = [false; 13];
    for &card in cards {
        present[(card >> 2) as usize] = true;
    }
    let mut best: Option<[bool; 13]> = None;
    let mut best_count = 0usize;
    for high in 4..=12i32 {
        let mut window = [false; 13];
        for rank in (high - 4)..=high {
            window[rank as usize] = true;
        }
        let count = (0..13).filter(|&rank| present[rank] && window[rank]).count();
        if count > best_count {
            best_count = count;
            best = Some(window);
        }
    }
    let mut wheel = [false; 13];
    for rank in [12usize, 0, 1, 2, 3] {
        wheel[rank] = true;
    }
    let wheel_count = (0..13).filter(|&rank| present[rank] && wheel[rank]).count();
    if wheel_count > best_count {
        best_count = wheel_count;
        best = Some(wheel);
    }
    if best_count >= 4 {
        best
    } else {
        None
    }
}

pub fn canonical_keep(cards: &[u8; 5], draw_count: u32) -> Vec<u8> {
    let keep_count = (5u32.saturating_sub(draw_count.min(5))) as usize;
    if keep_count == 0 {
        return Vec::new();
    }
    if keep_count == 5 {
        return cards.to_vec();
    }

    let mut counts = [0u8; 13];
    for &card in cards {
        counts[(card >> 2) as usize] += 1;
    }
    let mut groups: Vec<(usize, u8, Vec<u8>)> = Vec::new();
    for rank in 0..13usize {
        if counts[rank] > 0 {
            let group_cards: Vec<u8> = cards
                .iter()
                .copied()
                .filter(|card| (card >> 2) as usize == rank)
                .collect();
            groups.push((rank, counts[rank], group_cards));
        }
    }
    groups.sort_by(|a, b| b.1.cmp(&a.1).then(b.0.cmp(&a.0)));

    let mut ordered: Vec<u8> = Vec::with_capacity(5);
    if groups.first().map(|group| group.1).unwrap_or(0) >= 2 {
        for group in &groups {
            ordered.extend_from_slice(&group.2);
        }
    } else {
        let mut suit_counts = [0u8; 4];
        for &card in cards {
            suit_counts[(card & 3) as usize] += 1;
        }
        let flush_suit = (0..4).find(|&suit| suit_counts[suit] == 4);
        if let Some(suit) = flush_suit {
            ordered.extend(cards.iter().copied().filter(|card| (card & 3) as usize == suit));
            ordered.extend(cards.iter().copied().filter(|card| (card & 3) as usize != suit));
        } else if let Some(window) = best_straight_window(cards) {
            let mut in_window: Vec<u8> = cards
                .iter()
                .copied()
                .filter(|card| window[(card >> 2) as usize])
                .collect();
            in_window.sort_by_key(|card| std::cmp::Reverse(card >> 2));
            ordered.extend(in_window);
            ordered.extend(
                cards
                    .iter()
                    .copied()
                    .filter(|card| !window[(card >> 2) as usize]),
            );
        } else {
            ordered.extend_from_slice(cards);
            ordered.sort_by_key(|card| std::cmp::Reverse(card >> 2));
        }
    }
    ordered.truncate(keep_count);
    ordered
}

fn simulate_final_hand(
    cards: &[u8; 5],
    draw_count: u32,
    used: &mut UsedCards,
    rng: &mut Rng,
) -> Vec<u8> {
    let keep = canonical_keep(cards, draw_count);
    for &card in cards {
        used.add(card);
    }
    let mut final_cards = keep;
    for _ in 0..draw_count {
        let mut card = rng.next_int(52) as u8;
        let mut attempts = 0u32;
        while used.has(card) && attempts < 200 {
            card = rng.next_int(52) as u8;
            attempts += 1;
        }
        if used.has(card) {
            break;
        }
        used.add(card);
        final_cards.push(card);
    }
    final_cards.truncate(5);
    final_cards
}

pub struct PostDrawBelief {
    pub combo_ids: Vec<u32>,
    pub weights: Vec<f32>,
}

pub fn build_post_draw_belief(
    combo_ids: &[u32],
    weights: &[f32],
    draw_count: u32,
    dead_lo: u32,
    dead_hi: u32,
    samples: u32,
    seed: u32,
) -> PostDrawBelief {
    let sampler = SparseSampler::from_belief(5, combo_ids, weights);
    let mut rng = Rng::new(seed);
    let mut counts: BTreeMap<u32, u32> = BTreeMap::new();
    let mut buffer = [0u8; 5];
    for _ in 0..samples {
        let mut used = UsedCards {
            lo: dead_lo,
            hi: dead_hi,
        };
        let combo = sampler.sample(&mut rng, &used);
        if combo < 0 {
            continue;
        }
        if combo_unrank(combo as u32, 5, &mut buffer).is_none() {
            continue;
        }
        let final_cards = simulate_final_hand(&buffer, draw_count, &mut used, &mut rng);
        if final_cards.len() != 5 {
            continue;
        }
        let mut packed = [0u8; 5];
        packed.copy_from_slice(&final_cards);
        if let Some(id) = combo_rank(&packed) {
            *counts.entry(id).or_insert(0) += 1;
        }
    }
    let max_count = counts.values().copied().max().unwrap_or(0);
    if max_count == 0 {
        return PostDrawBelief {
            combo_ids: Vec::new(),
            weights: Vec::new(),
        };
    }
    let capacity = counts.len();
    let mut ids = Vec::with_capacity(capacity);
    let mut ws = Vec::with_capacity(capacity);
    for (id, count) in counts {
        ids.push(id);
        ws.push((100.0 * count as f64 / max_count as f64) as f32);
    }
    PostDrawBelief {
        combo_ids: ids,
        weights: ws,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_keep_stands_pat_for_zero_draws() {
        let cards = [0, 5, 10, 15, 20];
        assert_eq!(canonical_keep(&cards, 0), cards.to_vec());
    }

    #[test]
    fn canonical_keep_keeps_a_pair() {
        // 7s 7h 2c 4d 9s -> keeps both sevens and the nine.
        let cards = [5 * 4, 5 * 4 + 2, 0, 2 * 4 + 1, 7 * 4];
        let keep = canonical_keep(&cards, 2);
        assert_eq!(keep.len(), 3);
        assert!(keep.contains(&(5 * 4)) && keep.contains(&(5 * 4 + 2)));
    }
}
