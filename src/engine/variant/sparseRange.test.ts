import { describe, expect, it } from 'vitest';
import { parseCards } from '../cards';
import { Rng } from '../rng';
import { UsedCards } from '../sampling';
import { expandClass, classKeyOfCards } from './classes';
import { comboRank, comboCardsOf } from './combinadics';
import {
  buildSparseSampler,
  expandVariantRange,
  filterSparseDead,
  paintSparseClass,
  sampleSparse,
  sparseClassShares,
  sparseMass,
  sparseWeightOf,
  setSparseComboWeight,
  blendSparse,
} from './sparseRange';
import { formatVariantRange, parseVariantRange } from './notation';

describe('sparse variant ranges', () => {
  it('expands class entries and exact combo pins', () => {
    const exact = comboRank(parseCards('As Ks Qs Js'));
    const range = {
      variant: 'omaha-hilo' as const,
      entries: [
        { kind: 'class' as const, classKey: 'AAKK|2,2', weight: 60 },
        { kind: 'combo' as const, comboId: exact, weight: 100 },
      ],
    };
    const belief = expandVariantRange(range, 4);
    expect(belief.comboIds.length).toBe(expandClass('AAKK|2,2').length + 1);
    expect(sparseMass(belief)).toBeCloseTo(60 * expandClass('AAKK|2,2').length + 100, 5);
    expect([...belief.comboIds]).toContain(exact);
  });

  it('filters dead cards', () => {
    const range = parseVariantRange('AAKK/ds', 'omaha-hilo', 4).range;
    const belief = expandVariantRange(range, 4);
    const used = new UsedCards();
    used.add(parseCards('As')[0]);
    const filtered = filterSparseDead(belief, used);
    expect(filtered.comboIds.length).toBeLessThan(belief.comboIds.length);
    for (const id of filtered.comboIds) {
      const cards = comboCardsOf(id, 4);
      expect(cards).not.toContain(parseCards('As')[0]);
    }
  });

  it('samples proportionally and respects dead cards', () => {
    const range = parseVariantRange('AAKK/ds', 'omaha-hilo', 4).range;
    const belief = expandVariantRange(range, 4);
    const sampler = buildSparseSampler(belief);
    const rng = new Rng(123);
    const used = new UsedCards();
    used.add(parseCards('As')[0]);
    let aceKingSamples = 0;
    for (let i = 0; i < 200; i++) {
      const id = sampleSparse(rng, sampler, used);
      expect(id).toBeGreaterThanOrEqual(0);
      const cards = comboCardsOf(id, 4);
      expect(cards).not.toContain(parseCards('As')[0]);
      if (cards.every((card) => card >> 2 === 12 || card >> 2 === 11)) aceKingSamples++;
    }
    expect(aceKingSamples).toBe(200);
  });

  it('applies the trust-weighted posterior and drops zero weights', () => {
    const range = parseVariantRange('AA**, 22**', 'omaha-hilo', 4).range;
    const prior = expandVariantRange(range, 4);
    const likelihood = new Float32Array(prior.comboIds.length);
    for (let i = 0; i < likelihood.length; i++) {
      const cards = comboCardsOf(prior.comboIds[i], 4);
      likelihood[i] = cards.filter((card) => card >> 2 === 12).length >= 2 ? 1 : 0;
    }
    const posterior = blendSparse(prior, likelihood, 1);
    expect(sparseMass(posterior)).toBeLessThan(sparseMass(prior));
    expect([...posterior.comboIds].length).toBeLessThan(prior.comboIds.length);
  });

  it('paints and pins classes and combos', () => {
    const range = parseVariantRange('AA**', 'omaha-hilo', 4).range;
    const belief = expandVariantRange(range, 4);
    const painted = paintSparseClass(belief, 'KKQQ|2,2', 50);
    expect([...painted.comboIds].length).toBeGreaterThan(belief.comboIds.length);
    const exact = comboRank(parseCards('As Ks Qs Js'));
    const pinned = setSparseComboWeight(painted, exact, 100);
    expect([...pinned.comboIds]).toContain(exact);
    expect(sparseClassShares(pinned).length).toBeGreaterThan(0);
  });

  it('builds class shares from sparse combos', () => {
    const belief = expandVariantRange(
      parseVariantRange('AAKK/ds, AKQJ/rainbow', 'omaha-hilo', 4).range,
      4,
    );
    const shares = sparseClassShares(belief);
    expect(shares.length).toBeGreaterThan(0);
    expect(shares.reduce((sum, entry) => sum + entry.share, 0)).toBeCloseTo(1, 5);
  });
});

