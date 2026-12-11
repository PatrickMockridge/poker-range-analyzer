//! Omaha Hi-Lo / 5-card draw candidate EV, ported from
//! `src/engine/ev/variantCandidateEv.ts`.

use crate::equity::{EngineError, MAX_PLAYERS};
use crate::evaluator::{category_of, evaluate5, PAIR, TWO_PAIR};
use crate::omaha::{evaluate_omaha_high, evaluate_omaha_low, LOW_NONE};
use crate::pots::{project_layers, Layer};
use crate::rng::Rng;
use crate::sampling::UsedCards;
use crate::sparse::{combo_unrank, SparseSampler};

const MAX_LAYERS: usize = 32;
const MAX_CANDIDATES: usize = 16;

pub const KIND_FOLD: u8 = 0;
pub const KIND_CHECK: u8 = 1;
pub const KIND_CALL: u8 = 2;
pub const KIND_BET: u8 = 3;
pub const KIND_RAISE: u8 = 4;

const BUCKET_VALUE: u8 = 0;
const BUCKET_MEDIUM: u8 = 1;
const BUCKET_AIR: u8 = 3;

struct Player {
    sampler: Option<SparseSampler>,
    fixed: Option<[u8; 5]>,
    fixed_len: usize,
    profile_index: usize,
    committed_street: f64,
    stack: f64,
    all_in: bool,
    folded: bool,
}

struct Projection {
    layers: Vec<Layer>,
    returns: [f64; MAX_PLAYERS],
}

struct Candidate {
    kind: u8,
    hero_added: f64,
    call_amount: Option<f64>,
    responders: Vec<usize>,
    call_adds: [f64; MAX_PLAYERS],
    projections: Vec<Projection>,
}

impl Candidate {
    fn projection(&self, mask: usize) -> Option<&Projection> {
        match self.kind {
            KIND_CALL => self.projections.first(),
            KIND_BET | KIND_RAISE => self.projections.get(mask),
            _ => None,
        }
    }
}

#[derive(Default, Clone, Copy)]
struct Stats {
    sum_payoff: f64,
    sum_payoff_sq: f64,
    sum_high: f64,
    sum_low: f64,
    fold_count: u64,
    call_count: u64,
    sum_fold_payoff: f64,
    sum_called_payoff: f64,
}

pub struct VariantEvSession {
    omaha: bool,
    hole_size: usize,
    hero_index: usize,
    players: Vec<Player>,
    player_count: usize,
    live: Vec<usize>,
    board: [u8; 5],
    board_len: usize,
    dead: Vec<u8>,
    base_contributions: [f64; MAX_PLAYERS],
    base_folded: [bool; MAX_PLAYERS],
    current_layers: Vec<Layer>,
    total_pot: f64,
    hero_call: f64,
    current_bet: f64,
    candidates: Vec<Candidate>,
    profiles: [[f64; 12]; 32],
    profile_count: usize,
    rng: Rng,
    used: UsedCards,
    full_board: [u8; 5],
    holes: [u8; MAX_PLAYERS * 5],
    high_scores: [u32; MAX_PLAYERS],
    low_scores: [u32; MAX_PLAYERS],
    stats: Vec<Stats>,
    accepted: u32,
    failed: u32,
    target: u32,
    seed: u32,
    hi_lo: bool,
}

