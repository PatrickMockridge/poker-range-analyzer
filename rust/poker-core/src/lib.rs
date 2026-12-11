//! WebAssembly entry points for the poker engine.
//!
//! The TypeScript implementation remains the oracle and fallback. Exported
//! functions here are intentionally thin: validation and result shaping that
//! need TypeScript types stay on the JS side, while evaluation/sampling hot
//! loops live in Rust.

mod cards;
mod draw_features;
mod draw_model;
mod draws;
mod equity;
mod evaluator;
mod ev;
mod features;
mod holdem_features;
mod omaha;
mod omaha_features;
mod outs;
mod pots;
mod rng;
mod sampling;
mod sidepot;
mod sparse;
mod variant_equity;
mod variant_ev;

use wasm_bindgen::prelude::*;

fn js_engine_error(error: equity::EngineError) -> JsValue {
    JsValue::from_str(&error.to_wire())
}

#[wasm_bindgen]
pub struct WasmEquitySession {
    inner: equity::EquitySession,
}

#[wasm_bindgen]
impl WasmEquitySession {
    #[wasm_bindgen(constructor)]
    pub fn new(
        weights: &[u8],
        fixed: &[i16],
        board: &[u8],
        trials: u32,
        seed: u32,
    ) -> Result<WasmEquitySession, JsValue> {
        Ok(WasmEquitySession {
            inner: equity::EquitySession::new(weights, fixed, board, trials, seed)
                .map_err(js_engine_error)?,
        })
    }

    pub fn step(&mut self, max_attempts: u32) -> Result<(), JsValue> {
        self.inner.step(max_attempts).map_err(js_engine_error)
    }

    pub fn done(&self) -> bool {
        self.inner.done()
    }

    pub fn accepted(&self) -> u32 {
        self.inner.accepted()
    }

    pub fn failed(&self) -> u32 {
        self.inner.failed()
    }

    pub fn target(&self) -> u32 {
        self.inner.target()
    }

    pub fn seed(&self) -> u32 {
        self.inner.seed()
    }

    pub fn snapshot(&self) -> Vec<f64> {
        self.inner.snapshot()
    }

    pub fn finish(&self) -> Vec<f64> {
        self.inner.finish()
    }
}

#[wasm_bindgen]
pub struct WasmSidePotSession {
    inner: sidepot::SidePotSession,
}

#[wasm_bindgen]
impl WasmSidePotSession {
    #[wasm_bindgen(constructor)]
    #[allow(clippy::too_many_arguments)]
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
    ) -> Result<WasmSidePotSession, JsValue> {
        Ok(WasmSidePotSession {
            inner: sidepot::SidePotSession::new(
                has_belief,
                beliefs,
                fixed,
                board,
                dead,
                layer_amounts,
                layer_offsets,
                layer_players,
                trials,
                seed,
            )
            .map_err(js_engine_error)?,
        })
    }

    pub fn step(&mut self, max_attempts: u32) -> Result<(), JsValue> {
        self.inner.step(max_attempts).map_err(js_engine_error)
    }

    pub fn done(&self) -> bool {
        self.inner.done()
    }
    pub fn accepted(&self) -> u32 {
        self.inner.accepted()
    }
    pub fn failed(&self) -> u32 {
        self.inner.failed()
    }
    pub fn target(&self) -> u32 {
        self.inner.target()
    }
    pub fn seed(&self) -> u32 {
        self.inner.seed()
    }
    pub fn total_pot(&self) -> f64 {
        self.inner.total_pot()
    }
    pub fn snapshot(&self) -> Vec<f64> {
        self.inner.snapshot()
    }
    pub fn finish(&self) -> Vec<f64> {
        self.inner.finish()
    }
}

#[wasm_bindgen]
pub struct WasmEvSession {
    inner: ev::EvSession,
}

#[wasm_bindgen]
impl WasmEvSession {
    #[wasm_bindgen(constructor)]
    #[allow(clippy::too_many_arguments)]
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
    ) -> Result<WasmEvSession, JsValue> {
        Ok(WasmEvSession {
            inner: ev::EvSession::new(
                hero_index,
                stack,
                total_committed,
                committed_street,
                all_in,
                folded,
                has_belief,
                beliefs,
                fixed,
                profile_index,
                profiles,
                board,
                dead,
                current_bet,
                layer_amounts,
                layer_offsets,
                layer_players,
                candidate_kind,
                candidate_amount,
                trials,
                seed,
            )
            .map_err(js_engine_error)?,
        })
    }

    pub fn step(&mut self, max_attempts: u32) -> Result<(), JsValue> {
        self.inner.step(max_attempts).map_err(js_engine_error)
    }
    pub fn done(&self) -> bool {
        self.inner.done()
    }
    pub fn accepted(&self) -> u32 {
        self.inner.accepted()
    }
    pub fn failed(&self) -> u32 {
        self.inner.failed()
    }
    pub fn target(&self) -> u32 {
        self.inner.target()
    }
    pub fn seed(&self) -> u32 {
        self.inner.seed()
    }
    pub fn total_pot(&self) -> f64 {
        self.inner.total_pot()
    }
    pub fn base_contributions_sum(&self) -> f64 {
        self.inner.base_contributions_sum()
    }
    pub fn candidate_call_amount(&self, index: u32) -> f64 {
        self.inner.candidate_call_amount(index as usize)
    }
    pub fn finish(&self) -> Vec<f64> {
        self.inner.finish()
    }
}