describe('variant notation', () => {
  it('parses rank patterns, suit tags, weights, and exact hands', () => {
    const parsed = parseVariantRange(
      'AA**, KK**/ds:50, AKQJ, AsKsQsJs:25, 99-22**',
      'omaha-hilo',
      4,
    );
    expect(parsed.errors).toEqual([]);
    expect(parsed.range.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'combo', weight: 25 }),
        { kind: 'pattern', pattern: 'AA**', weight: 100 },
        { kind: 'pattern', pattern: 'KK**', shape: '2,2', weight: 50 },
      ]),
    );
    expect(parsed.range.entries).toContainEqual({ kind: 'pattern', pattern: '99**', weight: 100 });
    const expanded = expandVariantRange(parsed.range, 4);
    expect(expanded.comboIds.length).toBeGreaterThan(0);
  });

  it('expands pattern entries to the same combos as their class union', () => {
    const pattern = { kind: 'pattern' as const, pattern: 'AAKK', shape: '2,2', weight: 60 };
    const belief = expandVariantRange({ variant: 'omaha-hilo', entries: [pattern] }, 4);
    const ids = expandClass('AAKK|2,2');
    expect([...belief.comboIds]).toEqual([...ids]);
    expect(sparseMass(belief)).toBeCloseTo(60 * ids.length, 5);
  });

  it('uses the highest weight for overlapping patterns and ignores zero weights', () => {
    const belief = expandVariantRange(
      {
        variant: 'omaha-hilo',
        entries: [
          { kind: 'pattern', pattern: 'AA**', weight: 40 },
          { kind: 'pattern', pattern: 'A2**', weight: 80 },
        ],
      },
      4,
    );
    const a2 = comboRank(parseCards('As 2d Kh Qc'));
    expect(sparseWeightOf(belief, a2)).toBe(80);
    const aa = comboRank(parseCards('As Ad Kh Qc'));
    expect(sparseWeightOf(belief, aa)).toBe(40);
    const both = comboRank(parseCards('As Ad 2h Kc'));
    expect(sparseWeightOf(belief, both)).toBe(80);

    const withOff = expandVariantRange(
      {
        variant: 'omaha-hilo',
        entries: [
          { kind: 'pattern', pattern: 'AA**', weight: 40 },
          { kind: 'pattern', pattern: 'A2**', weight: 0 },
        ],
      },
      4,
    );
    expect(sparseWeightOf(withOff, both)).toBe(40);
    expect(sparseWeightOf(withOff, a2)).toBe(0);
  });

  it('rejects a pattern with the wrong slot count', () => {
    expect(() =>
      expandVariantRange(
        { variant: 'omaha-hilo', entries: [{ kind: 'pattern', pattern: 'AAK**', weight: 100 }] },
        4,
      ),
    ).toThrow(/slots/);
  });

  it('supports draw hand patterns', () => {
    const parsed = parseVariantRange('AAK**, AKQJ9/flush, A234*/4flush:60', 'five-card-draw', 5);
    expect(parsed.errors).toEqual([]);
    const belief = expandVariantRange(parsed.range, 5);
    expect(belief.comboIds.length).toBeGreaterThan(0);
    for (const id of belief.comboIds) {
      const cards = comboCardsOf(id, 5);
      expect(classKeyOfCards(cards).split('|')[0]).toBeTruthy();
    }
  });

  it('round-trips formatted classes', () => {
    const parsed = parseVariantRange('AAKK/ds:50, AKQJ/rainbow:75', 'omaha-hilo', 4);
    const text = formatVariantRange(parsed.range);
    const reparsed = parseVariantRange(text, 'omaha-hilo', 4);
    expect(reparsed.errors).toEqual([]);
    expect(reparsed.range.entries).toEqual(parsed.range.entries);
  });

  it('round-trips patterns, legacy classes, and exact pins', () => {
    const exact = comboRank(parseCards('As Ks Qs Js'));
    const range = {
      variant: 'omaha-hilo' as const,
      entries: [
        { kind: 'pattern' as const, pattern: 'AA**', weight: 100 },
        { kind: 'class' as const, classKey: 'AKQJ|1,1,1,1', weight: 50 },
        { kind: 'combo' as const, comboId: exact, weight: 25 },
      ],
    };
    const text = formatVariantRange(range);
    const reparsed = parseVariantRange(text, 'omaha-hilo', 4);
    expect(reparsed.errors).toEqual([]);
    expect(reparsed.range.entries).toEqual([
      { kind: 'pattern', pattern: 'AA**', weight: 100 },
      { kind: 'pattern', pattern: 'AKQJ', shape: '1,1,1,1', weight: 50 },
      { kind: 'combo', comboId: exact, weight: 25 },
    ]);
  });

  it('reports bad tokens and enforces the combo budget', () => {
    expect(parseVariantRange('ZZ**', 'omaha-hilo', 4).errors.length).toBeGreaterThan(0);
    expect(parseVariantRange('AA**/nope', 'omaha-hilo', 4).errors.length).toBeGreaterThan(0);
    expect(
      parseVariantRange('AA**', 'omaha-hilo', 4, { maxCombos: 10 }).errors.length,
    ).toBeGreaterThan(0);
  });

  it('merges and removes with weight zero', () => {
    const base = parseVariantRange('AA**, KK**', 'omaha-hilo', 4).range;
    const merged = parseVariantRange('KK**:0, QQ**', 'omaha-hilo', 4, {
      mode: 'merge',
      base,
    }).range;
    expect(merged.entries).toContainEqual({ kind: 'pattern', pattern: 'KK**', weight: 0 });
    const belief = expandVariantRange(merged, 4);
    const kk = comboRank(parseCards('Ks Kd Qh Jc'));
    expect([...belief.comboIds]).not.toContain(kk);
  });

  it('canonicalizes patterns, expands pair intervals, and keeps the last weight', () => {
    const parsed = parseVariantRange('KQJA, A*A*:40, A*A*:70, 99-22**', 'omaha-hilo', 4);
    expect(parsed.errors).toEqual([]);
    expect(parsed.range.entries).toContainEqual({ kind: 'pattern', pattern: 'AKQJ', weight: 100 });
    expect(parsed.range.entries).toContainEqual({ kind: 'pattern', pattern: 'AA**', weight: 70 });
    expect(
      parsed.range.entries.filter((entry) => entry.kind === 'pattern' && entry.pattern === 'AA**'),
    ).toHaveLength(1);
    expect(parsed.range.entries).toContainEqual({ kind: 'pattern', pattern: '22**', weight: 100 });
    expect(parsed.range.entries).toContainEqual({ kind: 'pattern', pattern: '99**', weight: 100 });
  });

  it('stores suit aliases as canonical shapes and rejects impossible shapes', () => {
    const parsed = parseVariantRange('AAKK/22, AKKQ/ds', 'omaha-hilo', 4);
    expect(parsed.errors).toEqual([]);
    expect(parsed.range.entries).toContainEqual({
      kind: 'pattern',
      pattern: 'AAKK',
      shape: '2,2',
      weight: 100,
    });
    expect(parsed.range.entries).toContainEqual({
      kind: 'pattern',
      pattern: 'AKKQ',
      shape: '2,2',
      weight: 100,
    });

    const impossible = parseVariantRange('AAKK/4', 'omaha-hilo', 4);
    expect(impossible.errors.some((error) => /matches no hands/.test(error.message))).toBe(true);
  });
});
