import { access, readFile, readdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname);
const problems = [];
const bookBase = 'https://patrickmockridge.github.io/poker-range-analyzer/book/';

async function files() {
  const docs = (await readdir(resolve(root, 'docs')))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `docs/${name}`);
  return ['README.md', ...docs];
}

function resolveRelative(from, target) {
  const clean = target.split('#')[0].split('?')[0];
  if (!clean || clean.startsWith('http') || clean.startsWith('mailto:')) return null;
  return resolve(root, dirname(from), clean);
}

for (const file of await files()) {
  const text = await readFile(resolve(root, file), 'utf8');
  for (const match of text.matchAll(
    /https:\/\/patrickmockridge\.github\.io\/poker-range-analyzer\/book\/([^)\s"']+)/g,
  )) {
    const path = decodeURIComponent(match[1]).replace(/^\/+/, '');
    if (!path.endsWith('.html')) continue;
    const source = path.replace(/\.html$/, '.md');
    try {
      await access(resolve(root, 'book/src', source));
    } catch {
      problems.push(`${file}: book link ${match[0]} has no source book/src/${source}`);
    }
  }
  for (const match of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = resolveRelative(file, match[1]);
    if (!target) continue;
    try {
      await access(target);
    } catch {
      problems.push(`${file}: relative link ${match[1]} does not resolve`);
    }
  }
  for (const match of text.matchAll(/<img[^>]+src="([^"]+)"/g)) {
    const target = resolveRelative(file, match[1]);
    if (!target) continue;
    try {
      await access(target);
    } catch {
      problems.push(`${file}: image ${match[1]} does not resolve`);
    }
  }
}

if (problems.length > 0) {
  console.error('Documentation link check failed:');
  for (const problem of problems) console.error(`- ${problem}`);
  process.exitCode = 1;
} else {
  console.log('Documentation links passed.');
}