#[wasm_bindgen]
pub struct WasmVariantEquitySession {
    inner: variant_equity::VariantEquitySession,
}

#[wasm_bindgen]
impl WasmVariantEquitySession {
    #[wasm_bindgen(constructor)]
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        omaha: bool,
        hole_size: u32,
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
    ) -> Result<WasmVariantEquitySession, JsValue> {
        Ok(WasmVariantEquitySession {
            inner: variant_equity::VariantEquitySession::new(
                omaha,
                hole_size as usize,
                belief_offsets,
                combo_ids,
                weights,
                fixed,
                folded,
                has_belief,
                board,
                dead,
                layer_amounts,
                layer_offsets,
                layer_players,
                trials,
                seed,
            )
            .map_err(js_engine_error)?,
        })
    }

    pub fn step(&mut self, max_attempts: u32) -> Result<(), JsValue> {
        self.inner.step(max_attempts).map_err(js_engine_error)
    }
    pub fn done(&self) -> bool {
        self.inner.done()
    }
    pub fn accepted(&self) -> u32 {
        self.inner.accepted()
    }
    pub fn failed(&self) -> u32 {
        self.inner.failed()
    }
    pub fn target(&self) -> u32 {
        self.inner.target()
    }
    pub fn seed(&self) -> u32 {
        self.inner.seed()
    }
    pub fn total_pot(&self) -> f64 {
        self.inner.total_pot()
    }
    pub fn hi_lo(&self) -> bool {
        self.inner.hi_lo()
    }
    pub fn snapshot(&self) -> Vec<f64> {
        self.inner.snapshot()
    }
    pub fn finish(&self) -> Vec<f64> {
        self.inner.finish()
    }
}

#[wasm_bindgen]
pub struct WasmVariantEvSession {
    inner: variant_ev::VariantEvSession,
}

#[wasm_bindgen]
impl WasmVariantEvSession {
    #[wasm_bindgen(constructor)]
    #[allow(clippy::too_many_arguments)]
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
    ) -> Result<WasmVariantEvSession, JsValue> {
        Ok(WasmVariantEvSession {
            inner: variant_ev::VariantEvSession::new(
                omaha,
                hero_index,
                stack,
                total_committed,
                committed_street,
                all_in,
                folded,
                has_belief,
                belief_offsets,
                combo_ids,
                weights,
                fixed,
                profile_index,
                profiles,
                board,
                dead,
                current_bet,
                candidate_kind,
                candidate_amount,
                candidate_raise_to,
                trials,
                seed,
            )
            .map_err(js_engine_error)?,
        })
    }

    pub fn step(&mut self, max_attempts: u32) -> Result<(), JsValue> {
        self.inner.step(max_attempts).map_err(js_engine_error)
    }
    pub fn done(&self) -> bool {
        self.inner.done()
    }
    pub fn accepted(&self) -> u32 {
        self.inner.accepted()
    }
    pub fn failed(&self) -> u32 {
        self.inner.failed()
    }
    pub fn target(&self) -> u32 {
        self.inner.target()
    }
    pub fn seed(&self) -> u32 {
        self.inner.seed()
    }
    pub fn total_pot(&self) -> f64 {
        self.inner.total_pot()
    }
    pub fn hi_lo(&self) -> bool {
        self.inner.hi_lo()
    }
    pub fn hero_call(&self) -> f64 {
        self.inner.hero_call()
    }
    pub fn candidate_call_amount(&self, index: u32) -> f64 {
        self.inner.candidate_call_amount(index as usize)
    }
    pub fn finish(&self) -> Vec<f64> {
        self.inner.finish()
    }
}

/// Layout: [valid, category, percentile, bucket, drawFlags, overcards, score],
/// each of length 1326.
#[wasm_bindgen]
pub fn holdem_feature_packet(board: &[u8]) -> Vec<f64> {
    holdem_features::holdem_feature_packet(board)
}

/// Numeric part of outs-vs-field: [baseline, trialsPerCandidate, count,
/// (card, equity) * count]. Tags and labels are built in TypeScript.
#[wasm_bindgen]
pub fn run_outs(
    hero: &[u8],
    board: &[u8],
    villain_weights: &[u8],
    villain_fixed: &[i16],
    seed: u32,
    max_evaluations: f64,
) -> Result<Vec<f64>, JsValue> {
    if hero.len() != 2 {
        return Err(JsValue::from_str("INVALID_PLAYER_COUNT|Hero needs two cards"));
    }
    let result = outs::run_outs(
        (hero[0], hero[1]),
        board,
        villain_weights,
        villain_fixed,
        seed,
        max_evaluations,
    )
    .map_err(js_engine_error)?;
    let mut out = Vec::with_capacity(3 + result.cards.len() * 2);
    out.push(result.baseline);
    out.push(result.trials_per_candidate);
    out.push(result.cards.len() as f64);
    for (card, equity) in result.cards.iter().zip(result.equities.iter()) {
        out.push(*card as f64);
        out.push(*equity);
    }
    Ok(out)
}

