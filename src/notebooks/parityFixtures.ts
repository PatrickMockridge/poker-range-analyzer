import { createHash } from 'node:crypto';
import { COMBO_CLASS, COMBO_COUNT, classComboCount, parseCards, parseCard } from '../engine/cards';
import { classLabel } from '../engine/range';
import { buildFeatureTable } from '../engine/belief/features';
import { DEFAULT_PROFILES, PROFILE_IDS } from '../engine/belief/policy';
import { parseRange } from '../engine/notation';
import { classWeightsToComboWeights } from '../engine/belief/comboRange';
import { runEquity } from '../engine/equity';
import { evaluate5, evaluate7 } from '../engine/evaluator';

export interface RangeFixture {
  text: string;
  errors: string[];
  combos: Array<[number, number]>;
}

export interface FeatureFixture {
  board: string;
  entries: Array<[number, number, number, number]>;
}

export interface EquityFixture {
  label: string;
  board: string;
  hero: { fixed?: [string, string]; range?: string };
  villain: { fixed?: [string, string]; range?: string };
  equity: number;
  win: number;
  tie: number;
}

export interface ParityFixtures {
  schemaVersion: number;
  combos: {
    classIds: number[];
    labels: string[];
    comboCounts: number[];
  };
  fiveCard: {
    hash: string;
    categoryCounts: number[];
  };
  sevenCard: {
    hands: Array<[number[], number]>;
    targeted: Array<[number[], number]>;
  };
  boards: FeatureFixture[];
  profiles: Record<string, unknown>;
  ranges: RangeFixture[];
  exactEquity: EquityFixture[];
}

const BOARDS = [
  'As 8d 3c 4h 2s',
  'Kh Th 6c 9d 2c',
  '9s 8d 5c 4h Jd',
  '7s 7d 2c Kd 3h',
  'Qh Jh 8h 2s 5c',
  'Qs Js Td 4h 9c',
  'Ac Ad 7h 4s 2c',
  'Ts 9h 6d 5c 3s',
];

const RANGE_TEXTS = [
  'AA',
  'AKs',
  'AKo',
  '22+',
  'A2s+',
  'K9o+',
  'A5s-A2s',
  '55-22',
  'AA,KK,AKs:50',
  'TT+,AJs+,KQs,A5s-A2s',
  '22+,A2s+,K9s+,QTs+,JTs,T9s,98s,87s,76s,AJo+,KQo',
  'A2s+*',
  'AK',
  'A5s-A2o',
];

const TARGETED_HANDS = [
  // Royal flush, wheel straight, steel wheel, two trips, three pairs, quads kicker.
  ['As', 'Ks', 'Qs', 'Js', 'Ts', '2d', '3c'],
  ['As', '2d', '3c', '4h', '5s', 'Kd', 'Qc'],
  ['As', '2s', '3s', '4s', '5s', 'Kd', 'Qc'],
  ['Ah', 'Ad', 'Kc', 'Kd', 'Kh', 'Ks', '2c'],
  ['Ah', 'Ad', 'Kc', 'Kd', 'Qh', 'Qd', '2c'],
  ['Ah', 'Ad', 'Ac', 'As', 'Kd', 'Qc', '2h'],
  ['Ah', 'Ad', 'Ac', 'As', 'Kd', 'Kc', '2h'],
  ['Ah', 'Kh', 'Qh', 'Jh', 'Th', '2c', '3d'],
  ['2h', '2d', '2c', '3s', '3d', '3c', '4h'],
  ['Ah', 'Kh', 'Qh', 'Jh', '9h', '8h', '7h'],
];

function parseHand(text: string): [number, number] {
  const cards = parseCards(text);
  if (cards.length !== 2) throw new Error(`expected two cards: ${text}`);
  return [cards[0]!, cards[1]!];
}

function xorshift(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state;
  };
}

function randomSevenCardHands(count: number): Array<[number[], number]> {
  const next = xorshift(0x51ab7e1);
  const hands: Array<[number[], number]> = [];
  for (let index = 0; index < count; index++) {
    const cards = new Set<number>();
    while (cards.size < 7) cards.add(next() % 52);
    const values = [...cards];
    hands.push([
      values,
      evaluate7(values[0]!, values[1]!, values[2]!, values[3]!, values[4]!, values[5]!, values[6]!),
    ]);
  }
  return hands;
}

function fiveCardHash(): { hash: string; categoryCounts: number[] } {
  const digest = createHash('sha256');
  const counts = new Array<number>(9).fill(0);
  const chunk = Buffer.alloc(4 * 65_536);
  let offset = 0;
  const flush = (): void => {
    if (offset > 0) {
      digest.update(chunk.subarray(0, offset));
      offset = 0;
    }
  };
  for (let a = 0; a < 52; a++) {
    for (let b = a + 1; b < 52; b++) {
      for (let c = b + 1; c < 52; c++) {
        for (let d = c + 1; d < 52; d++) {
          for (let e = d + 1; e < 52; e++) {
            const score = evaluate5(a, b, c, d, e);
            counts[score >>> 20]!++;
            chunk.writeUInt32LE(score, offset);
            offset += 4;
            if (offset === chunk.length) flush();
          }
        }
      }
    }
  }
  flush();
  return { hash: digest.digest('hex'), categoryCounts: counts };
}

