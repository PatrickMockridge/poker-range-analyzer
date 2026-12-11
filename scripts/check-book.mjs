import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const problems = [];

const manifestPath = resolve(root, 'book/src/images/app/manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
if (!Array.isArray(manifest.shots) || manifest.shots.length !== 8) {
  problems.push(`expected 8 screenshots, found ${manifest.shots?.length ?? 0}`);
}

for (const shot of manifest.shots ?? []) {
  const target = resolve(root, 'book/src/images/app', shot.file);
  try {
    const bytes = await readFile(target);
    const width = bytes.readUInt32BE(16);
    const height = bytes.readUInt32BE(20);
    if (width !== shot.width || height !== shot.height) {
      problems.push(`${shot.file}: dimensions ${width}×${height} do not match manifest`);
    }
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== shot.sha256) problems.push(`${shot.file}: hash does not match manifest`);
  } catch {
    problems.push(`${shot.file}: missing`);
  }
}

const numbers = JSON.parse(
  await readFile(resolve(root, 'book/src/reference/example-numbers.json'), 'utf8'),
);
const expected = Object.keys(numbers).sort();
const generated = await readdir(resolve(root, 'book/src/examples/generated'));
const actual = generated
  .filter((file) => file.endsWith('.md'))
  .map((file) => file.slice(0, -3))
  .sort();
const missing = expected.filter((id) => !actual.includes(id));
const extra = actual.filter((id) => !expected.includes(id));
if (missing.length > 0) problems.push(`missing generated examples: ${missing.join(', ')}`);
if (extra.length > 0) problems.push(`unexpected generated examples: ${extra.join(', ')}`);

try {
  const indexPath = resolve(root, 'public/book/index.html');
  const index = await readFile(indexPath, 'utf8');
  if (!index.includes('Ranges Are Beliefs')) problems.push('public/book/index.html looks wrong');
} catch {
  problems.push('public/book/index.html is missing; run npm run book');
}

try {
  const head = execFileSync('git', ['rev-parse', 'HEAD:src'], {
    cwd: root,
    encoding: 'utf8',
  }).trim();
  if (manifest.dirty !== true && manifest.appTree && manifest.appTree !== head) {
    console.warn(
      `warning: screenshots were captured from src tree ${manifest.appTree}, current HEAD:src is ${head}.`,
    );
    console.warn('Run `npm run screenshots` before deploying if the UI changed.');
  }
  const dirty = execFileSync('git', ['status', '--porcelain', '--', 'src'], {
    cwd: root,
    encoding: 'utf8',
  }).trim();
  if (dirty)
    console.warn('warning: src has uncommitted changes since the screenshots were captured.');
} catch {
  // Git metadata is optional for the check.
}

if (problems.length > 0) {
  console.error('Book check failed:');
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log(
    `Book check passed: 8 screenshots, ${actual.length} generated tables, and public/book are present.`,
  );
}
