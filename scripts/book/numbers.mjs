import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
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
  const { generateExampleArtifacts } = await server.ssrLoadModule('/src/examples/checks.ts');
  const { files, manifest } = generateExampleArtifacts();

  for (const [relative, content] of Object.entries(files)) {
    const target = resolve(root, relative);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content);
    console.log(`wrote ${relative}`);
  }

  const manifestPath = resolve(root, 'book/src/reference/example-numbers.json');
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log('wrote book/src/reference/example-numbers.json');
} finally {
  await server.close();
}
