import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const server = await createServer({
  root,
  configFile: resolve(root, 'vite.config.ts'),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const { buildParityFixtures, serializeParityFixtures } = await server.ssrLoadModule(
    '/src/notebooks/parityFixtures.ts',
  );
  const target = resolve(root, 'notebooks/tests/fixtures/engine-parity.json');
  await mkdir(resolve(root, 'notebooks/tests/fixtures'), { recursive: true });
  await writeFile(target, serializeParityFixtures(buildParityFixtures()));
  console.log('wrote notebooks/tests/fixtures/engine-parity.json');
} finally {
  await server.close();
}
