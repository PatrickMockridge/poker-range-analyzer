import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildParityFixtures, serializeParityFixtures } from './parityFixtures';

describe('notebook parity fixtures', () => {
  it('match the committed engine fixture', () => {
    const committed = readFileSync(
      resolve(process.cwd(), 'notebooks/tests/fixtures/engine-parity.json'),
      'utf8',
    );
    expect(serializeParityFixtures(buildParityFixtures())).toBe(committed);
  });
});
