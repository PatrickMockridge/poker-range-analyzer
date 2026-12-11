//! Hold'em Monte Carlo equity, ported from `src/engine/equity.ts`.
//! The trial loop, RNG calls, and settlement order are identical to the
//! TypeScript engine, so identical configs produce identical sample streams.

use crate::cards::{combo_cards, CLASS_COUNT};
use crate::evaluator::evaluate7;
use crate::rng::Rng;
use crate::sampling::{sample_combo, ComboSampler, UsedCards};

pub const MAX_PLAYERS: usize = 10;

#[derive(Debug)]
pub struct EngineError {
    pub code: &'static str,
    pub message: String,
    pub player_index: Option<usize>,
}

impl EngineError {
    pub(crate) fn new(code: &'static str, message: impl Into<String>) -> Self {
        EngineError {
            code,
            message: message.into(),
            player_index: None,
        }
    }

    pub(crate) fn player(code: &'static str, message: impl Into<String>, index: usize) -> Self {
        EngineError {
            code,
            message: message.into(),
            player_index: Some(index),
        }
    }

    pub fn to_wire(&self) -> String {
        match self.player_index {
            Some(index) => format!("{}|{}|{}", self.code, self.message, index),
            None => format!("{}|{}", self.code, self.message),
        }
    }
}

struct PreparedPlayer {
    fixed: Option<(u8, u8)>,
    sampler: Option<ComboSampler>,
}

pub struct EquitySession {
    board: [u8; 5],
    board_len: usize,
    players: Vec<PreparedPlayer>,
    player_count: usize,
    rng: Rng,
    used: UsedCards,
    full_board: [u8; 5],
    holes: [u8; MAX_PLAYERS * 2],
    scores: [u32; MAX_PLAYERS],
    tied: [u8; MAX_PLAYERS],
    sum_share: [f64; MAX_PLAYERS],
    sum_share_sq: [f64; MAX_PLAYERS],
    win_count: [u32; MAX_PLAYERS],
    tie_count: [u32; MAX_PLAYERS],
    accepted: u32,
    failed: u32,
    target: u32,
    seed: u32,
}

impl EquitySession {
    pub fn new(
        weights: &[u8],
        fixed: &[i16],
        board: &[u8],
        trials: u32,
        seed: u32,
    ) -> Result<EquitySession, EngineError> {
        if fixed.len() % 2 != 0 {
            return Err(EngineError::new(
                "INVALID_FIXED_HAND",
                "Fixed hands need two distinct cards",
            ));
        }
        let player_count = fixed.len() / 2;
        if !(2..=MAX_PLAYERS).contains(&player_count) {
            return Err(EngineError::new(
                "INVALID_PLAYER_COUNT",
                "Exactly 2 to 10 players are supported",
            ));
        }
        if weights.len() != player_count * CLASS_COUNT {
            return Err(EngineError::new(
                "INVALID_RANGE_LENGTH",
                "Every range must contain 169 class weights",
            ));
        }
        if !matches!(board.len(), 0 | 3 | 4 | 5) {
            return Err(EngineError::new(
                "INVALID_BOARD",
                "The board must have 0, 3, 4, or 5 cards",
            ));
        }
        if 2 * player_count + board.len() > 52 {
            return Err(EngineError::new(
                "TOO_MANY_CARDS",
                "Not enough cards remain for these players",
            ));
        }

        let mut base_used = UsedCards::default();
        let mut seen = [false; 52];
        let mut board_cards = [0u8; 5];
        for (i, &card) in board.iter().enumerate() {
            if card > 51 {
                return Err(EngineError::new(
                    "INVALID_BOARD",
                    format!("Invalid board card: {}", card),
                ));
            }
            if seen[card as usize] {
                return Err(EngineError::new(
                    "DUPLICATE_CARD",
                    "The board has duplicate cards",
                ));
            }
            seen[card as usize] = true;
            base_used.add(card);
            board_cards[i] = card;
        }

        let mut players = Vec::with_capacity(player_count);
        for index in 0..player_count {
            let range = &weights[index * CLASS_COUNT..(index + 1) * CLASS_COUNT];
            for &weight in range {
                if weight > 100 {
                    return Err(EngineError::player(
                        "INVALID_WEIGHT",
                        "Range weights must be between 0 and 100",
                        index,
                    ));
                }
            }
            let a = fixed[index * 2];
            let b = fixed[index * 2 + 1];
            if a >= 0 || b >= 0 {
                if a < 0 || b < 0 || a > 51 || b > 51 {
                    return Err(EngineError::player(
                        "INVALID_FIXED_HAND",
                        "Fixed hands need two distinct cards",
                        index,
                    ));
                }
                let (a, b) = (a as u8, b as u8);
                if a == b {
                    return Err(EngineError::player(
                        "INVALID_FIXED_HAND",
                        "Fixed hands need two distinct cards",
                        index,
                    ));
                }
                if seen[a as usize] || seen[b as usize] {
                    return Err(EngineError::player(
                        "DUPLICATE_CARD",
                        "A fixed hand overlaps the board or another hand",
                        index,
                    ));
                }
                seen[a as usize] = true;
                seen[b as usize] = true;
                base_used.add(a);
                base_used.add(b);
                players.push(PreparedPlayer {
                    fixed: Some((a, b)),
                    sampler: None,
                });
            } else {
                let sampler = ComboSampler::from_range(range);
                if !sampler.allows_any(&base_used) {
                    return Err(EngineError::player(
                        "RANGE_FULLY_BLOCKED",
                        "This seat has no combos left after card removal",
                        index,
                    ));
                }
                players.push(PreparedPlayer {
                    fixed: None,
                    sampler: Some(sampler),
                });
            }
        }
        Ok(EquitySession {
            board: board_cards,
            board_len: board.len(),
            players,
            player_count,
            rng: Rng::new(seed),
            used: base_used,
            full_board: board_cards,
            holes: [0; MAX_PLAYERS * 2],
            scores: [0; MAX_PLAYERS],
            tied: [0; MAX_PLAYERS],
            sum_share: [0.0; MAX_PLAYERS],
            sum_share_sq: [0.0; MAX_PLAYERS],
            win_count: [0; MAX_PLAYERS],
            tie_count: [0; MAX_PLAYERS],
            accepted: 0,
            failed: 0,
            target: trials.max(1),
            seed,
        })
    }

