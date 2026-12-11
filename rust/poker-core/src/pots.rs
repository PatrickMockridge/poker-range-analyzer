//! Pot layer construction and projection, ported from `src/engine/hand/pots.ts`
//! and `src/engine/ev/potProjection.ts`.

use crate::equity::MAX_PLAYERS;

#[derive(Clone, Debug)]
pub struct Layer {
    pub amount: f64,
    pub eligible: Vec<usize>,
}

#[derive(Clone, Debug)]
pub struct PotBreakdown {
    pub layers: Vec<Layer>,
    pub returns: [f64; MAX_PLAYERS],
    pub dead: f64,
    pub total_pot: f64,
}

pub fn build_pot_layers(contributions: &[f64], folded: &[bool]) -> PotBreakdown {
    let seat_count = contributions.len();
    debug_assert_eq!(folded.len(), seat_count);

    let mut levels = [0.0f64; MAX_PLAYERS];
    let mut level_count = 0usize;
    for &amount in contributions {
        if amount <= 0.0 {
            continue;
        }
        let mut exists = false;
        for level in &levels[..level_count] {
            if *level == amount {
                exists = true;
                break;
            }
        }
        if !exists {
            levels[level_count] = amount;
            level_count += 1;
        }
    }
    // Insertion sort ascending.
    let mut i = 1;
    while i < level_count {
        let value = levels[i];
        let mut j = i;
        while j > 0 && levels[j - 1] > value {
            levels[j] = levels[j - 1];
            j -= 1;
        }
        levels[j] = value;
        i += 1;
    }

    let mut layers = Vec::new();
    let mut returns = [0.0f64; MAX_PLAYERS];
    let mut dead = 0.0f64;
    let mut previous = 0.0f64;

    for &level in &levels[..level_count] {
        let mut contributors = 0usize;
        for &amount in contributions {
            if amount >= level {
                contributors += 1;
            }
        }
        let amount = (level - previous) * contributors as f64;
        previous = level;
        if amount <= 0.0 {
            continue;
        }
        if contributors == 1 {
            if let Some(seat) = contributions.iter().position(|&c| c >= level) {
                returns[seat] += amount;
            }
            continue;
        }
        let mut eligible = Vec::new();
        for seat in 0..seat_count {
            if !folded[seat] && contributions[seat] >= level {
                eligible.push(seat);
            }
        }
        if eligible.is_empty() {
            dead += amount;
            continue;
        }
        layers.push(Layer { amount, eligible });
    }

    let total_pot = layers.iter().map(|layer| layer.amount).sum();
    PotBreakdown {
        layers,
        returns,
        dead,
        total_pot,
    }
}

/// Rebuild layers from base contributions plus a hypothetical action.
pub fn project_layers(
    base_contributions: &[f64],
    base_folded: &[bool],
    additions: &[(usize, f64, bool)],
) -> PotBreakdown {
    let mut contributions = [0.0f64; MAX_PLAYERS];
    let mut folded = [false; MAX_PLAYERS];
    let count = base_contributions.len();
    contributions[..count].copy_from_slice(&base_contributions[..count]);
    folded[..count].copy_from_slice(&base_folded[..count]);
    for &(index, amount, is_folded) in additions {
        if index >= count {
            continue;
        }
        contributions[index] += amount;
        if is_folded {
            folded[index] = true;
        }
    }
    build_pot_layers(&contributions[..count], &folded[..count])
}

/// Hero's chips won from the layers (returns are handled separately).
pub fn share_of_layers(
    layers: &[Layer],
    scores: &[u32],
    hero_index: usize,
) -> f64 {
    let mut share = 0.0f64;
    let mut tied = [0u8; MAX_PLAYERS];
    for layer in layers {
        let mut best: i64 = -1;
        let mut tied_count = 0usize;
        for &index in &layer.eligible {
            let score = *scores.get(index).unwrap_or(&0) as i64;
            if score > best {
                best = score;
                tied_count = 1;
                tied[0] = index as u8;
            } else if score == best {
                tied[tied_count] = index as u8;
                tied_count += 1;
            }
        }
        if tied[..tied_count].contains(&(hero_index as u8)) {
            share += layer.amount / tied_count as f64;
        }
    }
    share
}

pub fn total_layer_amount(layers: &[Layer]) -> f64 {
    layers.iter().map(|layer| layer.amount).sum()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn handles_uncalled_bets_and_side_pots() {
        let contributions = [100.0, 300.0, 300.0];
        let folded = [false, false, false];
        let pot = build_pot_layers(&contributions, &folded);
        assert_eq!(pot.layers.len(), 2);
        assert_eq!(pot.layers[0].amount, 300.0);
        assert_eq!(pot.layers[1].amount, 400.0);
        assert_eq!(pot.total_pot, 700.0);
        assert_eq!(pot.returns[0], 0.0);
    }

    #[test]
    fn hero_share_of_ties() {
        let layers = vec![Layer {
            amount: 100.0,
            eligible: vec![0, 1],
        }];
        let scores = [10, 10, 0];
        assert!((share_of_layers(&layers, &scores, 0) - 50.0).abs() < 1e-12);
    }
}
