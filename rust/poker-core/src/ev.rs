//! Hold'em candidate EV with fold equity, ported from
//! `src/engine/ev/candidateEv.ts`. The Monte Carlo path samples once per trial
//! and evaluates every candidate against the same showdown.

use crate::cards::{combo_cards, COMBO_COUNT};
use crate::equity::{EngineError, MAX_PLAYERS};
use crate::evaluator::evaluate7;
use crate::features::{FeatureTable, BUCKET_AIR};
use crate::pots::{project_layers, share_of_layers, Layer};
use crate::rng::Rng;
use crate::sampling::{sample_belief_combo, BeliefSampler, UsedCards};

pub const KIND_FOLD: u8 = 0;
pub const KIND_CHECK: u8 = 1;
pub const KIND_CALL: u8 = 2;
pub const KIND_BET: u8 = 3;
pub const KIND_RAISE: u8 = 4;

const MAX_CANDIDATES: usize = 16;
const MAX_PROFILES: usize = 32;

struct Player {
    sampler: Option<BeliefSampler>,
    fixed: Option<(u8, u8)>,
    profile_index: usize,
    committed_street: f64,
    stack: f64,
    all_in: bool,
    folded: bool,
}

struct Projection {
    layers: Vec<Layer>,
    returns: [f64; MAX_PLAYERS],
    total_pot: f64,
}

struct Candidate {
    kind: u8,
    hero_added: f64,
    call_amount: Option<f64>,
    responders: Vec<usize>,
    forced: Vec<usize>,
    call_adds: [f64; MAX_PLAYERS],
    /// Indexed by responder bitmask; only populated for bet/raise (and call at 0).
    projections: Vec<Projection>,
    projection_stride: usize,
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
    all_fold_count: u64,
    fold_prob_sum: f64,
    called_payoff_sum: f64,
    called_count: u64,
    called_share_sum: f64,
}

pub struct EvSession {
    players: Vec<Player>,
    player_count: usize,
    hero_index: usize,
    live_indices: Vec<usize>,
    board: [u8; 5],
    board_len: usize,
    dead: Vec<u8>,
    base_contributions: [f64; MAX_PLAYERS],
    base_folded: [bool; MAX_PLAYERS],
    current_layers: Vec<Layer>,
    total_pot: f64,
    current_bet: f64,
    candidates: Vec<Candidate>,
    profiles: [[f64; 12]; MAX_PROFILES],
    profile_count: usize,
    feature_bucket: [u8; COMBO_COUNT],
    rng: Rng,
    used: UsedCards,
    full_board: [u8; 5],
    holes: [u8; MAX_PLAYERS * 2],
    sampled_combo: [i16; MAX_PLAYERS],
    scores: [u32; MAX_PLAYERS],
    stats: Vec<Stats>,
    accepted: u32,
    failed: u32,
    target: u32,
    seed: u32,
}

