//! Sampled outs-vs-field equities, ported from `analyzeOutsVsField`.
//! Hand labels and draw tags stay in TypeScript; this returns the numeric part.

use crate::equity::{EngineError, EquitySession};
use crate::cards::CLASS_COUNT;

pub struct OutsResult {
    pub baseline: f64,
    pub trials_per_candidate: f64,
    pub cards: Vec<u32>,
    pub equities: Vec<f64>,
}

fn equity_for(
    weights: &[u8],
    fixed: &[i16],
    board: &[u8],
    trials: u32,
    seed: u32,
) -> Result<f64, EngineError> {
    let mut session = EquitySession::new(weights, fixed, board, trials, seed)?;
    let mut guard = 0u32;
    while !session.done() && guard < 10_000 {
        session.step(100_000)?;
        guard += 1;
    }
    Ok(session.finish()[0])
}

pub fn run_outs(
    hero: (u8, u8),
    board: &[u8],
    villain_weights: &[u8],
    villain_fixed: &[i16],
    seed: u32,
    max_evaluations: f64,
) -> Result<OutsResult, EngineError> {
    let villain_count = villain_weights.len() / CLASS_COUNT;
    if villain_count == 0 || villain_fixed.len() != villain_count * 2 {
        return Err(EngineError::new(
            "INVALID_PLAYER_COUNT",
            "At least one villain is required",
        ));
    }
    let player_count = villain_count + 1;
    if player_count > 10 {
        return Err(EngineError::new(
            "INVALID_PLAYER_COUNT",
            "Exactly 2 to 10 players are supported",
        ));
    }

    let mut weights = vec![0u8; player_count * CLASS_COUNT];
    weights[CLASS_COUNT..].copy_from_slice(villain_weights);
    let mut fixed = vec![0i16; player_count * 2];
    fixed[0] = hero.0 as i16;
    fixed[1] = hero.1 as i16;
    fixed[2..].copy_from_slice(villain_fixed);

    let baseline = equity_for(&weights, &fixed, board, 400, seed)?;

    let mut known = [false; 52];
    known[hero.0 as usize] = true;
    known[hero.1 as usize] = true;
    for &card in board {
        known[card as usize] = true;
    }
    let candidates: Vec<u32> = (0..52u32)
        .filter(|&card| !known[card as usize])
        .collect();
    if board.len() >= 5 || candidates.is_empty() {
        return Ok(OutsResult {
            baseline,
            trials_per_candidate: 0.0,
            cards: Vec::new(),
            equities: Vec::new(),
        });
    }

    let max_evals = if max_evaluations.is_finite() && max_evaluations > 0.0 {
        max_evaluations
    } else {
        2_000_000.0
    };
    let raw = (max_evals / (candidates.len() * player_count) as f64).floor();
    let trials_per_candidate = raw.clamp(100.0, 800.0) as u32;

    let mut cards = Vec::with_capacity(candidates.len());
    let mut equities = Vec::with_capacity(candidates.len());
    for &card in &candidates {
        let mut adjusted = [0u8; 6];
        adjusted[..board.len()].copy_from_slice(board);
        adjusted[board.len()] = card as u8;
        let card_seed = seed ^ (card.wrapping_add(1).wrapping_mul(0x9e37_79b1));
        let equity = equity_for(
            &weights,
            &fixed,
            &adjusted[..=board.len()],
            trials_per_candidate,
            card_seed,
        )?;
        cards.push(card);
        equities.push(equity);
    }

    Ok(OutsResult {
        baseline,
        trials_per_candidate: trials_per_candidate as f64,
        cards,
        equities,
    })
}
