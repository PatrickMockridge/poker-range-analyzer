import { describe, expect, it } from 'vitest';
import { replayHand } from '../engine/hand/replay';
import { analyzerReducer, createInitialAnalyzerState, toHandState } from '../state/analyzerReducer';
import { isDrillScenario, SCENARIOS, SCENARIOS_BY_ID } from './index';
import {
  compileScenario,
  exampleHref,
  parseExampleId,
  parsePresentationOverrides,
} from './scenario';
import type { ScenarioDefinition } from './types';

describe('book scenarios', () => {
  it('has unique ids and compiles every scenario without errors or warnings', () => {
    expect(SCENARIOS).toHaveLength(20);
    expect(SCENARIOS.filter((scenario) => !isDrillScenario(scenario.id))).toHaveLength(8);
    expect(SCENARIOS.filter((scenario) => isDrillScenario(scenario.id))).toHaveLength(12);
    expect(SCENARIOS_BY_ID.size).toBe(SCENARIOS.length);
    for (const scenario of SCENARIOS) {
      const result = compileScenario(scenario);
      expect(result.errors, scenario.id).toEqual([]);
      expect(result.warnings, scenario.id).toEqual([]);
      expect(result.state, scenario.id).not.toBeNull();
    }
  });

  it('replays every scenario without validation errors', () => {
    for (const scenario of SCENARIOS) {
      const result = compileScenario(scenario);
      expect(result.state, scenario.id).not.toBeNull();
      const { errors } = replayHand(toHandState(result.state!));
      expect(errors, scenario.id).toEqual([]);
    }
  });

  it('assigns deterministic sequential action ids and focus', () => {
    for (const scenario of SCENARIOS) {
      const state = compileScenario(scenario).state!;
      expect(state.actions.map((action) => action.id)).toEqual(
        state.actions.map((_, index) => index + 1),
      );
      expect(state.nextActionId).toBe(state.actions.length + 1);
      expect(state.loadedExample).toBeNull();
      expect(state.scenarioNonce).toBe(0);
    }
  });

  it('loads each variant with the expected seat and hole-card counts', () => {
    const byId = (id: string) => compileScenario(SCENARIOS_BY_ID.get(id)!).state!;
    expect(byId('holdem-aa-vs-kk').variant).toBe('holdem');
    expect(byId('holdem-aa-vs-kk').seats[0].fixedHand).toEqual([12 * 4 + 3, 12 * 4 + 1]);
    expect(byId('omaha-quartering').variant).toBe('omaha-hilo');
    expect(byId('omaha-quartering').seats.every((seat) => seat.fixedHand?.length === 4)).toBe(true);
    expect(byId('draw-missed-flush-bluff').variant).toBe('five-card-draw');
    expect(
      byId('draw-missed-flush-bluff').seats.every((seat) => seat.fixedHand?.length === 5),
    ).toBe(true);
  });

  it('loads a compiled scenario through the reducer and bumps the nonce', () => {
    const compiled = compileScenario(SCENARIOS_BY_ID.get('holdem-aa-vs-kk')!).state!;
    const next = analyzerReducer(createInitialAnalyzerState(), {
      type: 'LOAD_SCENARIO',
      scenarioId: 'holdem-aa-vs-kk',
      state: compiled,
    });
    expect(next.loadedExample).toBe('holdem-aa-vs-kk');
    expect(next.scenarioNonce).toBe(1);
    expect(next.actions).toEqual(compiled.actions);
    expect(next.ui.tab).toBe('equity');
  });

  it('parses example ids and presentation overrides', () => {
    expect(parseExampleId('?example=holdem-aa-vs-kk')).toBe('holdem-aa-vs-kk');
    expect(parseExampleId('?foo=1')).toBeNull();
    expect(parseExampleId('?example=%20')).toBeNull();
    expect(parsePresentationOverrides('?tab=ev&setup=1')).toEqual({
      tab: 'ev',
      setupOpen: true,
    });
    expect(parsePresentationOverrides('?tab=nope&setup=false')).toEqual({ setupOpen: false });
    expect(exampleHref('omaha-quartering')).toBe('?example=omaha-quartering');
  });

  it('supports display-only revealed cards without pinning the belief engine', () => {
    const base = SCENARIOS_BY_ID.get('holdem-aa-vs-kk')!;
    const revealed: ScenarioDefinition = {
      ...base,
      seats: [
        base.seats[0],
        {
          ...base.seats[1],
          holeCards: undefined,
          revealedHoleCards: 'Ks Kd',
        },
      ],
    };
    const result = compileScenario(revealed);
    expect(result.errors).toEqual([]);
    expect(result.state).not.toBeNull();
    if (!result.state) return;
    expect(result.state.seats[1].fixedHand).toBeNull();
    expect(result.state.seats[1].revealedHand).not.toBeNull();
    expect(toHandState(result.state).seats[1].fixedHand).toBeUndefined();

    const duplicate = compileScenario({
      ...base,
      seats: [
        base.seats[0],
        { ...base.seats[1], holeCards: undefined, revealedHoleCards: 'As Kd' },
      ],
    });
    expect(duplicate.errors.join(' ')).toMatch(/Duplicate card As/);

    const both = compileScenario({
      ...base,
      seats: [base.seats[0], { ...base.seats[1], revealedHoleCards: 'Ks Kd' }],
    });
    expect(both.errors.join(' ')).toMatch(/not both/);

    const wrongCount = compileScenario({
      ...base,
      seats: [base.seats[0], { ...base.seats[1], holeCards: undefined, revealedHoleCards: 'Ks' }],
    });
    expect(wrongCount.errors.join(' ')).toMatch(/revealed cards required/);
  });

  it('rejects broken scenarios with readable errors', () => {
    const base = SCENARIOS[0];
    const broken = (over: Partial<ScenarioDefinition>): ScenarioDefinition => ({
      ...base,
      ...over,
    });

    const badRange = broken({
      seats: [{ ...base.seats[0], range: 'not-a-range' }, base.seats[1]],
    });
    expect(compileScenario(badRange).errors.join(' ')).toMatch(/range|Unknown|Invalid/i);

    const duplicate = broken({
      seats: [
        { ...base.seats[0], holeCards: 'As Ad' },
        { ...base.seats[1], holeCards: 'As Kd' },
      ],
    });
    expect(compileScenario(duplicate).errors.join(' ')).toMatch(/Duplicate card As/);

    const badProfile = broken({
      seats: [{ ...base.seats[0], profileId: 'solver' }, base.seats[1]],
    });
    expect(compileScenario(badProfile).errors.join(' ')).toMatch(/unknown profile/);

    const badAction = broken({
      actions: [{ street: 'flop', seatId: 0, kind: 'check' }],
    });
    expect(compileScenario(badAction).errors.join(' ')).toMatch(
      /WRONG_STREET|ROUND_NOT_CLOSED|errors/,
    );

    const badFocus = broken({ focus: { actionIndex: 99 } });
    expect(compileScenario(badFocus).errors.join(' ')).toMatch(/action index/);
  });
});