#[wasm_bindgen]
pub fn combo_rank(cards: &[u8]) -> Result<u32, JsValue> {
    sparse::combo_rank(cards).ok_or_else(|| JsValue::from_str("Invalid combo"))
}

#[wasm_bindgen]
pub fn combo_unrank(id: u32, hole_size: u32) -> Result<Vec<u8>, JsValue> {
    let mut out = [0u8; 5];
    sparse::combo_unrank(id, hole_size as usize, &mut out)
        .ok_or_else(|| JsValue::from_str("Invalid combo id"))?;
    Ok(out[..hole_size as usize].to_vec())
}

#[wasm_bindgen]
pub fn evaluate5(a: u32, b: u32, c: u32, d: u32, e: u32) -> u32 {
    evaluator::evaluate5(a as u8, b as u8, c as u8, d as u8, e as u8)
}

#[wasm_bindgen]
pub fn evaluate6(a: u32, b: u32, c: u32, d: u32, e: u32, f: u32) -> u32 {
    evaluator::evaluate6(a as u8, b as u8, c as u8, d as u8, e as u8, f as u8)
}

#[wasm_bindgen]
pub fn evaluate7(a: u32, b: u32, c: u32, d: u32, e: u32, f: u32, g: u32) -> u32 {
    evaluator::evaluate7(a as u8, b as u8, c as u8, d as u8, e as u8, f as u8, g as u8)
}

#[wasm_bindgen]
pub fn evaluate_best(cards: &[u8]) -> u32 {
    evaluator::evaluate_best(cards)
}

#[wasm_bindgen]
pub fn evaluate_omaha_high(hole: &[u8], board: &[u8]) -> Result<u32, JsValue> {
    omaha::evaluate_omaha_high(hole, board)
        .ok_or_else(|| JsValue::from_str("Omaha high needs 4 hole cards and a 3-5 card board"))
}

#[wasm_bindgen]
pub fn evaluate_omaha_low(hole: &[u8], board: &[u8]) -> Result<u32, JsValue> {
    omaha::evaluate_omaha_low(hole, board)
        .ok_or_else(|| JsValue::from_str("Omaha low needs 4 hole cards and a 3-5 card board"))
}

#[wasm_bindgen]
pub fn low_none() -> u32 {
    omaha::LOW_NONE
}

/// Per combo: highScore, highCategory, highBucket, lowScore, lowBucket,
/// twoWay, highDrawQuality, lowDrawQuality, policyBucket.
#[wasm_bindgen]
pub fn omaha_feature_packet(combo_ids: &[u32], hole_size: u32, board: &[u8]) -> Vec<f64> {
    omaha_features::omaha_features(combo_ids, hole_size as usize, board)
}

/// Per combo: score, category, pairRank, tripsRank, maxSuit, flushDraw,
/// straightDraw, drawQuality, highCards, drawCountHint, bucket.
#[wasm_bindgen]
pub fn draw_feature_packet(combo_ids: &[u32], hole_size: u32) -> Vec<f64> {
    draw_features::draw_features(combo_ids, hole_size as usize)
}

/// [count, comboIds..., weights...] for the sampled post-draw belief.
#[wasm_bindgen]
pub fn build_post_draw(
    combo_ids: &[u32],
    weights: &[f32],
    draw_count: u32,
    dead_lo: u32,
    dead_hi: u32,
    samples: u32,
    seed: u32,
) -> Vec<f64> {
    let belief = draw_model::build_post_draw_belief(
        combo_ids,
        weights,
        draw_count,
        dead_lo,
        dead_hi,
        samples,
        seed,
    );
    let mut out = Vec::with_capacity(1 + belief.combo_ids.len() * 2);
    out.push(belief.combo_ids.len() as f64);
    for &id in &belief.combo_ids {
        out.push(id as f64);
    }
    for &weight in &belief.weights {
        out.push(weight as f64);
    }
    out
}

#[wasm_bindgen]
pub fn straight_high(mask: u32) -> u8 {
    evaluator::STRAIGHT_HIGH[(mask & 0x1fff) as usize]
}

/// First `count` values of the seeded stream, for oracle parity tests.
#[wasm_bindgen]
pub fn rng_values(seed: u32, count: u32) -> Vec<f64> {
    let mut rng = rng::Rng::new(seed);
    (0..count).map(|_| rng.next()).collect()
}

/// Next integers in [0, n), for oracle parity tests.
#[wasm_bindgen]
pub fn rng_ints(seed: u32, n: u32, count: u32) -> Vec<u32> {
    let mut rng = rng::Rng::new(seed);
    (0..count).map(|_| rng.next_int(n)).collect()
}

#[wasm_bindgen]
pub fn mix_seed(seed: u32) -> u32 {
    rng::mix_seed(seed)
}
