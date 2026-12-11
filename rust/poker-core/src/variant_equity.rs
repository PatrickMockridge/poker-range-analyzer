//! Omaha Hi-Lo (8-or-better) and 5-card draw equity over sparse beliefs.

use crate::equity::{EngineError, MAX_PLAYERS};
use crate::evaluator::evaluate5;
use crate::omaha::{evaluate_omaha_high, evaluate_omaha_low, LOW_NONE};
use crate::rng::Rng;
use crate::sampling::UsedCards;
use crate::sparse::{combo_unrank, SparseSampler};

const MAX_LAYERS: usize = 32;

struct PreparedPlayer {
    fixed: Option<[u8; 5]>,
    fixed_len: usize,
    sampler: Option<SparseSampler>,
    folded: bool,
}

pub struct VariantEquitySession {
    omaha: bool,
    hole_size: usize,
    board: [u8; 5],
    board_len: usize,
    dead: Vec<u8>,
    players: Vec<PreparedPlayer>,
    player_count: usize,
    live: Vec<usize>,
    layers: Vec<f64>,
    layer_eligible: Vec<Vec<usize>>,
    total_pot: f64,
    rng: Rng,
    used: UsedCards,
    full_board: [u8; 5],
    holes: [u8; MAX_PLAYERS * 5],
    high_scores: [u32; MAX_PLAYERS],
    low_scores: [u32; MAX_PLAYERS],
    high_winners: [u8; MAX_PLAYERS],
    low_winners: [u8; MAX_PLAYERS],
    winnings: [f64; MAX_PLAYERS],
    high_winnings: [f64; MAX_PLAYERS],
    low_winnings: [f64; MAX_PLAYERS],
    layer_winnings: [f64; MAX_PLAYERS * MAX_LAYERS],
    sum_share: [f64; MAX_PLAYERS],
    sum_share_sq: [f64; MAX_PLAYERS],
    sum_chips: [f64; MAX_PLAYERS],
    sum_high: [f64; MAX_PLAYERS],
    sum_low: [f64; MAX_PLAYERS],
    win_count: [u32; MAX_PLAYERS],
    tie_count: [u32; MAX_PLAYERS],
    scoop_count: [u32; MAX_PLAYERS],
    quarter_count: [u32; MAX_PLAYERS],
    accepted: u32,
    failed: u32,
    target: u32,
    seed: u32,
    hi_lo: bool,
}

