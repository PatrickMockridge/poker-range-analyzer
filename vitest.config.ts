import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'node',
          environment: 'node',
          include: ['src/**/*.test.ts'],
          exclude: ['src/**/*.test.tsx'],
          setupFiles: ['src/wasm/setupTest.ts'],
          testTimeout: 20_000,
          hookTimeout: 20_000,
          benchmark: {
            include: ['src/engine/bench/**/*.bench.ts'],
          },
        },
      },
      {
        extends: true,
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.test.tsx'],
          setupFiles: ['src/wasm/setupTest.ts', 'src/test/setupDom.ts'],
          testTimeout: 20_000,
          hookTimeout: 20_000,
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: [
        'src/engine/**',
        'src/state/**',
        'src/sim/**',
        'src/workers/**',
        'src/hooks/**',
        'src/components/**',
      ],
      exclude: [
        '**/*.test.ts',
        '**/*.test.tsx',
        'src/engine/bench/**',
        'src/engine/testing/**',
        'src/spec/**',
        'src/test/**',
        'src/workers/equity.worker.ts',
        'src/wasm/pkg/**',
        'src/examples/**',
        'src/state/appReducer.ts',
        'src/components/PlayerPanel.tsx',
        'src/components/SeatStrip.tsx',
        'src/components/BoardPicker.tsx',
        'src/components/MadeHandPanel.tsx',
        'src/components/OutsPanel.tsx',
        'src/components/PotOddsPanel.tsx',
        'src/components/ResultsPanel.tsx',
      ],
      thresholds: {
        'src/engine/**': { statements: 85, lines: 85, functions: 85, branches: 80 },
        'src/state/**': { statements: 80, lines: 86, functions: 90, branches: 74 },
        'src/sim/**': { statements: 80, lines: 84, functions: 85, branches: 72 },
        'src/workers/**': { statements: 85, lines: 88, functions: 90, branches: 65 },
        'src/hooks/**': { statements: 72, lines: 72, functions: 70, branches: 55 },
      },
    },
  },
});