#[allow(clippy::too_many_arguments)]
impl VariantEvSession {
    pub fn new(
        omaha: bool,
        hero_index: u32,
        stack: &[f64],
        total_committed: &[f64],
        committed_street: &[f64],
        all_in: &[u8],
        folded: &[u8],
        has_belief: &[u8],
        belief_offsets: &[u32],
        combo_ids: &[u32],
        weights: &[f32],
        fixed: &[i8],
        profile_index: &[u16],
        profiles: &[f64],
        board: &[u8],
        dead: &[u8],
        current_bet: f64,
        candidate_kind: &[u8],
        candidate_amount: &[f64],
        candidate_raise_to: &[f64],
        trials: u32,
        seed: u32,
    ) -> Result<VariantEvSession, EngineError> {
        let hole_size = if omaha { 4 } else { 5 };
        let player_count = folded.len();
        if !(2..=MAX_PLAYERS).contains(&player_count) {
            return Err(EngineError::new(
                "INVALID_PLAYERS",
                "Exactly 2 to 10 players are supported",
            ));
        }
        if stack.len() != player_count
            || total_committed.len() != player_count
            || committed_street.len() != player_count
            || all_in.len() != player_count
            || has_belief.len() != player_count
            || profile_index.len() != player_count
            || fixed.len() != player_count * hole_size
            || belief_offsets.len() != player_count + 1
        {
            return Err(EngineError::new(
                "INVALID_PLAYERS",
                "Player arrays must have the same length",
            ));
        }
        if omaha {
            if !matches!(board.len(), 0 | 3 | 4 | 5) {
                return Err(EngineError::new(
                    "INVALID_BOARD",
                    "Omaha board must have 0, 3, 4, or 5 cards",
                ));
            }
        } else if !board.is_empty() {
            return Err(EngineError::new(
                "INVALID_BOARD",
                "5-card draw has no community board",
            ));
        }
        if trials == 0 {
            return Err(EngineError::new("INVALID_PLAYERS", "Trials must be positive"));
        }
        if !current_bet.is_finite() || current_bet < 0.0 || current_bet.fract() != 0.0 {
            return Err(EngineError::new(
                "INVALID_PLAYERS",
                "Current bet must be a non-negative integer",
            ));
        }
        if profiles.len() % 12 != 0 || profiles.len() / 12 > 32 {
            return Err(EngineError::new("INVALID_PLAYERS", "Invalid profile table"));
        }

        let mut card_seen = [false; 52];
        let mut base_used = UsedCards::default();
        let mut board_cards = [0u8; 5];
        for (index, &card) in board.iter().enumerate() {
            if card > 51 {
                return Err(EngineError::new(
                    "INVALID_BELIEF",
                    "Invalid card in the board",
                ));
            }
            if card_seen[card as usize] {
                return Err(EngineError::new(
                    "INVALID_BELIEF",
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
                    "INVALID_BELIEF",
                    "Invalid card in the dead cards",
                ));
            }
            if card_seen[card as usize] {
                return Err(EngineError::new(
                    "INVALID_BELIEF",
                    "Duplicate card in the dead cards",
                ));
            }
            card_seen[card as usize] = true;
            base_used.add(card);
        }

        let mut players: Vec<Player> = Vec::with_capacity(player_count);
        let mut live = Vec::new();
        let mut base_contributions = [0.0f64; MAX_PLAYERS];
        let mut base_folded = [false; MAX_PLAYERS];
        for index in 0..player_count {
            if !stack[index].is_finite()
                || stack[index] < 0.0
                || stack[index].fract() != 0.0
                || !total_committed[index].is_finite()
                || total_committed[index] < 0.0
                || total_committed[index].fract() != 0.0
                || !committed_street[index].is_finite()
                || committed_street[index] < 0.0
            {
                return Err(EngineError::new(
                    "INVALID_PLAYERS",
                    "Invalid stack or contribution",
                ));
            }
            base_contributions[index] = total_committed[index];
            base_folded[index] = folded[index] != 0;
            let is_folded = folded[index] != 0;
            let has_fixed = fixed[index * hole_size] >= 0;
            let has = has_belief[index] != 0;
            if is_folded {
                players.push(Player {
                    sampler: None,
                    fixed: None,
                    fixed_len: 0,
                    profile_index: profile_index[index] as usize,
                    committed_street: committed_street[index],
                    stack: stack[index],
                    all_in: all_in[index] != 0,
                    folded: true,
                });
                continue;
            }
            live.push(index);
            if has == has_fixed {
                return Err(EngineError::new(
                    "INVALID_BELIEF",
                    "Each live player needs exactly one of a belief or a fixed hand",
                ));
            }
            if has_fixed {
                let mut cards = [0u8; 5];
                for slot in 0..hole_size {
                    let card = fixed[index * hole_size + slot];
                    if card < 0 || card > 51 {
                        return Err(EngineError::new(
                            "INVALID_BELIEF",
                            "Fixed hand is invalid",
                        ));
                    }
                    let card = card as u8;
                    if card_seen[card as usize] {
                        return Err(EngineError::new(
                            "INVALID_BELIEF",
                            "Duplicate card in a fixed hand",
                        ));
                    }
                    card_seen[card as usize] = true;
                    base_used.add(card);
                    cards[slot] = card;
                }
                players.push(Player {
                    sampler: None,
                    fixed: Some(cards),
                    fixed_len: hole_size,
                    profile_index: profile_index[index] as usize,
                    committed_street: committed_street[index],
                    stack: stack[index],
                    all_in: all_in[index] != 0,
                    folded: false,
                });
            } else {
                let start = belief_offsets[index] as usize;
                let end = belief_offsets[index + 1] as usize;
                if end < start || end > combo_ids.len() || end > weights.len() {
                    return Err(EngineError::new("INVALID_BELIEF", "Belief offsets are invalid"));
                }
                let ids = &combo_ids[start..end];
                let ws = &weights[start..end];
                for &weight in ws {
                    if weight < 0.0 || !weight.is_finite() {
                        return Err(EngineError::new(
                            "INVALID_BELIEF",
                            "Belief weights must be finite and non-negative",
                        ));
                    }
                }
                players.push(Player {
                    sampler: Some(SparseSampler::from_belief(hole_size, ids, ws)),
                    fixed: None,
                    fixed_len: 0,
                    profile_index: profile_index[index] as usize,
                    committed_street: committed_street[index],
                    stack: stack[index],
                    all_in: all_in[index] != 0,
                    folded: false,
                });
            }
        }
        let hero = hero_index as usize;
        if hero >= player_count || players[hero].folded {
            return Err(EngineError::new("INVALID_PLAYERS", "Hero cannot be folded"));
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

        let mut profile_table = [[0.0f64; 12]; 32];
        let profile_count = profiles.len() / 12;
        for profile in 0..profile_count {
            for entry in 0..12 {
                profile_table[profile][entry] = profiles[profile * 12 + entry];
            }
        }

        let built = crate::pots::build_pot_layers(
            &base_contributions[..player_count],
            &base_folded[..player_count],
        );
        let total_pot: f64 = base_contributions[..player_count].iter().sum();
        if total_pot <= 0.0 {
            return Err(EngineError::new("INVALID_LAYER", "The pot must be positive"));
        }
        let hero_call =
            (current_bet - committed_street[hero]).clamp(0.0, stack[hero]);

        if candidate_kind.is_empty()
            || candidate_kind.len() != candidate_amount.len()
            || candidate_kind.len() != candidate_raise_to.len()
        {
            return Err(EngineError::new(
                "INVALID_CANDIDATE",
                "At least one candidate is required",
            ));
        }
        if candidate_kind.len() > MAX_CANDIDATES {
            return Err(EngineError::new("INVALID_CANDIDATE", "Too many candidates"));
        }

        let mut candidates = Vec::with_capacity(candidate_kind.len());
        for index in 0..candidate_kind.len() {
            let kind = candidate_kind[index];
            let amount = candidate_amount[index];
            let raise_to = candidate_raise_to[index];
            let mut hero_added = 0.0f64;
            let mut call_amount: Option<f64> = None;
            let mut responders = Vec::new();
            let mut call_adds = [0.0f64; MAX_PLAYERS];
            if kind == KIND_CALL {
                hero_added = amount;
                call_amount = Some(amount);
            } else if kind == KIND_BET || kind == KIND_RAISE {
                hero_added = if kind == KIND_RAISE {
                    (raise_to - players[hero].committed_street).max(0.0)
                } else {
                    amount
                };
                let target = if kind == KIND_RAISE { raise_to } else { amount };
                for &other in &live {
                    if other == hero {
                        continue;
                    }
                    let player = &players[other];
                    if player.folded || player.all_in || player.stack <= 0.0 {
                        continue;
                    }
                    responders.push(other);
                    call_adds[other] = (target - player.committed_street).clamp(0.0, player.stack);
                }
            }

            let stride = if responders.is_empty() {
                1
            } else {
                1usize << responders.len()
            };
            let mut projections = Vec::new();
            if kind == KIND_CALL {
                let projection = project_layers(
                    &base_contributions[..player_count],
                    &base_folded[..player_count],
                    &[(hero, hero_added, false)],
                );
                projections.push(Projection {
                    layers: projection.layers,
                    returns: projection.returns,
                });
            } else if kind == KIND_BET || kind == KIND_RAISE {
                for mask in 0..stride {
                    let mut additions = [(0usize, 0.0f64, false); 12];
                    additions[0] = (hero, hero_added, false);
                    let mut count = 1usize;
                    for (r, &other) in responders.iter().enumerate() {
                        let folds = mask & (1usize << r) == 0;
                        additions[count] = (
                            other,
                            if folds { 0.0 } else { call_adds[other] },
                            folds,
                        );
                        count += 1;
                    }
                    let projection = project_layers(
                        &base_contributions[..player_count],
                        &base_folded[..player_count],
                        &additions[..count],
                    );
                    projections.push(Projection {
                        layers: projection.layers,
                        returns: projection.returns,
                    });
                }
            }

            candidates.push(Candidate {
                kind,
                hero_added,
                call_amount,
                responders,
                call_adds,
                projections,
            });
        }

        let stats = vec![Stats::default(); candidates.len()];
        Ok(VariantEvSession {
            omaha,
            hole_size,
            hero_index: hero,
            players,
            player_count,
            live,
            board: board_cards,
            board_len: board.len(),
            dead: dead.to_vec(),
            base_contributions,
            base_folded,
            current_layers: built.layers,
            total_pot,
            hero_call,
            current_bet,
            candidates,
            profiles: profile_table,
            profile_count,
            rng: Rng::new(seed),
            used: base_used,
            full_board: board_cards,
            holes: [0; MAX_PLAYERS * 5],
            high_scores: [0; MAX_PLAYERS],
            low_scores: [0; MAX_PLAYERS],
            stats,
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

        for candidate_index in 0..self.candidates.len() {
            let (payoff, high, low, all_fold) = self.evaluate_candidate(candidate_index);
            let stats = &mut self.stats[candidate_index];
            stats.sum_payoff += payoff;
            stats.sum_payoff_sq += payoff * payoff;
            stats.sum_high += high;
            stats.sum_low += low;
            if all_fold {
                stats.fold_count += 1;
                stats.sum_fold_payoff += payoff;
            } else {
                stats.call_count += 1;
                stats.sum_called_payoff += payoff;
            }
        }
        true
    }

    fn evaluate_candidate(&mut self, candidate_index: usize) -> (f64, f64, f64, bool) {
        let kind = self.candidates[candidate_index].kind;
        let hero = self.hero_index;
        if kind == KIND_FOLD {
            return (0.0, 0.0, 0.0, false);
        }
        if kind == KIND_CHECK {
            let share = self.hero_layer_share(&self.current_layers);
            return (share.0, share.1, share.2, false);
        }

        let hero_added = self.candidates[candidate_index].hero_added;
        if kind == KIND_CALL {
            if let Some(projection) = self.candidates[candidate_index].projection(0) {
                let share = self.hero_layer_share(&projection.layers);
                let returns = projection.returns[hero];
                return (share.0 + returns - hero_added, share.1, share.2, false);
            }
            return (0.0, 0.0, 0.0, false);
        }

        let responder_count = self.candidates[candidate_index].responders.len();
        let mut all_fold = responder_count > 0;
        let mut mask = 0usize;
        for r in 0..responder_count {
            let responder = self.candidates[candidate_index].responders[r];
            let bucket = self.response_bucket(responder);
            let profile = self.players[responder].profile_index;
            let fold = self.profiles[profile][bucket as usize * 3];
            let call = self.profiles[profile][bucket as usize * 3 + 1];
            let total = fold + call;
            let p_fold = if total > 0.0 {
                (fold / total).clamp(0.0, 1.0)
            } else {
                0.5
            };
            if self.rng.next() < p_fold {
                // folded; leave bit unset
            } else {
                all_fold = false;
                mask |= 1 << r;
            }
        }
        let (share, returns) = {
            let candidate = &self.candidates[candidate_index];
            match candidate.projection(mask) {
                Some(projection) => (self.hero_layer_share(&projection.layers), projection.returns[hero]),
                None => ((0.0, 0.0, 0.0), 0.0),
            }
        };
        (share.0 + returns - hero_added, share.1, share.2, all_fold)
    }

    fn response_bucket(&self, index: usize) -> u8 {
        let high = self.high_scores[index];
        let category = category_of(high);
        if category >= TWO_PAIR {
            return BUCKET_VALUE;
        }
        if self.omaha {
            if self.low_scores[index] > LOW_NONE {
                return BUCKET_MEDIUM;
            }
            if category == PAIR {
                return BUCKET_MEDIUM;
            }
            BUCKET_AIR
        } else if category == PAIR {
            BUCKET_MEDIUM
        } else {
            BUCKET_AIR
        }
    }

    fn hero_layer_share(&self, layers: &[Layer]) -> (f64, f64, f64) {
        let mut total = 0.0f64;
        let mut high = 0.0f64;
        let mut low = 0.0f64;
        let mut high_winners = [0u8; MAX_PLAYERS];
        let mut low_winners = [0u8; MAX_PLAYERS];
        for layer in layers {
            let mut high_best = 0u32;
            let mut high_count = 0usize;
            for &index in &layer.eligible {
                let score = self.high_scores[index];
                if score > high_best {
                    high_best = score;
                    high_count = 1;
                    high_winners[0] = index as u8;
                } else if score == high_best && score > 0 {
                    high_winners[high_count] = index as u8;
                    high_count += 1;
                }
            }
            if high_count == 0 {
                continue;
            }
            let mut low_best = LOW_NONE;
            let mut low_count = 0usize;
            if self.hi_lo {
                for &index in &layer.eligible {
                    let score = self.low_scores[index];
                    if score > low_best {
                        low_best = score;
                        low_count = 1;
                        low_winners[0] = index as u8;
                    } else if score == low_best && score > LOW_NONE {
                        low_winners[low_count] = index as u8;
                        low_count += 1;
                    }
                }
            }
            let hero = self.hero_index as u8;
            if low_count == 0 {
                if high_winners[..high_count].contains(&hero) {
                    let share = layer.amount / high_count as f64;
                    high += share;
                    total += share;
                }
            } else {
                if high_winners[..high_count].contains(&hero) {
                    let share = layer.amount / 2.0 / high_count as f64;
                    high += share;
                    total += share;
                }
                if low_winners[..low_count].contains(&hero) {
                    let share = layer.amount / 2.0 / low_count as f64;
                    low += share;
                    total += share;
                }
            }
        }
        (total, high, low)
    }

    /// Per candidate: ev, ci95, foldEquity, foldEv, calledEv, callProbability,
    /// requiredEquityOrNeg1, heroHighShare, heroLowShare.
    pub fn finish(&self) -> Vec<f64> {
        let n = if self.accepted == 0 { 1.0 } else { self.accepted as f64 };
        let mut out = Vec::with_capacity(self.candidates.len() * 9);
        for (index, candidate) in self.candidates.iter().enumerate() {
            let stats = &self.stats[index];
            let ev = stats.sum_payoff / n;
            let variance = (stats.sum_payoff_sq / n - ev * ev).max(0.0);
            let ci95 = 1.96 * (variance / n).sqrt();
            let folds = stats.fold_count as f64;
            let calls = stats.call_count as f64;
            let fold_equity = folds / n;
            let fold_ev = if folds > 0.0 {
                stats.sum_fold_payoff / folds
            } else {
                0.0
            };
            let called_ev = if calls > 0.0 {
                stats.sum_called_payoff / calls
            } else {
                0.0
            };
            let required_equity = if candidate.kind == KIND_CALL && self.hero_call > 0.0 {
                self.hero_call / (self.total_pot + self.hero_call)
            } else {
                -1.0
            };
            out.push(ev);
            out.push(ci95);
            out.push(fold_equity);
            out.push(fold_ev);
            out.push(called_ev);
            out.push(calls / n);
            out.push(required_equity);
            out.push(stats.sum_high / n);
            out.push(stats.sum_low / n);
        }
        out
    }

    pub fn candidate_call_amount(&self, index: usize) -> f64 {
        self.candidates
            .get(index)
            .and_then(|candidate| candidate.call_amount)
            .unwrap_or(-1.0)
    }

    pub fn profile_count(&self) -> usize {
        self.profile_count
    }

    pub fn hero_call(&self) -> f64 {
        self.hero_call
    }

    pub fn current_bet(&self) -> f64 {
        self.current_bet
    }
}
