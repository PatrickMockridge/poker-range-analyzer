import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const problems = [];
const warnings = [];
const allowPartial = process.argv.includes('--allow-partial');

const registry = JSON.parse(await readFile(resolve(root, 'notebooks/registry.json'), 'utf8'));
const manifestPath = resolve(root, 'notebooks/manifest.json');
if (!existsSync(manifestPath)) {
  console.error('notebook manifest missing: run the notebook build');
  process.exit(1);
}
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
if (manifest.schemaVersion !== 1) problems.push('notebook manifest schemaVersion is not 1');

const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
async function hashFile(path) {
  return digest(await readFile(resolve(root, path)));
}

function pngSize(bytes) {
  if (bytes.length < 24 || bytes.toString('ascii', 1, 4) !== 'PNG') return null;
  if (bytes.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const summary = await readFile(resolve(root, 'book/src/SUMMARY.md'), 'utf8');
const bookFiles = [];
async function walk(dir) {
  for (const entry of await readdir(resolve(root, dir), { withFileTypes: true })) {
    const relative = `${dir}/${entry.name}`;
    if (entry.isDirectory()) await walk(relative);
    else bookFiles.push(relative);
  }
}
await walk('book/src');

const expectedChapters = new Set();
const expectedFigureFiles = new Set();
const expectedFindings = new Set();
const expectedHtml = new Set();
const expectedSources = new Set();
const manifestIds = new Set(manifest.notebooks.map((entry) => entry.id));

for (const entry of registry.notebooks) {
  const built = manifest.notebooks.find((item) => item.id === entry.id);
  if (!built) {
    if (!allowPartial) problems.push(`${entry.id}: missing from notebook manifest`);
    continue;
  }
  manifestIds.delete(entry.id);
  const sourcePath = `notebooks/${entry.file}`;
  if (!existsSync(resolve(root, sourcePath))) {
    problems.push(`${entry.id}: source ${sourcePath} missing`);
  } else if ((await hashFile(sourcePath)) !== built.sourceSha256) {
    problems.push(`${entry.id}: source changed without rebuilding the notebook`);
  }
  if (built.seed === null || built.seed === undefined) problems.push(`${entry.id}: missing seed`);
  if (built.trials === null || built.trials === undefined || built.trials < 0) {
    problems.push(`${entry.id}: missing trial count`);
  }

  expectedChapters.add(entry.chapter);
  if (!bookFiles.includes(entry.chapter)) {
    problems.push(`${entry.id}: chapter ${entry.chapter} missing`);
  } else {
    const chapter = await readFile(resolve(root, entry.chapter), 'utf8');
    if (!chapter.includes('Notebook model')) {
      problems.push(`${entry.id}: chapter lacks the notebook-model provenance line`);
    }
    if (!chapter.includes(`generated/${entry.id}.md`)) {
      problems.push(`${entry.id}: chapter does not include generated/${entry.id}.md`);
    }
    if (!chapter.includes('Book home')) {
      problems.push(`${entry.id}: chapter lacks a Book home block`);
    }
    if (!/^## Lab prompts\s*$/m.test(chapter)) {
      problems.push(`${entry.id}: chapter lacks a Lab prompts section`);
    }
    if (!chapter.includes('../where-youre-losing/notebook-lab.md')) {
      problems.push(`${entry.id}: chapter lacks a Book home link to the Part I lab map`);
    }
  }
  if (!summary.includes(`(${entry.chapter.replace('book/src/', '')})`)) {
    problems.push(`${entry.id}: chapter is not listed in SUMMARY.md`);
  }

  const figureNames = new Set(entry.figures);
  const builtFigures = new Set(built.figures.map((figure) => figure.name));
  if (
    figureNames.size !== builtFigures.size ||
    [...figureNames].some((name) => !builtFigures.has(name))
  ) {
    problems.push(`${entry.id}: figure set does not match the registry`);
  }
  for (const figure of built.figures) {
    expectedFigureFiles.add(figure.file);
    const target = resolve(root, figure.file);
    if (!existsSync(target)) {
      problems.push(`${entry.id}: figure ${figure.file} missing`);
      continue;
    }
    const bytes = await readFile(target);
    if (digest(bytes) !== figure.sha256)
      problems.push(`${entry.id}: figure ${figure.name} hash mismatch`);
    const size = pngSize(bytes);
    if (!size || size.width !== figure.width || size.height !== figure.height) {
      problems.push(`${entry.id}: figure ${figure.name} dimensions do not match`);
    }
    if (!figure.alt || !figure.alt.trim())
      problems.push(`${entry.id}: figure ${figure.name} lacks alt text`);
  }

  expectedFindings.add(built.findings.file);
  if (!existsSync(resolve(root, built.findings.file))) {
    problems.push(`${entry.id}: findings ${built.findings.file} missing`);
  } else if ((await hashFile(built.findings.file)) !== built.findings.sha256) {
    problems.push(`${entry.id}: findings hash mismatch`);
  }

  expectedHtml.add(built.html.file);
  if (!existsSync(resolve(root, built.html.file))) {
    problems.push(`${entry.id}: HTML ${built.html.file} missing`);
  } else {
    const bytes = await readFile(resolve(root, built.html.file));
    if (digest(bytes) !== built.html.sha256) problems.push(`${entry.id}: HTML hash mismatch`);
    if (bytes.length !== built.html.bytes) problems.push(`${entry.id}: HTML size mismatch`);
    if (bytes.length > 5 * 1024 * 1024) problems.push(`${entry.id}: HTML exceeds the 5 MB cap`);
    const text = bytes.toString('utf8');
    if (/<script\b/i.test(text)) problems.push(`${entry.id}: HTML contains a script block`);
    if (/<link[^>]+href="https?:/i.test(text))
      problems.push(`${entry.id}: HTML loads an external stylesheet`);
  }

  expectedSources.add(built.sourceCopy.file);
  if (!existsSync(resolve(root, built.sourceCopy.file))) {
    problems.push(`${entry.id}: source copy missing`);
  } else if ((await hashFile(built.sourceCopy.file)) !== built.sourceCopy.sha256) {
    problems.push(`${entry.id}: source copy hash mismatch`);
  }
}

if (manifestIds.size && !allowPartial) {
  problems.push(`manifest has unknown notebooks: ${[...manifestIds].join(', ')}`);
}

for (const [path, hash] of Object.entries(manifest.library ?? {})) {
  if (!existsSync(resolve(root, path))) problems.push(`library file ${path} missing`);
  else if ((await hashFile(path)) !== hash)
    problems.push(`library file ${path} changed without rebuild`);
}
for (const [path, hash] of Object.entries(manifest.data ?? {})) {
  if (!existsSync(resolve(root, path))) problems.push(`data file ${path} missing`);
  else if ((await hashFile(path)) !== hash)
    problems.push(`data file ${path} changed without rebuild`);
}
if (manifest.fixture) {
  if (!existsSync(resolve(root, manifest.fixture.file))) problems.push('parity fixture missing');
  else if ((await hashFile(manifest.fixture.file)) !== manifest.fixture.sha256) {
    problems.push('parity fixture hash mismatch');
  }
}

for (const dir of [
  'book/src/images/notebooks',
  'book/src/notebooks/generated',
  'book/src/notebooks/html',
  'book/src/notebooks/files',
]) {
  const expected = dir.endsWith('images/notebooks')
    ? expectedFigureFiles
    : dir.endsWith('generated')
      ? expectedFindings
      : dir.endsWith('html')
        ? expectedHtml
        : expectedSources;
  if (!existsSync(resolve(root, dir))) {
    if (expected.size) problems.push(`${dir} missing`);
    continue;
  }
  for (const entry of await readdir(resolve(root, dir), { withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const relative = `${dir}/${entry.name}`;
    if (!expected.has(relative)) problems.push(`unexpected notebook artifact ${relative}`);
  }
}

function normalizePath(path) {
  const parts = [];
  for (const part of path.replace(/^\//, '').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return parts.join('/');
}

const referencedFigures = new Set();
const referencedFindings = new Set();
for (const file of bookFiles.filter((entry) => entry.endsWith('.md'))) {
  const text = await readFile(resolve(root, file), 'utf8');
  for (const match of text.matchAll(/<img\b[^>]*>/g)) {
    const tag = match[0];
    const src = /src="([^"]+)"/.exec(tag);
    if (!src || !src[1].includes('images/notebooks/')) continue;
    const relative = normalizePath(`${file.split('/').slice(0, -1).join('/')}/${src[1]}`);
    if (!expectedFigureFiles.has(relative)) {
      problems.push(`${file}: notebook image ${src[1]} not in manifest`);
    } else {
      referencedFigures.add(relative);
    }
    const alt = /alt="([^"]*)"/.exec(tag);
    if (!alt || !alt[1].trim()) problems.push(`${file}: notebook figure ${src[1]} lacks alt text`);
  }
  for (const match of text.matchAll(/\{\{#include\s+([^}]+)\}\}/g)) {
    const include = match[1].trim();
    if (!include.includes('generated/')) continue;
    const relative = normalizePath(`${file.split('/').slice(0, -1).join('/')}/${include}`);
    if (!relative.startsWith('book/src/notebooks/generated/')) continue;
    if (!expectedFindings.has(relative)) {
      problems.push(`${file}: include ${include} not in manifest`);
    } else {
      referencedFindings.add(relative);
    }
  }
}
for (const figure of expectedFigureFiles) {
  if (!referencedFigures.has(figure))
    problems.push(`manifest figure ${figure} is not referenced by a chapter`);
}
for (const finding of expectedFindings) {
  if (!referencedFindings.has(finding))
    problems.push(`manifest findings ${finding} is not included by a chapter`);
}

const builtRoot = resolve(root, 'public/book');
if (existsSync(builtRoot)) {
  const builtPairs = [
    ...[...expectedHtml].map((file) => [
      file,
      `public/book/notebooks/html/${file.split('/').pop()}`,
    ]),
    ...[...expectedFigureFiles].map((file) => [
      file,
      `public/book/images/notebooks/${file.split('/').pop()}`,
    ]),
    ...[...expectedSources].map((file) => [
      file,
      `public/book/notebooks/files/${file.split('/').pop()}`,
    ]),
  ];
  for (const [source, built] of builtPairs) {
    const sourcePath = resolve(root, source);
    const builtPath = resolve(root, built);
    if (!existsSync(builtPath)) {
      problems.push(`built copy ${built} missing`);
    } else {
      const [sourceBytes, builtBytes] = await Promise.all([
        readFile(sourcePath),
        readFile(builtPath),
      ]);
      if (digest(sourceBytes) !== digest(builtBytes)) {
        problems.push(`built copy ${built} differs from ${source}`);
      }
    }
  }
}

const engineTree = manifest.engineTree;
if (engineTree) {
  const { execFileSync } = await import('node:child_process');
  try {
    const current = execFileSync('git', ['rev-parse', 'HEAD:src/engine'], {
      cwd: root,
      encoding: 'utf8',
    }).trim();
    if (current && current !== engineTree) {
      warnings.push(
        `parity fixtures were generated from engine tree ${engineTree}; current is ${current}`,
      );
    }
  } catch {
    // git is not required for the check
  }
}

const totalBytes = (
  await Promise.all(
    [...expectedFigureFiles, ...expectedHtml, ...expectedFindings, ...expectedSources].map(
      async (file) => {
        try {
          return (await stat(resolve(root, file))).size;
        } catch {
          return 0;
        }
      },
    ),
  )
).reduce((sum, size) => sum + size, 0);
if (totalBytes > 30 * 1024 * 1024)
  problems.push(`notebook artifacts exceed 30 MB (${totalBytes} bytes)`);

for (const warning of warnings) console.warn(`warning: ${warning}`);
if (problems.length) {
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log(
    `notebook artifacts verified: ${manifest.notebooks.length} notebooks, ${expectedFigureFiles.size} figures, ${(totalBytes / 1024 / 1024).toFixed(1)} MB`,
  );
}
