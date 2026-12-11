//! Side-pot Hold'em equity over per-combo beliefs, ported from
//! `src/engine/equity/sidePotEquity.ts`.

use crate::cards::{combo_cards, COMBO_COUNT};
use crate::equity::{EngineError, MAX_PLAYERS};
use crate::evaluator::evaluate7;
use crate::rng::Rng;
use crate::sampling::{sample_belief_combo, BeliefSampler, UsedCards};

struct PreparedPlayer {
    fixed: Option<(u8, u8)>,
    sampler: Option<BeliefSampler>,
}

pub struct SidePotSession {
    board: [u8; 5],
    board_len: usize,
    dead: Vec<u8>,
    players: Vec<PreparedPlayer>,
    player_count: usize,
    layers: Vec<f64>,
    layer_eligible: Vec<Vec<usize>>,
    total_pot: f64,
    rng: Rng,
    used: UsedCards,
    full_board: [u8; 5],
    holes: [u8; MAX_PLAYERS * 2],
    scores: [u32; MAX_PLAYERS],
    tied: [u8; MAX_PLAYERS],
    winnings: [f64; MAX_PLAYERS],
    layer_winnings: [f64; MAX_PLAYERS * 32],
    sum_layer_chips: [f64; MAX_PLAYERS * 32],
    sum_share: [f64; MAX_PLAYERS],
    sum_share_sq: [f64; MAX_PLAYERS],
    sum_chips: [f64; MAX_PLAYERS],
    win_count: [u32; MAX_PLAYERS],
    tie_count: [u32; MAX_PLAYERS],
    accepted: u32,
    failed: u32,
    target: u32,
    seed: u32,
}

const MAX_LAYERS: usize = 32;

