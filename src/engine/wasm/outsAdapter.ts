import type { Card } from '../cards';
import { detectDraws, type DrawTag, type FieldOut, type OutsVsFieldReport } from '../draws';
import { evaluateBest } from '../evaluator';
import type { PlayerSpec } from '../equity';
import { describeHand } from '../handLabels';
import type { WasmCore } from '../../wasm/core';

export interface OutsWasmConfig {
  hero: readonly [Card, Card];
  board: readonly Card[];
  villains: readonly PlayerSpec[];
  seed: number;
  threshold?: number;
  maxEvaluations?: number;
}

/** WASM numerics; draw tags and hand labels are produced in TypeScript. */
export function runOutsWasm(config: OutsWasmConfig, core: WasmCore): OutsVsFieldReport {
  const notes = ['Sampled against the villain field; results are estimates'];
  if (config.villains.length === 0) {
    return { baseline: 0, outs: [], trialsPerCandidate: 0, method: 'sampled', notes };
  }
  const weights = new Uint8Array(config.villains.length * 169);
  const fixed = new Int16Array(config.villains.length * 2).fill(-1);
  config.villains.forEach((villain, index) => {
    weights.set(villain.weights, index * 169);
    if (villain.fixedHand) {
      fixed[index * 2] = villain.fixedHand[0];
      fixed[index * 2 + 1] = villain.fixedHand[1];
    }
  });

  let packet: Float64Array;
  try {
    packet = core.run_outs(
      Uint8Array.from(config.hero),
      Uint8Array.from(config.board),
      weights,
      fixed,
      config.seed >>> 0,
      config.maxEvaluations ?? 2_000_000,
    );
  } catch (error) {
    const text = typeof error === 'string' ? error : String(error);
    throw new Error(text);
  }

  const baseline = packet[0];
  const trialsPerCandidate = packet[1];
  const count = packet[2];
  if (count === 0) {
    return { baseline, outs: [], trialsPerCandidate, method: 'sampled', notes };
  }

  const threshold = config.threshold ?? 0.02;
  const drawReport = detectDraws(config.hero, config.board);
  const tagLookup = new Map<Card, DrawTag[]>();
  for (const out of drawReport.outCards) tagLookup.set(out.card, out.tags);

  const outs: FieldOut[] = [];
  for (let index = 0; index < count; index++) {
    const card = packet[3 + index * 2];
    const equity = packet[4 + index * 2];
    const delta = equity - baseline;
    if (delta < threshold) continue;
    outs.push({
      card,
      equity,
      delta,
      tags: tagLookup.get(card) ?? [],
      label: describeHand(evaluateBest([...config.hero, ...config.board, card])),
    });
  }
  outs.sort((a, b) => b.delta - a.delta);
  return { baseline, outs, trialsPerCandidate, method: 'sampled', notes };
}