    #[inline]
    pub fn target(&self) -> u32 {
        self.target
    }

    #[inline]
    pub fn accepted(&self) -> u32 {
        self.accepted
    }

    #[inline]
    pub fn failed(&self) -> u32 {
        self.failed
    }

    #[inline]
    pub fn seed(&self) -> u32 {
        self.seed
    }

    #[inline]
    pub fn done(&self) -> bool {
        self.accepted >= self.target
    }

    /// Run up to `max_attempts` trials (accepted or rejected).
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
                        "Too many rejected trials; the ranges overlap too heavily to be dealt",
                    ));
                }
            }
        }
        Ok(())
    }

    #[inline]
    fn run_trial(&mut self) -> bool {
        self.used.clear();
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
            let combo = sample_combo(&mut self.rng, sampler, &self.used);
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

        let mut best: i64 = -1;
        let mut tied_count = 0usize;
        for i in 0..self.player_count {
            let score = evaluate7(
                self.full_board[0],
                self.full_board[1],
                self.full_board[2],
                self.full_board[3],
                self.full_board[4],
                self.holes[i * 2],
                self.holes[i * 2 + 1],
            );
            self.scores[i] = score;
            if (score as i64) > best {
                best = score as i64;
                tied_count = 1;
                self.tied[0] = i as u8;
            } else if score as i64 == best {
                self.tied[tied_count] = i as u8;
                tied_count += 1;
            }
        }

        let share = 1.0 / tied_count as f64;
        for j in 0..tied_count {
            let i = self.tied[j] as usize;
            self.sum_share[i] += share;
            self.sum_share_sq[i] += share * share;
            if tied_count == 1 {
                self.win_count[i] += 1;
            } else {
                self.tie_count[i] += 1;
            }
        }
        true
    }

    /// Equity preview per player, for progress messages.
    pub fn snapshot(&self) -> Vec<f64> {
        let n = if self.accepted == 0 { 1.0 } else { self.accepted as f64 };
        (0..self.player_count)
            .map(|i| self.sum_share[i] / n)
            .collect()
    }

    /// [equity, win, tie, ci95] per player.
    pub fn finish(&self) -> Vec<f64> {
        let n = if self.accepted == 0 { 1.0 } else { self.accepted as f64 };
        let mut out = Vec::with_capacity(self.player_count * 4);
        for i in 0..self.player_count {
            let equity = self.sum_share[i] / n;
            let variance = (self.sum_share_sq[i] / n - equity * equity).max(0.0);
            let ci95 = if self.accepted > 0 {
                1.96 * (variance / n).sqrt()
            } else {
                0.0
            };
            out.push(equity);
            out.push(self.win_count[i] as f64 / n);
            out.push(self.tie_count[i] as f64 / n);
            out.push(ci95);
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn weights_for(class: usize) -> Vec<u8> {
        let mut range = vec![0u8; CLASS_COUNT];
        range[class] = 100;
        range
    }

    #[test]
    fn fixed_aces_beat_fixed_kings() {
        // AA vs KK, no board: aces are a clear favourite.
        let board: Vec<u8> = vec![];
        let mut weights = weights_for(12);
        weights.extend(weights_for(11));
        let fixed: Vec<i16> = vec![48, 49, 44, 45];
        let mut session = EquitySession::new(&weights, &fixed, &board, 2_000, 1).unwrap();
        while !session.done() {
            session.step(2_000).unwrap();
        }
        let result = session.finish();
        assert!(result[0] > 0.75 && result[0] < 0.9);
        assert!((result[0] + result[4] - 1.0).abs() < 1e-9);
    }

    #[test]
    fn duplicate_board_is_rejected() {
        let weights = [0u8; 169 * 2];
        let fixed: Vec<i16> = vec![-1, -1, -1, -1];
        let board = vec![0u8, 0u8, 1u8];
        let error = match EquitySession::new(&weights, &fixed, &board, 10, 1) {
            Ok(_) => panic!("expected a duplicate-board error"),
            Err(error) => error,
        };
        assert_eq!(error.code, "DUPLICATE_CARD");
    }
}