#[allow(clippy::too_many_arguments)]
impl SidePotSession {
    pub fn new(
        has_belief: &[u8],
        beliefs: &[f32],
        fixed: &[i16],
        board: &[u8],
        dead: &[u8],
        layer_amounts: &[f64],
        layer_offsets: &[u32],
        layer_players: &[u32],
        trials: u32,
        seed: u32,
    ) -> Result<SidePotSession, EngineError> {
        let player_count = fixed.len() / 2;
        if fixed.len() % 2 != 0 || has_belief.len() != player_count {
            return Err(EngineError::new(
                "INVALID_PLAYER_COUNT",
                "Exactly 2 to 10 players are supported",
            ));
        }
        if !(2..=MAX_PLAYERS).contains(&player_count) {
            return Err(EngineError::new(
                "INVALID_PLAYER_COUNT",
                "Exactly 2 to 10 players are supported",
            ));
        }
        if beliefs.len() != player_count * COMBO_COUNT {
            return Err(EngineError::new(
                "INVALID_BELIEF",
                "Every belief must have 1326 combos",
            ));
        }
        if !matches!(board.len(), 0 | 3 | 4 | 5) {
            return Err(EngineError::new(
                "INVALID_BOARD",
                "Board must have 0, 3, 4, or 5 cards",
            ));
        }
        if layer_amounts.is_empty() || layer_offsets.len() != layer_amounts.len() + 1 {
            return Err(EngineError::new(
                "INVALID_LAYER",
                "At least one pot layer is required",
            ));
        }
        if layer_amounts.len() > MAX_LAYERS {
            return Err(EngineError::new("INVALID_LAYER", "Too many pot layers"));
        }

        let mut card_seen = [false; 52];
        let mut base_used = UsedCards::default();
        let mut board_cards = [0u8; 5];
        for (index, &card) in board.iter().enumerate() {
            if card > 51 {
                return Err(EngineError::new(
                    "INVALID_BOARD",
                    "Board must have 0, 3, 4, or 5 cards",
                ));
            }
            if card_seen[card as usize] {
                return Err(EngineError::new(
                    "DUPLICATE_CARD",
                    "Duplicate card in the board",
                ));
            }
            card_seen[card as usize] = true;
            base_used.add(card);
            board_cards[index] = card;
        }
        for &card in dead {
            if card > 51 {
                return Err(EngineError::new(
                    "INVALID_BOARD",
                    "Invalid card in dead cards",
                ));
            }
            if card_seen[card as usize] {
                return Err(EngineError::new(
                    "DUPLICATE_CARD",
                    "Duplicate card in dead cards",
                ));
            }
            card_seen[card as usize] = true;
            base_used.add(card);
        }

        let mut players = Vec::with_capacity(player_count);
        for index in 0..player_count {
            let has = has_belief[index] != 0;
            let a = fixed[index * 2];
            let b = fixed[index * 2 + 1];
            let has_fixed = a >= 0 || b >= 0;
            if has == has_fixed {
                return Err(EngineError::player(
                    "INVALID_PLAYER",
                    "Each player needs exactly one of belief or fixedHand",
                    index,
                ));
            }
            if has_fixed {
                if a < 0 || b < 0 || a > 51 || b > 51 || a == b {
                    return Err(EngineError::player(
                        "INVALID_PLAYER",
                        "Fixed hand is invalid",
                        index,
                    ));
                }
                let (a, b) = (a as u8, b as u8);
                if card_seen[a as usize] || card_seen[b as usize] {
                    return Err(EngineError::player(
                        "DUPLICATE_CARD",
                        "Fixed hand overlaps the board or another hand",
                        index,
                    ));
                }
                card_seen[a as usize] = true;
                card_seen[b as usize] = true;
                base_used.add(a);
                base_used.add(b);
                players.push(PreparedPlayer {
                    fixed: Some((a, b)),
                    sampler: None,
                });
            } else {
                let slice = &beliefs[index * COMBO_COUNT..(index + 1) * COMBO_COUNT];
                let mut mass = 0.0f64;
                for &weight in slice {
                    if weight < 0.0 || !weight.is_finite() {
                        return Err(EngineError::player(
                            "INVALID_BELIEF",
                            "Belief weights must be finite and non-negative",
                            index,
                        ));
                    }
                    mass += weight as f64;
                }
                if mass <= 0.0 {
                    return Err(EngineError::player(
                        "INVALID_BELIEF",
                        "Belief is empty",
                        index,
                    ));
                }
                let sampler = BeliefSampler::from_belief(slice);
                if !sampler.allows_any(&base_used) {
                    return Err(EngineError::player(
                        "NO_VALID_COMBOS",
                        "No valid combos remain for this player",
                        index,
                    ));
                }
                players.push(PreparedPlayer {
                    fixed: None,
                    sampler: Some(sampler),
                });
            }
        }

        let mut layers = Vec::with_capacity(layer_amounts.len());
        let mut layer_eligible: Vec<Vec<usize>> = Vec::with_capacity(layer_amounts.len());
        let mut total_pot = 0.0f64;
        for layer in 0..layer_amounts.len() {
            let amount = layer_amounts[layer];
            if !amount.is_finite() || amount <= 0.0 {
                return Err(EngineError::new(
                    "INVALID_LAYER",
                    "Layer amounts must be positive",
                ));
            }
            let start = layer_offsets[layer] as usize;
            let end = layer_offsets[layer + 1] as usize;
            if end <= start || end > layer_players.len() {
                return Err(EngineError::new(
                    "INVALID_LAYER",
                    "Each layer needs at least one eligible player",
                ));
            }
            let mut eligible = Vec::with_capacity(end - start);
            for &index in &layer_players[start..end] {
                let index = index as usize;
                if index >= player_count {
                    return Err(EngineError::new(
                        "INVALID_LAYER",
                        "Layer references an unknown player",
                    ));
                }
                if !eligible.contains(&index) {
                    eligible.push(index);
                }
            }
            layers.push(amount);
            layer_eligible.push(eligible);
            total_pot += amount;
        }

        Ok(SidePotSession {
            board: board_cards,
            board_len: board.len(),
            dead: dead.to_vec(),
            players,
            player_count,
            layers,
            layer_eligible,
            total_pot,
            rng: Rng::new(seed),
            used: base_used,
            full_board: board_cards,
            holes: [0; MAX_PLAYERS * 2],
            scores: [0; MAX_PLAYERS],
            tied: [0; MAX_PLAYERS],
            winnings: [0.0; MAX_PLAYERS],
            layer_winnings: [0.0; MAX_PLAYERS * MAX_LAYERS],
            sum_layer_chips: [0.0; MAX_PLAYERS * MAX_LAYERS],
            sum_share: [0.0; MAX_PLAYERS],
            sum_share_sq: [0.0; MAX_PLAYERS],
            sum_chips: [0.0; MAX_PLAYERS],
            win_count: [0; MAX_PLAYERS],
            tie_count: [0; MAX_PLAYERS],
            accepted: 0,
            failed: 0,
            target: trials.max(1),
            seed,
        })
    }

    pub fn target(&self) -> u32 {
        self.target
    }
    pub fn accepted(&self) -> u32 {
        self.accepted
    }
    pub fn failed(&self) -> u32 {
        self.failed
    }
    pub fn seed(&self) -> u32 {
        self.seed
    }
    pub fn total_pot(&self) -> f64 {
        self.total_pot
    }
    pub fn done(&self) -> bool {
        self.accepted >= self.target
    }

    pub fn step(&mut self, max_attempts: u32) -> Result<(), EngineError> {
        let max_failed = self.target.saturating_mul(20).saturating_add(10_000);
        for _ in 0..max_attempts {
            if self.done() {
                break;
            }
            if self.run_trial() {
                self.accepted += 1;
            } else {
                self.failed += 1;
                if self.failed > max_failed {
                    return Err(EngineError::new(
                        "NO_VALID_COMBOS",
                        "Too many rejected trials; the ranges overlap too heavily",
                    ));
                }
            }
        }
        Ok(())
    }