function featureFixtures(): FeatureFixture[] {
  return BOARDS.map((board) => {
    const cards = parseCards(board);
    const table = buildFeatureTable(cards);
    const entries: Array<[number, number, number, number]> = [];
    for (let combo = 0; combo < COMBO_COUNT; combo++) {
      if (!table.valid[combo]) continue;
      entries.push([combo, table.category[combo]!, table.percentile[combo]!, table.bucket[combo]!]);
    }
    return { board, entries };
  });
}

function rangeFixtures(): RangeFixture[] {
  return RANGE_TEXTS.map((text) => {
    const parsed = parseRange(text);
    const combos: Array<[number, number]> = [];
    const weights = classWeightsToComboWeights(parsed.weights);
    for (let combo = 0; combo < weights.length; combo++) {
      if (weights[combo]! > 0) combos.push([combo, weights[combo]!]);
    }
    return { text, errors: parsed.errors.map((error) => error.message), combos };
  });
}

function exactEquityFixtures(): EquityFixture[] {
  const defs: Array<{
    label: string;
    board: string;
    hero: EquityFixture['hero'];
    villain: EquityFixture['villain'];
  }> = [
    {
      label: 'fixed aces versus kings on a dry river',
      board: 'Ks 8d 3c 4h 2s',
      hero: { fixed: ['As', 'Ah'] },
      villain: { fixed: ['Kc', 'Kh'] },
    },
    {
      label: 'board-plays Broadway tie',
      board: 'As Ks Qs Js Ts',
      hero: { fixed: ['2c', '3d'] },
      villain: { fixed: ['4c', '5d'] },
    },
    {
      label: 'kings versus aces on the same board',
      board: 'Ks 8d 3c 4h 2s',
      hero: { fixed: ['Kc', 'Kh'] },
      villain: { fixed: ['As', 'Ah'] },
    },
    {
      label: 'set versus flush draw that missed',
      board: '7h 7d 2c 9s 2h',
      hero: { fixed: ['7s', '7c'] },
      villain: { fixed: ['Ah', 'Kh'] },
    },
    {
      label: 'small range versus fixed hand',
      board: 'Kh 9h 6c 4d 2s',
      hero: { range: 'AA,KK,AKs,QQ' },
      villain: { fixed: ['As', 'Ad'] },
    },
    {
      label: 'range versus range on a dry river',
      board: 'Ks 8d 3c 4h 2s',
      hero: { range: 'AA,KK,QQ,AKs' },
      villain: { range: 'AKs,QQ,JJ' },
    },
    {
      label: 'wheel straight versus set',
      board: 'As 2d 3c 4h 9s',
      hero: { fixed: ['5h', 'Kc'] },
      villain: { fixed: ['9h', '9d'] },
    },
    {
      label: 'blocked range has no legal combos',
      board: 'As Ad 2c 3h 4s',
      hero: { range: 'AA' },
      villain: { fixed: ['Kc', 'Kh'] },
    },
  ];
  return defs.map((def) => {
    const board = parseCards(def.board);
    const makePlayer = (spec: EquityFixture['hero'], label: string) => {
      if (spec.fixed) {
        return {
          label,
          weights: parseRange('').weights,
          fixedHand: parseHand(spec.fixed.join(' ')),
        };
      }
      return { label, weights: parseRange(spec.range ?? '').weights };
    };
    const hero = makePlayer(def.hero, 'hero');
    const villain = makePlayer(def.villain, 'villain');
    try {
      const result = runEquity({
        players: [hero, villain],
        board,
        trials: 1,
        seed: 1,
        exactBudget: 5_000_000,
      });
      if (result.method !== 'exact') throw new Error('expected exact equity');
      return {
        ...def,
        equity: result.players[0]!.equity,
        win: result.players[0]!.win,
        tie: result.players[0]!.tie,
      };
    } catch (error) {
      return {
        ...def,
        equity: Number.NaN,
        win: Number.NaN,
        tie: Number.NaN,
      };
    }
  });
}

export function buildParityFixtures(): ParityFixtures {
  return {
    schemaVersion: 1,
    combos: {
      classIds: Array.from(COMBO_CLASS),
      labels: Array.from({ length: 169 }, (_, index) => classLabel(index)),
      comboCounts: Array.from({ length: 169 }, (_, index) => classComboCount(index)),
    },
    fiveCard: fiveCardHash(),
    sevenCard: {
      hands: randomSevenCardHands(20_000),
      targeted: TARGETED_HANDS.map((hand) => {
        const cards = parseCards(hand.join(' '));
        return [
          cards,
          evaluate7(cards[0]!, cards[1]!, cards[2]!, cards[3]!, cards[4]!, cards[5]!, cards[6]!),
        ];
      }),
    },
    boards: featureFixtures(),
    profiles: Object.fromEntries(
      PROFILE_IDS.map((id) => {
        const profile = DEFAULT_PROFILES.get(id)!;
        return [
          id,
          {
            betFreq: profile.betFreq,
            facingFreq: profile.facingFreq,
            betSizeMix: profile.betSizeMix,
            raiseSizeMix: profile.raiseSizeMix,
          },
        ];
      }),
    ),
    ranges: rangeFixtures(),
    exactEquity: exactEquityFixtures(),
  };
}

export function serializeParityFixtures(fixtures: ParityFixtures): string {
  return `${JSON.stringify(fixtures, null, 2)}\n`;
}

export { parseCard };
