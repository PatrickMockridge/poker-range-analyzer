import { describe, expect, it } from 'vitest';
import { conditionHand } from '../engine/belief/conditioning';
import { conditionDrawHand } from '../engine/belief/conditioningDraw';
import { conditionVariantHand } from '../engine/belief/conditioningVariant';
import { DrawFeatureCache } from '../engine/belief/drawFeatures';
import { BoardFeatureCache } from '../engine/belief/features';
import { OmahaFeatureCache } from '../engine/belief/omahaFeatures';
import { replayHand } from '../engine/hand/replay';
import { compileScenario } from '../examples/scenario';
import { SCENARIOS_BY_ID } from '../examples';
import { derived, flopState } from '../test/fixtures/analyzer';
import { toHandState } from './analyzerReducer';
import {
  buildDecision,
  buildHoldemEquityConfig,
  buildHoldemEvConfig,
  buildVariantCandidates,
  buildVariantEquityConfig,
  buildVariantEvConfig,
  trialsForHoldemEquity,
  trialsForHoldemEv,
  trialsForVariantEquity,
  trialsForVariantEv,
} from './jobConfigs';

function scenario(id: string) {
  const state = compileScenario(SCENARIOS_BY_ID.get(id)!).state!;
  const hand = toHandState(state);
  const { replay, errors } = replayHand(hand);
  expect(errors).toEqual([]);
  return { state, hand, replay };
}

describe('shared job config builders', () => {
  it('keeps the precision trial counts stable', () => {
    expect(trialsForHoldemEquity('fast')).toBe(5000);
    expect(trialsForHoldemEquity('standard')).toBe(20_000);
    expect(trialsForHoldemEquity('precise')).toBe(100_000);
    expect(trialsForHoldemEv('standard', 4)).toBe(10_000);
    expect(trialsForHoldemEv('standard', 6)).toBe(6000);
    expect(trialsForVariantEquity('omaha-hilo', 'standard')).toBe(8000);
    expect(trialsForVariantEquity('five-card-draw', 'standard')).toBe(20_000);
    expect(trialsForVariantEv('omaha-hilo', 'standard')).toBe(4000);
    expect(trialsForVariantEv('five-card-draw', 'standard')).toBe(8000);
  });

  it("builds Hold'em equity and EV configs from posterior beliefs", () => {
    const { state, hand, replay } = scenario('holdem-river-second-pair');
    const conditioning = conditionHand({
      hand,
      replay,
      profiles: new Map(Object.entries(state.profiles)),
      featureCache: new BoardFeatureCache(),
      trust: state.trust,
    });
    const equity = buildHoldemEquityConfig(state, replay, conditioning, {
      trials: 500,
      seed: 7,
    });
    expect(equity.players).toHaveLength(2);
    expect(equity.board).toHaveLength(5);
    expect(equity.potLayers).toHaveLength(1);
    expect(equity.trials).toBe(500);
    expect(equity.seed).toBe(7);

    const { decision } = buildDecision(state, replay);
    expect(decision?.street).toBe('river');
    expect(decision?.heroId).toBe(0);
    const ev = buildHoldemEvConfig(state, replay, conditioning, decision!, {
      trials: 400,
      seed: 9,
    });
    expect(ev.heroId).toBe(0);
    expect(ev.candidates.map((candidate) => candidate.label)).toContain('Call 120');
    expect(ev.profiles).toHaveLength(6);
    expect(ev.trials).toBe(400);
  });

  it("builds Hold'em EV for the opponent when they are next to act", () => {
    const state = flopState();
    const { replay, conditioning } = derived(state);
    const { decision } = buildDecision(state, replay);
    expect(decision).toMatchObject({ heroId: 1, street: 'flop' });
    const ev = buildHoldemEvConfig(state, replay, conditioning, decision!, {
      trials: 100,
      seed: 23,
    });
    expect(ev.heroId).toBe(1);
    expect(ev.candidates.map((candidate) => candidate.label)).toContain('Check');
  });

  it('treats known folded fixed hands as dead cards in variant configs', () => {
    const omaha = scenario('omaha-quartering');
    const omahaConditioning = conditionVariantHand({
      hand: omaha.hand,
      replay: omaha.replay,
      profiles: new Map(Object.entries(omaha.state.profiles)),
      featureCache: new OmahaFeatureCache(),
      trust: omaha.state.trust,
    });
    const beliefs = omahaConditioning.seats.map((timeline) => timeline.current);
    const folded = omaha.state.seats[0]!.fixedHand!;
    omaha.replay.seats[0]!.folded = true;

    const equity = buildVariantEquityConfig(omaha.state, omaha.replay, beliefs, {
      trials: 100,
      seed: 17,
    });
    expect(equity.deadCards.slice().sort()).toEqual(folded.slice().sort());
    expect(equity.players.map((player) => player.id)).not.toContain(0);

    const ev = buildVariantEvConfig(
      omaha.state,
      omaha.replay,
      beliefs,
      1,
      [{ id: 'check', label: 'Check', kind: 'check', amount: 0 }],
      { trials: 100, seed: 19 },
    );
    expect(ev.deadCards.slice().sort()).toEqual(folded.slice().sort());
  });

  it('builds variant equity/EV configs and candidate sizes', () => {
    const omaha = scenario('omaha-quartering');
    const omahaConditioning = conditionVariantHand({
      hand: omaha.hand,
      replay: omaha.replay,
      profiles: new Map(Object.entries(omaha.state.profiles)),
      featureCache: new OmahaFeatureCache(),
      trust: omaha.state.trust,
    });
    const beliefs = omahaConditioning.seats.map((timeline) => timeline.current);
    const equity = buildVariantEquityConfig(omaha.state, omaha.replay, beliefs, {
      trials: 600,
      seed: 11,
    });
    expect(equity.variant).toBe('omaha-hilo');
    expect(equity.players).toHaveLength(3);
    expect(equity.potLayers).toHaveLength(1);
    expect(equity.board).toHaveLength(5);

    const draw = scenario('draw-pat-flush-value');
    const drawConditioning = conditionDrawHand({
      hand: draw.hand,
      replay: draw.replay,
      profiles: new Map(Object.entries(draw.state.profiles)),
      featureCache: new DrawFeatureCache(),
      trust: draw.state.trust,
      samplesPerDraw: 100,
    });
    const drawBeliefs = drawConditioning.seats.map((timeline) => timeline.current);
    const heroId = draw.replay.toAct!;
    const candidates = buildVariantCandidates(draw.state, draw.replay, heroId);
    expect(candidates.map((candidate) => candidate.kind)).toContain('bet');
    const ev = buildVariantEvConfig(draw.state, draw.replay, drawBeliefs, heroId, candidates, {
      trials: 300,
      seed: 13,
    });
    expect(ev.variant).toBe('five-card-draw');
    expect(ev.board).toEqual([]);
    expect(ev.candidates.length).toBeGreaterThan(0);
  });
});