#[allow(clippy::too_many_arguments)]
impl EvSession {
    pub fn new(
        hero_index: u32,
        stack: &[f64],
        total_committed: &[f64],
        committed_street: &[f64],
        all_in: &[u8],
        folded: &[u8],
        has_belief: &[u8],
        beliefs: &[f32],
        fixed: &[i16],
        profile_index: &[u16],
        profiles: &[f64],
        board: &[u8],
        dead: &[u8],
        current_bet: f64,
        layer_amounts: &[f64],
        layer_offsets: &[u32],
        layer_players: &[u32],
        candidate_kind: &[u8],
        candidate_amount: &[f64],
        trials: u32,
        seed: u32,
    ) -> Result<EvSession, EngineError> {
        let player_count = folded.len();
        if !(2..=MAX_PLAYERS).contains(&player_count) {
            return Err(EngineError::new(
                "INVALID_PLAYER_COUNT",
                "Exactly 2 to 10 players are supported",
            ));
        }
        if stack.len() != player_count
            || total_committed.len() != player_count
            || committed_street.len() != player_count
            || all_in.len() != player_count
            || has_belief.len() != player_count
            || profile_index.len() != player_count
        {
            return Err(EngineError::new(
                "INVALID_PLAYER",
                "Player arrays must have the same length",
            ));
        }
        if fixed.len() != player_count * 2 || beliefs.len() != player_count * COMBO_COUNT {
            return Err(EngineError::new(
                "INVALID_BELIEF",
                "Beliefs must have 1326 combos per player",
            ));
        }
        if !matches!(board.len(), 0 | 3 | 4 | 5) {
            return Err(EngineError::new(
                "INVALID_BOARD",
                "Board must have 0, 3, 4, or 5 cards",
            ));
        }
        if profiles.len() % 12 != 0 || profiles.len() / 12 > MAX_PROFILES {
            return Err(EngineError::new("INVALID_PLAYER", "Invalid profile table"));
        }
        let hero = hero_index as usize;
        if hero >= player_count {
            return Err(EngineError::new("INVALID_PLAYER", "Hero is not in the player list"));
        }
        if folded[hero] != 0 {
            return Err(EngineError::new("INVALID_PLAYER", "Hero cannot be folded"));
        }

        let mut card_seen = [false; 52];
        let mut base_used = UsedCards::default();
        let mut board_cards = [0u8; 5];
        let mut add_card = |card: u8, used: &mut [bool; 52], base: &mut UsedCards| -> Result<(), EngineError> {
            if card > 51 {
                return Err(EngineError::new("INVALID_BOARD", "Invalid card"));
            }
            if used[card as usize] {
                return Err(EngineError::new("DUPLICATE_CARD", "Duplicate card"));
            }
            used[card as usize] = true;
            base.add(card);
            Ok(())
        };
        for (index, &card) in board.iter().enumerate() {
            add_card(card, &mut card_seen, &mut base_used)?;
            board_cards[index] = card;
        }
        for &card in dead {
            add_card(card, &mut card_seen, &mut base_used)?;
        }

        let mut players = Vec::with_capacity(player_count);
        let mut base_contributions = [0.0f64; MAX_PLAYERS];
        let mut base_folded = [false; MAX_PLAYERS];
        for index in 0..player_count {
            if !stack[index].is_finite()
                || !total_committed[index].is_finite()
                || !committed_street[index].is_finite()
                || stack[index] < 0.0
                || total_committed[index] < 0.0
                || committed_street[index] < 0.0
            {
                return Err(EngineError::player(
                    "INVALID_PLAYER",
                    "Invalid stack or contribution",
                    index,
                ));
            }
            base_contributions[index] = total_committed[index];
            base_folded[index] = folded[index] != 0;
            let is_folded = folded[index] != 0;
            let a = fixed[index * 2];
            let b = fixed[index * 2 + 1];
            let has_fixed = a >= 0 || b >= 0;
            if is_folded {
                players.push(Player {
                    sampler: None,
                    fixed: None,
                    profile_index: profile_index[index] as usize,
                    committed_street: committed_street[index],
                    stack: stack[index],
                    all_in: all_in[index] != 0,
                    folded: true,
                });
                continue;
            }
            let has = has_belief[index] != 0;
            if has == has_fixed {
                return Err(EngineError::player(
                    "INVALID_PLAYER",
                    "Each live player needs exactly one of belief or fixedHand",
                    index,
                ));
            }
            if has_fixed {
                if a < 0 || b < 0 || a > 51 || b > 51 || a == b {
                    return Err(EngineError::player(
                        "INVALID_PLAYER",
                        "Invalid fixed hand",
                        index,
                    ));
                }
                let (a, b) = (a as u8, b as u8);
                add_card(a, &mut card_seen, &mut base_used)?;
                add_card(b, &mut card_seen, &mut base_used)?;
                players.push(Player {
                    sampler: None,
                    fixed: Some((a, b)),
                    profile_index: profile_index[index] as usize,
                    committed_street: committed_street[index],
                    stack: stack[index],
                    all_in: all_in[index] != 0,
                    folded: false,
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
                    return Err(EngineError::player("INVALID_BELIEF", "Belief is empty", index));
                }
                players.push(Player {
                    sampler: Some(BeliefSampler::from_belief(slice)),
                    fixed: None,
                    profile_index: profile_index[index] as usize,
                    committed_street: committed_street[index],
                    stack: stack[index],
                    all_in: all_in[index] != 0,
                    folded: false,
                });
            }
        }
        for index in 0..player_count {
            if let Some(sampler) = &players[index].sampler {
                if !sampler.allows_any(&base_used) {
                    return Err(EngineError::player(
                        "NO_VALID_COMBOS",
                        "No valid combos remain for a player",
                        index,
                    ));
                }
            }
        }

        let live_indices: Vec<usize> = (0..player_count)
            .filter(|&index| !players[index].folded)
            .collect();
        let mut current_layers = Vec::with_capacity(layer_amounts.len());
        let mut total_pot = 0.0f64;
        for layer in 0..layer_amounts.len() {
            let amount = layer_amounts[layer];
            if !amount.is_finite() || amount <= 0.0 {
                return Err(EngineError::new(
                    "INVALID_LAYER",
                    "Pot layer amounts must be positive",
                ));
            }
            let start = layer_offsets.get(layer).copied().unwrap_or(0) as usize;
            let end = layer_offsets.get(layer + 1).copied().unwrap_or(0) as usize;
            if end <= start || end > layer_players.len() {
                return Err(EngineError::new(
                    "INVALID_LAYER",
                    "Each layer needs an eligible live player",
                ));
            }
            let mut eligible = Vec::with_capacity(end - start);
            for &index in &layer_players[start..end] {
                let index = index as usize;
                if index >= player_count {
                    return Err(EngineError::new(
                        "INVALID_LAYER",
                        "Unknown eligible player",
                    ));
                }
                if players[index].folded {
                    return Err(EngineError::new(
                        "INVALID_LAYER",
                        "Folded player cannot be eligible",
                    ));
                }
                if !eligible.contains(&index) {
                    eligible.push(index);
                }
            }
            current_layers.push(Layer { amount, eligible });
            total_pot += amount;
        }

        if candidate_kind.is_empty() || candidate_kind.len() != candidate_amount.len() {
            return Err(EngineError::new(
                "INVALID_CANDIDATE",
                "At least one candidate is required",
            ));
        }
        if candidate_kind.len() > MAX_CANDIDATES {
            return Err(EngineError::new("INVALID_CANDIDATE", "Too many candidates"));
        }

        let mut profile_table = [[0.0f64; 12]; MAX_PROFILES];
        let profile_count = profiles.len() / 12;
        for profile in 0..profile_count {
            for entry in 0..12 {
                profile_table[profile][entry] = profiles[profile * 12 + entry];
            }
        }
        for player in &players {
            if player.profile_index >= profile_count && profile_count > 0 {
                return Err(EngineError::new("INVALID_PLAYER", "Unknown profile index"));
            }
        }

        let hero_player = &players[hero];
        let mut candidates = Vec::with_capacity(candidate_kind.len());
        for index in 0..candidate_kind.len() {
            let kind = candidate_kind[index];
            let mut hero_added = 0.0f64;
            let mut call_amount: Option<f64> = None;
            let mut responders = Vec::new();
            let mut forced = Vec::new();
            let mut call_adds = [0.0f64; MAX_PLAYERS];
            if kind == KIND_CALL {
                let to_call = current_bet - hero_player.committed_street;
                if to_call <= 0.0 {
                    return Err(EngineError::new(
                        "INVALID_CANDIDATE",
                        "There is no bet to call",
                    ));
                }
                let add = to_call.min(hero_player.stack);
                if add <= 0.0 {
                    return Err(EngineError::new(
                        "INVALID_CANDIDATE",
                        "No chips remain to call",
                    ));
                }
                hero_added = add;
                call_amount = Some(add);
            } else if kind == KIND_BET || kind == KIND_RAISE {
                let raise_to = candidate_amount[index];
                if !raise_to.is_finite() || raise_to.fract() != 0.0 {
                    return Err(EngineError::new(
                        "INVALID_CANDIDATE",
                        "Bet/raise requires a whole-chip amount",
                    ));
                }
                if raise_to <= current_bet {
                    return Err(EngineError::new(
                        "INVALID_CANDIDATE",
                        "Raise-to must exceed the current bet",
                    ));
                }
                hero_added = raise_to - hero_player.committed_street;
                if hero_added <= 0.0 || hero_added > hero_player.stack {
                    return Err(EngineError::new(
                        "INVALID_CANDIDATE",
                        "Raise exceeds the hero stack",
                    ));
                }
                for opponent in 0..player_count {
                    if opponent == hero || players[opponent].folded {
                        continue;
                    }
                    let add = (raise_to - players[opponent].committed_street)
                        .clamp(0.0, players[opponent].stack);
                    call_adds[opponent] = add;
                    if players[opponent].all_in || players[opponent].stack <= 0.0 {
                        forced.push(opponent);
                    } else {
                        responders.push(opponent);
                    }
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
                    total_pot: projection.total_pot,
                });
            } else if kind == KIND_BET || kind == KIND_RAISE {
                for mask in 0..stride {
                    let mut additions: Vec<(usize, f64, bool)> = Vec::new();
                    additions.push((hero, hero_added, false));
                    for (r, &opponent) in responders.iter().enumerate() {
                        let calls = mask & (1usize << r) != 0;
                        additions.push((
                            opponent,
                            if calls { call_adds[opponent] } else { 0.0 },
                            !calls,
                        ));
                    }
                    for &opponent in &forced {
                        additions.push((opponent, call_adds[opponent], false));
                    }
                    let projection = project_layers(
                        &base_contributions[..player_count],
                        &base_folded[..player_count],
                        &additions,
                    );
                    projections.push(Projection {
                        layers: projection.layers,
                        returns: projection.returns,
                        total_pot: projection.total_pot,
                    });
                }
            }

            candidates.push(Candidate {
                kind,
                hero_added,
                call_amount,
                responders,
                forced,
                call_adds,
                projections,
                projection_stride: stride,
            });
        }

        let feature = FeatureTable::build(board);
        let mut sampled_combo = [-1i16; MAX_PLAYERS];
        let mut holes = [0u8; MAX_PLAYERS * 2];
        for index in 0..player_count {
            if let Some((a, b)) = players[index].fixed {
                holes[index * 2] = a;
                holes[index * 2 + 1] = b;
                // Dense combo index for fixed hands (COMBO_CARDS order is
                // lexicographic by card).
                sampled_combo[index] = dense_combo_index(a, b) as i16;
            }
        }

        let stats = vec![Stats::default(); candidates.len()];
        Ok(EvSession {
            players,
            player_count,
            hero_index: hero,
            live_indices,
            board: board_cards,
            board_len: board.len(),
            dead: dead.to_vec(),
            base_contributions,
            base_folded,
            current_layers,
            total_pot,
            current_bet,
            candidates,
            profiles: profile_table,
            profile_count,
            feature_bucket: feature.bucket,
            rng: Rng::new(seed),
            used: base_used,
            full_board: board_cards,
            holes,
            sampled_combo,
            scores: [0; MAX_PLAYERS],
            stats,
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
                        "Too many rejected trials; ranges overlap heavily",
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
        for player in &self.players {
            if let Some((a, b)) = player.fixed {
                self.used.add(a);
                self.used.add(b);
            }
        }

        for live in 0..self.live_indices.len() {
            let index = self.live_indices[live];
            if self.players[index].fixed.is_some() {
                continue;
            }
            let sampler = match self.players[index].sampler.as_ref() {
                Some(sampler) => sampler,
                None => return false,
            };
            let combo = sample_belief_combo(&mut self.rng, sampler, &self.used);
            if combo < 0 {
                return false;
            }
            let (a, b) = combo_cards(combo as usize);
            self.holes[index * 2] = a;
            self.holes[index * 2 + 1] = b;
            self.sampled_combo[index] = combo as i16;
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

        for live in 0..self.live_indices.len() {
            let index = self.live_indices[live];
            self.scores[index] = evaluate7(
                self.full_board[0],
                self.full_board[1],
                self.full_board[2],
                self.full_board[3],
                self.full_board[4],
                self.holes[index * 2],
                self.holes[index * 2 + 1],
            );
        }

        for candidate_index in 0..self.candidates.len() {
            let (kind, hero_added) = {
                let candidate = &self.candidates[candidate_index];
                (candidate.kind, candidate.hero_added)
            };
            let mut payoff = 0.0f64;
            let mut hero_share = 0.0f64;
            let mut final_pot = self.total_pot;
            let mut all_fold = false;
            let mut fold_probability = 0.0f64;
            let mut fold_sampled = false;

            if kind == KIND_FOLD {
                payoff = 0.0;
            } else if kind == KIND_CHECK {
                hero_share = share_of_layers(&self.current_layers, &self.scores, self.hero_index);
                payoff = hero_share;
            } else if kind == KIND_CALL {
                let candidate = &self.candidates[candidate_index];
                if let Some(projection) = candidate.projection(0) {
                    hero_share = share_of_layers(&projection.layers, &self.scores, self.hero_index);
                    final_pot = projection.total_pot;
                    payoff = hero_share + projection.returns[self.hero_index] - hero_added;
                    if final_pot > 0.0 {
                        self.stats[candidate_index].called_share_sum += hero_share / final_pot;
                    }
                }
            } else {
                let mut mask = 0usize;
                let mut fold_product = 1.0f64;
                {
                    let candidate = &self.candidates[candidate_index];
                    for (r, &responder) in candidate.responders.iter().enumerate() {
                        let combo = self.sampled_combo[responder];
                        let bucket = if combo >= 0 {
                            self.feature_bucket[combo as usize] as usize
                        } else {
                            BUCKET_AIR as usize
                        };
                        let profile = self.players[responder].profile_index;
                        let fold = self.profiles[profile][bucket * 3];
                        let call = self.profiles[profile][bucket * 3 + 1];
                        let total = fold + call;
                        let p_fold = if total > 0.0 { fold / total } else { 0.5 };
                        fold_product *= p_fold;
                        if self.rng.next() >= p_fold {
                            mask |= 1 << r;
                        }
                    }
                }
                let candidate = &self.candidates[candidate_index];
                all_fold = candidate.forced.is_empty() && mask == 0;
                fold_probability = if !candidate.forced.is_empty() {
                    0.0
                } else if candidate.responders.is_empty() {
                    1.0
                } else {
                    fold_product
                };
                fold_sampled = !all_fold;
                if let Some(projection) = candidate.projection(mask) {
                    hero_share = share_of_layers(&projection.layers, &self.scores, self.hero_index);
                    final_pot = projection.total_pot;
                    payoff = hero_share + projection.returns[self.hero_index] - hero_added;
                }
                self.stats[candidate_index].fold_prob_sum += fold_probability;
                if all_fold {
                    self.stats[candidate_index].all_fold_count += 1;
                } else {
                    self.stats[candidate_index].called_count += 1;
                    self.stats[candidate_index].called_payoff_sum += payoff;
                    if final_pot > 0.0 {
                        self.stats[candidate_index].called_share_sum += hero_share / final_pot;
                    }
                }
            }
            let _ = fold_sampled;

            let stats = &mut self.stats[candidate_index];
            stats.sum_payoff += payoff;
            stats.sum_payoff_sq += payoff * payoff;
        }
        true
    }

    /// Per candidate: ev, ci95, foldEquity, calledEv, callProbability,
    /// showdownShare (or -1).
    pub fn finish(&self) -> Vec<f64> {
        let n = if self.accepted == 0 { 1.0 } else { self.accepted as f64 };
        let mut out = Vec::with_capacity(self.candidates.len() * 6);
        for (index, candidate) in self.candidates.iter().enumerate() {
            let stats = &self.stats[index];
            let ev = stats.sum_payoff / n;
            let variance = (stats.sum_payoff_sq / n - ev * ev).max(0.0);
            let ci95 = if self.accepted > 0 {
                1.96 * (variance / n).sqrt()
            } else {
                0.0
            };
            let _ = candidate;
            let all_fold_probability = stats.all_fold_count as f64 / n;
            let fold_equity = stats.fold_prob_sum / n;
            let called_ev = if stats.called_count > 0 {
                stats.called_payoff_sum / stats.called_count as f64
            } else {
                0.0
            };
            let is_aggressive = candidate.kind == KIND_BET || candidate.kind == KIND_RAISE;
            let call_probability = if is_aggressive {
                1.0 - all_fold_probability
            } else {
                0.0
            };
            let showdown_share = if stats.called_count > 0 {
                stats.called_share_sum / stats.called_count as f64
            } else {
                -1.0
            };
            out.push(ev);
            out.push(ci95);
            out.push(fold_equity);
            out.push(called_ev);
            out.push(call_probability);
            out.push(showdown_share);
        }
        out
    }

    pub fn base_contributions_sum(&self) -> f64 {
        self.base_contributions[..self.player_count].iter().sum()
    }

    pub fn current_bet(&self) -> f64 {
        self.current_bet
    }

    pub fn hero_committed_street(&self) -> f64 {
        self.players[self.hero_index].committed_street
    }

    pub fn hero_stack(&self) -> f64 {
        self.players[self.hero_index].stack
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

    pub fn projection_stride(&self, index: usize) -> usize {
        self.candidates
            .get(index)
            .map(|candidate| candidate.projection_stride)
            .unwrap_or(0)
    }
}

fn dense_combo_index(a: u8, b: u8) -> usize {
    let lo = a.min(b) as usize;
    let hi = a.max(b) as usize;
    let mut index = 0usize;
    for x in 0..lo {
        index += 51 - x;
    }
    index + (hi - lo - 1)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn empty_ev_inputs() -> (Vec<f64>, Vec<f64>, Vec<f64>, Vec<u8>, Vec<u8>) {
        (
            vec![1000.0, 1000.0],
            vec![0.0, 0.0],
            vec![0.0, 0.0],
            vec![0, 0],
            vec![0, 0],
        )
    }

    #[test]
    fn dense_index_matches_tables() {
        assert_eq!(dense_combo_index(0, 1), 0);
        assert_eq!(dense_combo_index(50, 51), COMBO_COUNT - 1);
    }

    #[test]
    fn validates_hero() {
        let core = empty_ev_inputs();
        let error = match EvSession::new(
            3,
            &core.0,
            &core.1,
            &core.2,
            &core.3,
            &core.4,
            &[1, 1],
            &vec![1f32; COMBO_COUNT * 2],
            &[-1, -1, -1, -1],
            &[0, 0],
            &[0.3, 0.6, 0.1, 0.3, 0.6, 0.1, 0.3, 0.6, 0.1, 0.3, 0.6, 0.1],
            &[],
            &[],
            0.0,
            &[10.0],
            &[0, 1],
            &[0],
            &[KIND_CHECK as u8],
            &[0.0],
            10,
            1,
        ) {
            Ok(_) => panic!("expected an error"),
            Err(error) => error,
        };
        assert_eq!(error.code, "INVALID_PLAYER");
    }
}
