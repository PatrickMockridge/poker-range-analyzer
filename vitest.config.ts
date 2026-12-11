import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/wasm/setupTest.ts'],
    testTimeout: 20_000,
    hookTimeout: 20_000,
    benchmark: {
      include: ['src/engine/bench/**/*.bench.ts'],
    },
    coverage: {
      provider: 'v8',
      include: ['src/engine/**'],
      exclude: ['src/engine/**/*.test.ts', 'src/engine/bench/**', 'src/engine/testing/**'],
      thresholds: {
        statements: 85,
        lines: 85,
        functions: 85,
        branches: 80,
      },
    },
  },
});
