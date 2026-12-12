import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function read(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8');
}

function section(text: string, marker: string): string {
  const start = text.indexOf(marker);
  if (start < 0) throw new Error(`missing marker: ${marker}`);
  const next = text.indexOf('\n## ', start + marker.length);
  return text.slice(start, next < 0 ? undefined : next);
}

describe('book prose matches its generated tables', () => {
  it('describes the short stack hand as a set of sevens, not a full house', () => {
    const definition = read('src/examples/definitions/mixed.ts');
    const chapter = read('book/src/examples/worked-tough-spots.md');
    expect(definition).toContain('The short stack makes a set of sevens');
    expect(chapter).toContain('Example 2: the short stack makes a set of sevens');
    expect(definition).not.toContain('sevens full');
    expect(chapter).not.toMatch(/sevens full/i);
    expect(section(chapter, 'Example 2:')).toContain('set of sevens');
  });

  it('does not attribute the Omaha nut-low raise to fold equity', () => {
    const drill = section(
      read('book/src/drills/omaha-drills.md'),
      'drill-omaha-nut-low-turn-price',
    );
    const generated = read('book/src/examples/generated/drill-omaha-nut-low-turn-price.md');
    expect(generated).toMatch(/Raise to 160 \| 47\.2 \| 0\.0%|Raise to 160[^\n]*0\.0%/);
    expect(drill).not.toMatch(/opponent can fold/i);
    expect(drill).toMatch(/0\.0% fold equity|called branch/i);
  });

  it('keeps support counts and model-parameter wording consistent', () => {
    const chapter = read('book/src/examples/worked-tough-spots.md');
    expect(chapter).toContain('63-combination support');
    expect(chapter).not.toContain('71-combination');
    expect(read('book/src/math/overview.md')).not.toContain('Every formula is derived.');
    expect(read('book/src/part-6-tiers/advanced-pro.md')).not.toMatch(
      /feature tables compute blockers/i,
    );
  });

  it('does not teach a size-up lesson from equal fold probabilities', () => {
    const drill = section(
      read('book/src/drills/holdem-drills.md'),
      'drill-holdem-thin-value-river',
    );
    const generated = read('book/src/examples/generated/drill-holdem-thin-value-river.md');
    expect(generated).toMatch(/Bet 80 \| 235\.3 \| 75\.0%/);
    expect(drill).not.toMatch(/size up/i);
    expect(drill).toMatch(/fixed.response|same fold probability|equal fold probability/i);
  });
});
