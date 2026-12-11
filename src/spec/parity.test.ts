// @spec P-PARITY
import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const PARITY_FILES = [
  'src/engine/wasm/parity.test.ts',
  'src/engine/wasm/equity.parity.test.ts',
  'src/engine/wasm/sidePot.parity.test.ts',
  'src/engine/wasm/variantEquity.parity.test.ts',
  'src/engine/wasm/ev.parity.test.ts',
  'src/engine/wasm/variantEv.parity.test.ts',
  'src/engine/wasm/outs.parity.test.ts',
  'src/engine/wasm/drawFeatures.parity.test.ts',
  'src/engine/wasm/holdemFeatures.parity.test.ts',
  'src/engine/wasm/omahaFeatures.parity.test.ts',
];

describe('WASM/TypeScript parity evidence', () => {
  it('P-PARITY maps every adapter to an existing parity suite', () => {
    const root = process.cwd();
    for (const file of PARITY_FILES) {
      expect(existsSync(join(root, file)), file).toBe(true);
    }
  });
});