    #[inline]
    fn run_trial(&mut self) -> bool {
        let layer_count = self.layers.len();
        self.used.clear();
        for &card in &self.dead {
            self.used.add(card);
        }
        for i in 0..self.board_len {
            self.used.add(self.board[i]);
        }

        for index in 0..self.player_count {
            if let Some((a, b)) = self.players[index].fixed {
                self.used.add(a);
                self.used.add(b);
                self.holes[index * 2] = a;
                self.holes[index * 2 + 1] = b;
                continue;
            }
            let sampler = self.players[index].sampler.as_ref().expect("sampler");
            let combo = sample_belief_combo(&mut self.rng, sampler, &self.used);
            if combo < 0 {
                return false;
            }
            let (a, b) = combo_cards(combo as usize);
            self.holes[index * 2] = a;
            self.holes[index * 2 + 1] = b;
            self.used.add(a);
            self.used.add(b);
        }

        for i in self.board_len..5 {
            let mut card = self.rng.next_int(52) as u8;
            while self.used.has(card) {
                card = self.rng.next_int(52) as u8;
            }
            self.used.add(card);
            self.full_board[i] = card;
        }

        for i in 0..self.player_count {
            self.scores[i] = evaluate7(
                self.full_board[0],
                self.full_board[1],
                self.full_board[2],
                self.full_board[3],
                self.full_board[4],
                self.holes[i * 2],
                self.holes[i * 2 + 1],
            );
        }

        for index in 0..self.player_count {
            self.winnings[index] = 0.0;
            for layer in 0..layer_count {
                self.layer_winnings[index * layer_count + layer] = 0.0;
            }
        }

        for layer in 0..layer_count {
            let eligible = &self.layer_eligible[layer];
            let mut best: i64 = -1;
            let mut tied_count = 0usize;
            for &index in eligible {
                let score = self.scores[index] as i64;
                if score > best {
                    best = score;
                    tied_count = 1;
                    self.tied[0] = index as u8;
                } else if score == best {
                    self.tied[tied_count] = index as u8;
                    tied_count += 1;
                }
            }
            let share = self.layers[layer] / tied_count as f64;
            for t in 0..tied_count {
                let index = self.tied[t] as usize;
                self.winnings[index] += share;
                self.layer_winnings[index * layer_count + layer] += share;
            }
        }

        for index in 0..self.player_count {
            let share = self.winnings[index] / self.total_pot;
            self.sum_share[index] += share;
            self.sum_share_sq[index] += share * share;
            self.sum_chips[index] += self.winnings[index];
            for layer in 0..layer_count {
                self.sum_layer_chips[index * layer_count + layer] +=
                    self.layer_winnings[index * layer_count + layer];
            }
            if share >= 1.0 - 1e-12 {
                self.win_count[index] += 1;
            } else if share > 0.0 {
                self.tie_count[index] += 1;
            }
        }
        true
    }

    pub fn snapshot(&self) -> Vec<f64> {
        let n = if self.accepted == 0 { 1.0 } else { self.accepted as f64 };
        (0..self.player_count)
            .map(|index| self.sum_share[index] / n)
            .collect()
    }

    /// [equity, chipsEv, win, tie, ci95, byLayer...] per player.
    pub fn finish(&self) -> Vec<f64> {
        let layer_count = self.layers.len();
        let n = if self.accepted == 0 { 1.0 } else { self.accepted as f64 };
        let mut out = Vec::with_capacity(self.player_count * (5 + layer_count));
        for index in 0..self.player_count {
            let equity = self.sum_share[index] / n;
            let variance = (self.sum_share_sq[index] / n - equity * equity).max(0.0);
            let ci95 = if self.accepted > 0 {
                1.96 * (variance / n).sqrt()
            } else {
                0.0
            };
            out.push(equity);
            out.push(self.sum_chips[index] / n);
            out.push(self.win_count[index] as f64 / n);
            out.push(self.tie_count[index] as f64 / n);
            out.push(ci95);
            for layer in 0..layer_count {
                out.push(self.sum_layer_chips[index * layer_count + layer] / n);
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn heads_up_side_pot_runs() {
        let mut belief_a = vec![0f32; COMBO_COUNT];
        let mut belief_b = vec![0f32; COMBO_COUNT];
        belief_a[0] = 100.0; // cards 0,1
        belief_b[101] = 100.0; // cards 2,3, disjoint from the first hand
        let beliefs = [belief_a, belief_b].concat();
        let has = [1u8, 1];
        let fixed = [-1i16; 4];
        let board = [12u8, 13, 14];
        let dead: [u8; 0] = [];
        let layers = [100.0];
        let offsets = [0u32, 2];
        let players = [0u32, 1];
        let mut session = SidePotSession::new(
            &has, &beliefs, &fixed, &board, &dead, &layers, &offsets, &players, 500, 3,
        )
        .unwrap();
        while !session.done() {
            session.step(500).unwrap();
        }
        let packet = session.finish();
        assert_eq!(packet.len(), 2 * 6);
        assert!((packet[0] + packet[6] - 1.0).abs() < 1e-9);
    }
}
