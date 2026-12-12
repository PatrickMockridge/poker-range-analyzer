import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderScenarioNumbers, type ScenarioNumbers } from './checks';
import { isDrillScenario, SCENARIOS_BY_ID } from './index';

/**
 * Arithmetic invariants for the numbers the book quotes.
 *
 * The generated fragments are the source of truth. These checks prove the identities
 * the math chapters derive: shares sum to one, chips sum to the pot, required equity is
 * the call price, the aggressive EV decomposes into its fold and called branches, and
 * the call EV agrees with the independent equity run within sampling noise.
 *
 * @spec U-OUTPUT
 */

const MANIFEST = JSON.parse(
  readFileSync(resolve(process.cwd(), 'book/src/reference/example-numbers.json'), 'utf8'),
) as Record<string, ScenarioNumbers>;

const ids = Object.keys(MANIFEST).sort();

function scenario(id: string) {
  const def = SCENARIOS_BY_ID.get(id);
  if (!def) throw new Error(`Unknown scenario ${id}`);
  return def;
}

function heroEquityRow(numbers: ScenarioNumbers) {
  if (numbers.toActId === null) return undefined;
  return numbers.equity.find((row) => row.id === numbers.toActId);
}

describe('book arithmetic invariants', () => {
  it('covers every committed scenario exactly once', () => {
    expect(ids).toEqual([...SCENARIOS_BY_ID.keys()].sort());
  });

  it('has equity shares summing to one and chips summing to the pot', () => {
    for (const id of ids) {
      const numbers = MANIFEST[id]!;
      const shares = numbers.equity.reduce((sum, row) => sum + row.equity, 0);
      const chips = numbers.equity.reduce((sum, row) => sum + row.chipsEv, 0);
      expect(shares, `${id} equity shares`).toBeCloseTo(1, 6);
      expect(chips, `${id} chips`).toBeCloseTo(numbers.pot, 6);
    }
  });

  it('prices every call as call / (pot + call)', () => {
    for (const id of ids) {
      const numbers = MANIFEST[id]!;
      for (const row of numbers.ev ?? []) {
        if (row.kind !== 'call' || row.callAmount === undefined) continue;
        expect(row.requiredEquity, `${id} ${row.label}`).toBeCloseTo(
          row.callAmount / (numbers.pot + row.callAmount),
          9,
        );
      }
    }
  });

  it('decomposes every aggressive EV into fold and called branches', () => {
    for (const id of ids) {
      const numbers = MANIFEST[id]!;
      for (const row of numbers.ev ?? []) {
        if (row.kind !== 'bet' && row.kind !== 'raise') continue;
        const foldProbability = row.allFoldProbability;
        const foldPayoff = row.foldPayoff;
        expect(foldProbability, `${id} ${row.label} fold probability`).toBeTypeOf('number');
        expect(foldPayoff, `${id} ${row.label} fold payoff`).toBeTypeOf('number');
        const reconstructed =
          foldProbability! * foldPayoff! + (1 - foldProbability!) * row.calledEv;
        expect(row.ev, `${id} ${row.label}`).toBeCloseTo(reconstructed, 6);
      }
    }
  });

  it('agrees the call EV with the independent equity run within sampling noise', () => {
    for (const id of ids) {
      const numbers = MANIFEST[id]!;
      const hero = heroEquityRow(numbers);
      if (!hero) continue;
      for (const row of numbers.ev ?? []) {
        if (row.kind !== 'call' || row.callAmount === undefined) continue;
        const finalPot = numbers.pot + row.callAmount;
        const implied = hero.equity * finalPot - row.callAmount;
        const tolerance = 2 * Math.hypot(row.ci95, hero.ci95 * finalPot);
        expect(Math.abs(row.ev - implied), `${id} ${row.label}`).toBeLessThanOrEqual(tolerance);
      }
    }
  });

  it('reports non-negative intervals, zero for deterministic fixed hands', () => {
    for (const id of ids) {
      const numbers = MANIFEST[id]!;
      for (const row of numbers.equity) {
        expect(row.ci95, `${id} ${row.label}`).toBeGreaterThanOrEqual(0);
      }
      const def = scenario(id);
      const fixed = def.seats.every((seat) => seat.holeCards !== undefined);
      const completeBoard =
        def.variant === 'five-card-draw' ||
        (def.board?.flop !== undefined &&
          def.board.turn !== undefined &&
          def.board.river !== undefined);
      if (fixed && completeBoard) {
        for (const row of numbers.equity) {
          expect(row.ci95, `${id} ${row.label}`).toBeLessThan(1e-6);
        }
      }
    }
  });

  it('provides sensitivity for every worked example and seed sweeps for two', () => {
    const worked = ids.filter((id) => !isDrillScenario(id));
    expect(worked).toHaveLength(8);
    const modes = worked.map((id) => MANIFEST[id]!.sensitivity?.mode);
    expect(modes.filter((mode) => mode === 'ev')).toHaveLength(4);
    expect(modes.filter((mode) => mode === 'fixed')).toHaveLength(4);
    for (const id of worked) {
      const block = MANIFEST[id]!.sensitivity!;
      expect(block, id).toBeDefined();
      if (block.mode === 'fixed') {
        expect(block.profiles, id).toHaveLength(0);
        expect(block.trust, id).toHaveLength(0);
        expect(block.note, id).toBeTruthy();
      } else {
        expect(block.profiles, id).toHaveLength(6);
        expect(block.trust, id).toHaveLength(5);
      }
    }
    expect(MANIFEST['holdem-turn-semi-bluff']!.seedSweep).toHaveLength(5);
    expect(MANIFEST['holdem-river-second-pair']!.seedSweep).toHaveLength(5);
  });

  it('renders the Monte Carlo footer for every fragment', () => {
    for (const id of ids) {
      const markdown = renderScenarioNumbers(MANIFEST[id]!);
      expect(markdown, id).toContain('Monte Carlo estimates at the seed and trial count shown');
    }
  });

  it('pins the numbers the book quotes', () => {
    const turn = MANIFEST['holdem-turn-semi-bluff']!;
    const bet = turn.ev!.find((row) => row.label === 'Bet 93')!;
    expect(bet.ev).toBeCloseTo(188.9, 1);
    expect(bet.foldEquity).toBeCloseTo(0.563, 3);
    expect(bet.calledEv).toBeCloseTo(70.4, 1);
    expect(bet.allFoldProbability).toBeCloseTo(0.5654, 3);
    expect(bet.foldPayoff).toBeCloseTo(280, 6);

    const river = MANIFEST['holdem-river-second-pair']!;
    const call = river.ev!.find((row) => row.kind === 'call')!;
    expect(call.ev).toBeCloseTo(-9.3, 1);
    expect(call.callAmount).toBe(120);
    expect(call.requiredEquity).toBeCloseTo(0.25, 6);
    expect(river.equity[0]!.equity).toBeCloseTo(0.236, 3);
    expect(river.sensitivity!.profiles.map((row) => row.label)).toEqual([
      'balanced',
      'tight',
      'lag',
      'passive',
      'station',
      'bluffy',
    ]);
    const trustCall = river.sensitivity!.trust.map((row) => row.callEv!);
    [-43.5, -36.6, -26.5, -9.3, -44.3].forEach((expected, index) => {
      expect(trustCall[index]).toBeCloseTo(expected, 1);
    });

    const combo = MANIFEST['drill-holdem-turn-combo-draw-price']!;
    const comboCall = combo.ev!.find((row) => row.kind === 'call')!;
    expect(comboCall.ev).toBeCloseTo(-8.1, 1);
    expect(comboCall.ci95).toBeCloseTo(6.0, 1);
    expect(combo.equity[0]!.ci95).toBeCloseTo(0.0106, 4);

    const sidePot = MANIFEST['holdem-sidepot-river-seven']!;
    expect(sidePot.equity.map((row) => row.chipsEv)).toEqual([400, 900, 0]);
    expect(sidePot.pot).toBe(1300);

    const quartering = MANIFEST['omaha-quartering']!;
    expect(quartering.equity.map((row) => row.chipsEv)).toEqual([135, 45, 0]);
    expect(quartering.pot).toBe(180);

    const split = MANIFEST['omaha-split-scoop']!;
    expect(split.equity.map((row) => row.chipsEv)).toEqual([60, 60]);

    const pat = MANIFEST['draw-pat-flush-value']!;
    expect(pat.ev!.find((row) => row.kind === 'bet')!.ev).toBeCloseTo(97.5, 1);
    expect(pat.ev!.find((row) => row.kind === 'check')!.ev).toBeCloseTo(80, 6);

    const missed = MANIFEST['draw-missed-flush-bluff']!;
    expect(missed.ev!.find((row) => row.kind === 'bet')!.ev).toBeCloseTo(-40, 6);
  });
});