#[allow(clippy::too_many_arguments)]
impl VariantEquitySession {
    pub fn new(
        omaha: bool,
        hole_size: usize,
        belief_offsets: &[u32],
        combo_ids: &[u32],
        weights: &[f32],
        fixed: &[i8],
        folded: &[u8],
        has_belief: &[u8],
        board: &[u8],
        dead: &[u8],
        layer_amounts: &[f64],
        layer_offsets: &[u32],
        layer_players: &[u32],
        trials: u32,
        seed: u32,
    ) -> Result<VariantEquitySession, EngineError> {
        let player_count = folded.len();
        if !(2..=MAX_PLAYERS).contains(&player_count)
            || fixed.len() != player_count * hole_size
            || has_belief.len() != player_count
        {
            return Err(EngineError::new(
                "INVALID_PLAYERS",
                "Exactly 2 to 10 players are supported",
            ));
        }
        if omaha {
            if hole_size != 4 {
                return Err(EngineError::new("INVALID_PLAYERS", "Omaha needs four hole cards"));
            }
            if !matches!(board.len(), 0 | 3 | 4 | 5) {
                return Err(EngineError::new(
                    "INVALID_BOARD",
                    "Omaha board must have 0, 3, 4, or 5 cards",
                ));
            }
        } else if hole_size != 5 || !board.is_empty() {
            return Err(EngineError::new(
                "INVALID_BOARD",
                "5-card draw has no community board",
            ));
        }
        if trials == 0 {
            return Err(EngineError::new("INVALID_PLAYERS", "Trials must be positive"));
        }
        if belief_offsets.len() != player_count + 1 {
            return Err(EngineError::new("INVALID_BELIEF", "Belief offsets are invalid"));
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
                    "DUPLICATE_CARD",
                    "Invalid card in the board",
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
                    "DUPLICATE_CARD",
                    "Invalid card in the dead cards",
                ));
            }
            if card_seen[card as usize] {
                return Err(EngineError::new(
                    "DUPLICATE_CARD",
                    "Duplicate card in the dead cards",
                ));
            }
            card_seen[card as usize] = true;
            base_used.add(card);
        }

        let mut players: Vec<PreparedPlayer> = Vec::with_capacity(player_count);
        let mut live = Vec::new();
        for index in 0..player_count {
            let is_folded = folded[index] != 0;
            let start = fixed[index * hole_size] as i16;
            let fixed_slice = &fixed[index * hole_size..(index + 1) * hole_size];
            let has_fixed = start >= 0;
            let belief_start = belief_offsets[index] as usize;
            let belief_end = belief_offsets[index + 1] as usize;
            if belief_end < belief_start
                || belief_end > combo_ids.len()
                || belief_end > weights.len()
            {
                return Err(EngineError::new("INVALID_BELIEF", "Belief offsets are invalid"));
            }
            let has_belief = has_belief[index] != 0;
            if is_folded {
                players.push(PreparedPlayer {
                    fixed: None,
                    fixed_len: 0,
                    sampler: None,
                    folded: true,
                });
                continue;
            }
            live.push(index);
            if has_belief == has_fixed {
                return Err(EngineError::new(
                    "INVALID_BELIEF",
                    "Each live player needs exactly one of a belief or a fixed hand",
                ));
            }
            if has_fixed {
                let mut cards = [0u8; 5];
                for (slot, &card) in fixed_slice.iter().enumerate() {
                    if card < 0 || card > 51 {
                        return Err(EngineError::new(
                            "INVALID_BELIEF",
                            "Fixed hand is invalid",
                        ));
                    }
                    let card = card as u8;
                    if card_seen[card as usize] {
                        return Err(EngineError::new(
                            "DUPLICATE_CARD",
                            "Fixed hand duplicates a visible card",
                        ));
                    }
                    card_seen[card as usize] = true;
                    base_used.add(card);
                    cards[slot] = card;
                }
                players.push(PreparedPlayer {
                    fixed: Some(cards),
                    fixed_len: hole_size,
                    sampler: None,
                    folded: false,
                });
            } else {
                let ids = &combo_ids[belief_start..belief_end];
                let ws = &weights[belief_start..belief_end];
                for &weight in ws {
                    if weight < 0.0 || !weight.is_finite() {
                        return Err(EngineError::new(
                            "INVALID_BELIEF",
                            "Belief weights must be finite and non-negative",
                        ));
                    }
                }
                let sampler = SparseSampler::from_belief(hole_size, ids, ws);
                players.push(PreparedPlayer {
                    fixed: None,
                    fixed_len: 0,
                    sampler: Some(sampler),
                    folded: false,
                });
            }
        }
        if live.len() < 2 {
            return Err(EngineError::new(
                "INVALID_PLAYERS",
                "At least two live players are required",
            ));
        }
        for &index in &live {
            if let Some(sampler) = &players[index].sampler {
                if !sampler.allows_any(&base_used) {
                    return Err(EngineError::new(
                        "NO_VALID_COMBOS",
                        "No valid combos remain for a player",
                    ));
                }
            }
        }
        let cards_needed = if omaha {
            live.len() * 4 + board.len()
        } else {
            live.len() * 5
        };
        if cards_needed > 52 {
            return Err(EngineError::new(
                "INVALID_PLAYERS",
                "Too many cards for the deck",
            ));
        }

        let mut layers = Vec::with_capacity(layer_amounts.len());
        let mut layer_eligible: Vec<Vec<usize>> = Vec::with_capacity(layer_amounts.len());
        let mut total_pot = 0.0f64;
        for layer in 0..layer_amounts.len() {
            let amount = layer_amounts[layer];
            if !amount.is_finite() || amount <= 0.0 || amount.fract() != 0.0 {
                return Err(EngineError::new(
                    "INVALID_LAYER",
                    "Pot layers need a positive amount",
                ));
            }
            let start = layer_offsets[layer] as usize;
            let end = layer_offsets[layer + 1] as usize;
            if end <= start || end > layer_players.len() {
                return Err(EngineError::new(
                    "INVALID_LAYER",
                    "A pot layer needs at least one eligible player",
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
                if folded[index] != 0 {
                    return Err(EngineError::new(
                        "INVALID_LAYER",
                        "Folded players cannot be eligible for a layer",
                    ));
                }
                eligible.push(index);
            }
            layers.push(amount);
            layer_eligible.push(eligible);
            total_pot += amount;
        }
        if total_pot <= 0.0 {
            return Err(EngineError::new("INVALID_LAYER", "The pot must be positive"));
        }

        Ok(VariantEquitySession {
            omaha,
            hole_size,
            board: board_cards,
            board_len: board.len(),
            dead: dead.to_vec(),
            players,
            player_count,
            live,
            layers,
            layer_eligible,
            total_pot,
            rng: Rng::new(seed),
            used: base_used,
            full_board: board_cards,
            holes: [0; MAX_PLAYERS * 5],
            high_scores: [0; MAX_PLAYERS],
            low_scores: [0; MAX_PLAYERS],
            high_winners: [0; MAX_PLAYERS],
            low_winners: [0; MAX_PLAYERS],
            winnings: [0.0; MAX_PLAYERS],
            high_winnings: [0.0; MAX_PLAYERS],
            low_winnings: [0.0; MAX_PLAYERS],
            layer_winnings: [0.0; MAX_PLAYERS * MAX_LAYERS],
            sum_share: [0.0; MAX_PLAYERS],
            sum_share_sq: [0.0; MAX_PLAYERS],
            sum_chips: [0.0; MAX_PLAYERS],
            sum_high: [0.0; MAX_PLAYERS],
            sum_low: [0.0; MAX_PLAYERS],
            win_count: [0; MAX_PLAYERS],
            tie_count: [0; MAX_PLAYERS],
            scoop_count: [0; MAX_PLAYERS],
            quarter_count: [0; MAX_PLAYERS],
            accepted: 0,
            failed: 0,
            target: trials,
            seed,
            hi_lo: omaha,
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
    pub fn hi_lo(&self) -> bool {
        self.hi_lo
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
        for &index in &self.live {
            if let Some(fixed) = self.players[index].fixed {
                for &card in &fixed[..self.players[index].fixed_len] {
                    self.used.add(card);
                }
            }
        }

        for live_index in 0..self.live.len() {
            let index = self.live[live_index];
            if let Some(fixed) = self.players[index].fixed {
                for slot in 0..self.players[index].fixed_len {
                    self.holes[index * 5 + slot] = fixed[slot];
                }
                continue;
            }
            let sampler = match self.players[index].sampler.as_ref() {
                Some(sampler) => sampler,
                None => return false,
            };
            let combo = sampler.sample(&mut self.rng, &self.used);
            if combo < 0 {
                return false;
            }
            let mut cards = [0u8; 5];
            if combo_unrank(combo as u32, self.hole_size, &mut cards).is_none() {
                return false;
            }
            for i in 0..self.hole_size {
                self.holes[index * 5 + i] = cards[i];
                self.used.add(cards[i]);
            }
        }

        if self.omaha {
            for i in self.board_len..5 {
                let mut card = self.rng.next_int(52) as u8;
                while self.used.has(card) {
                    card = self.rng.next_int(52) as u8;
                }
                self.used.add(card);
                self.full_board[i] = card;
            }
            for &index in &self.live {
                let hole = &self.holes[index * 5..index * 5 + 4];
                self.high_scores[index] =
                    evaluate_omaha_high(hole, &self.full_board).unwrap_or(0);
                self.low_scores[index] = evaluate_omaha_low(hole, &self.full_board).unwrap_or(0);
            }
        } else {
            for &index in &self.live {
                let hole = &self.holes[index * 5..index * 5 + 5];
                self.high_scores[index] =
                    evaluate5(hole[0], hole[1], hole[2], hole[3], hole[4]);
                self.low_scores[index] = LOW_NONE;
            }
        }

        for index in 0..self.player_count {
            self.winnings[index] = 0.0;
            self.high_winnings[index] = 0.0;
            self.low_winnings[index] = 0.0;
            for layer in 0..layer_count {
                self.layer_winnings[index * layer_count + layer] = 0.0;
            }
        }

        for layer in 0..layer_count {
            let amount = self.layers[layer];
            let eligible = &self.layer_eligible[layer];
            let mut high_best = 0u32;
            let mut high_count = 0usize;
            for &index in eligible {
                let score = self.high_scores[index];
                if score > high_best {
                    high_best = score;
                    high_count = 1;
                    self.high_winners[0] = index as u8;
                } else if score == high_best && score > 0 {
                    self.high_winners[high_count] = index as u8;
                    high_count += 1;
                }
            }
            if high_count == 0 {
                continue;
            }
            let mut low_best = LOW_NONE;
            let mut low_count = 0usize;
            if self.hi_lo {
                for &index in eligible {
                    let score = self.low_scores[index];
                    if score > low_best {
                        low_best = score;
                        low_count = 1;
                        self.low_winners[0] = index as u8;
                    } else if score == low_best && score > LOW_NONE {
                        self.low_winners[low_count] = index as u8;
                        low_count += 1;
                    }
                }
            }
            if low_count == 0 {
                let share = amount / high_count as f64;
                for t in 0..high_count {
                    let index = self.high_winners[t] as usize;
                    self.winnings[index] += share;
                    self.high_winnings[index] += share;
                    self.layer_winnings[index * layer_count + layer] += share;
                }
            } else {
                let high_share = amount / 2.0 / high_count as f64;
                let low_share = amount / 2.0 / low_count as f64;
                for t in 0..high_count {
                    let index = self.high_winners[t] as usize;
                    self.winnings[index] += high_share;
                    self.high_winnings[index] += high_share;
                    self.layer_winnings[index * layer_count + layer] += high_share;
                }
                for t in 0..low_count {
                    let index = self.low_winners[t] as usize;
                    self.winnings[index] += low_share;
                    self.low_winnings[index] += low_share;
                    self.layer_winnings[index * layer_count + layer] += low_share;
                }
            }
        }

        for &index in &self.live {
            let share = self.winnings[index] / self.total_pot;
            self.sum_share[index] += share;
            self.sum_share_sq[index] += share * share;
            self.sum_chips[index] += self.winnings[index];
            self.sum_high[index] += self.high_winnings[index] / self.total_pot;
            self.sum_low[index] += self.low_winnings[index] / self.total_pot;
            if share >= 1.0 - 1e-12 {
                self.win_count[index] += 1;
            } else if share > 0.0 {
                self.tie_count[index] += 1;
            }
            if share >= 1.0 - 1e-12 {
                self.scoop_count[index] += 1;
            }
            if (share - 0.25).abs() < 1e-9 {
                self.quarter_count[index] += 1;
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

    /// Per player: equity, chipsEv, win, tie, ci95, high, low, scoop,
    /// quartered, then one value per layer.
    pub fn finish(&self) -> Vec<f64> {
        let layer_count = self.layers.len();
        let n = if self.accepted == 0 { 1.0 } else { self.accepted as f64 };
        let mut out = Vec::with_capacity(self.player_count * (9 + layer_count));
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
            out.push(self.sum_high[index] / n);
            out.push(self.sum_low[index] / n);
            out.push(self.scoop_count[index] as f64 / n);
            out.push(self.quarter_count[index] as f64 / n);
            for layer in 0..layer_count {
                out.push(self.layer_winnings[index * layer_count + layer] / n);
            }
        }
        out
    }
}
