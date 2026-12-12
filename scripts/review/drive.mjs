#!/usr/bin/env node
/**
 * Headless evidence driver for the multi-audience review.
 *
 * Design: one Chromium process per invocation, a unique debug port and user-data directory,
 * and a small action language for reviewers. It never starts a server; reviewers point it at
 * the shared preview build.
 *
 * Usage:
 *   node scripts/review/drive.mjs --url URL [--out-dir DIR] [--viewport desktop|mobile]
 *     [--throttle] [--no-js] [--steps JSON | --steps-file FILE]
 *     [--screenshot FILE] [--ax] [--dom SELECTOR] [--text]
 *
 * Steps are a JSON array of actions:
 *   { "click": "Button text" }
 *   { "clickSelector": "css" }
 *   { "fill": "css", "value": "text" }
 *   { "focus": "css" }
 *   { "press": "Enter" }
 *   { "waitFor": "js expression" }
 *   { "wait": 500 }
 *   { "eval": "js expression" }
 */

import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(new URL('../..', import.meta.url).pathname);
const chromeBin = process.env.CHROME_BIN ?? '/snap/bin/chromium';
const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

function arg(name, fallback = null) {
  const index = process.argv.indexOf(name);
  if (index < 0) return fallback;
  const value = process.argv[index + 1];
  if (!value || value.startsWith('--')) return true;
  return value;
}

function has(name) {
  return process.argv.includes(name);
}

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id) this.pending.get(message.id)?.(message);
    };
  }

  send(method, params = {}) {
    return new Promise((resolveSend) => {
      const id = ++this.nextId;
      this.pending.set(id, resolveSend);
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const response = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
      userGesture: true,
    });
    if (response.result?.exceptionDetails) {
      throw new Error(response.result.exceptionDetails.text ?? 'evaluate failed');
    }
    return response.result?.result?.value;
  }
}

async function waitForUrl(url, tries = 80) {
  for (let index = 0; index < tries; index++) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      // Not ready yet.
    }
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function waitFor(cdp, expression, label, tries = 100) {
  for (let index = 0; index < tries; index++) {
    if (await cdp.evaluate(expression)) return;
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function uniquePort() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const port = 9400 + Math.floor(Math.random() * 500);
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) continue;
    } catch {
      return port;
    }
  }
  throw new Error('Could not find a free Chromium debug port');
}

async function applyStep(cdp, step) {
  if (step.click !== undefined) {
    const text = String(step.click);
    const result = await cdp.evaluate(`(() => {
      const candidates = [...document.querySelectorAll('button, a, [role="button"], summary')];
      const target = candidates.find((candidate) => candidate.textContent.trim().includes(${JSON.stringify(text)}));
      if (!target) return 'missing';
      target.click();
      return target.textContent.trim().slice(0, 120);
    })()`);
    if (result === 'missing') throw new Error(`Click target not found: ${text}`);
    console.log(`clicked: ${result}`);
    return;
  }
  if (step.clickSelector !== undefined) {
    const selector = String(step.clickSelector);
    const result = await cdp.evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target) return 'missing';
      target.click();
      return target.textContent.trim().slice(0, 120) || target.tagName;
    })()`);
    if (result === 'missing') throw new Error(`Click selector not found: ${selector}`);
    console.log(`clicked: ${result}`);
    return;
  }
  if (step.fill !== undefined) {
    const selector = String(step.fill);
    const value = String(step.value ?? '');
    const result = await cdp.evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target) return 'missing';
      const proto = target instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) setter.call(target, ${JSON.stringify(value)});
      else target.value = ${JSON.stringify(value)};
      target.dispatchEvent(new Event('input', { bubbles: true }));
      target.dispatchEvent(new Event('change', { bubbles: true }));
      return 'filled';
    })()`);
    if (result === 'missing') throw new Error(`Fill target not found: ${selector}`);
    console.log(`filled: ${selector}`);
    return;
  }
  if (step.focus !== undefined) {
    const selector = String(step.focus);
    const result = await cdp.evaluate(`(() => {
      const target = document.querySelector(${JSON.stringify(selector)});
      if (!target) return 'missing';
      target.focus();
      return 'focused';
    })()`);
    if (result === 'missing') throw new Error(`Focus target not found: ${selector}`);
    console.log(`focused: ${selector}`);
    return;
  }
  if (step.press !== undefined) {
    const key = String(step.press);
    await cdp.evaluate(`(() => {
      const target = document.activeElement ?? document.body;
      for (const type of ['keydown', 'keypress', 'keyup']) {
        target.dispatchEvent(new KeyboardEvent(type, { key: ${JSON.stringify(key)}, bubbles: true }));
      }
      return true;
    })()`);
    console.log(`pressed: ${key}`);
    return;
  }
  if (step.waitFor !== undefined) {
    await waitFor(cdp, String(step.waitFor), String(step.waitFor));
    console.log(`waited for: ${step.waitFor}`);
    return;
  }
  if (step.wait !== undefined) {
    await sleep(Number(step.wait));
    return;
  }
  if (step.eval !== undefined) {
    const result = await cdp.evaluate(String(step.eval));
    console.log(`eval: ${JSON.stringify(result)?.slice(0, 400)}`);
    return;
  }
  throw new Error(`Unknown step: ${JSON.stringify(step)}`);
}

async function main() {
  const url = arg('--url');
  if (!url || url === true) throw new Error('--url is required');
  const outDir = resolve(
    String(arg('--out-dir', join(root, 'docs/reviews/artifacts/2026-12/tmp'))),
  );
  const viewportName = String(arg('--viewport', 'desktop'));
  const viewport =
    viewportName === 'mobile'
      ? { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }
      : { width: 1440, height: 1000, deviceScaleFactor: 2, mobile: false };
  const stepsArg = arg('--steps');
  const stepsFile = arg('--steps-file');
  let steps = [];
  if (stepsFile && stepsFile !== true)
    steps = JSON.parse(await readFile(String(stepsFile), 'utf8'));
  else if (stepsArg && stepsArg !== true) steps = JSON.parse(String(stepsArg));

  await mkdir(outDir, { recursive: true });
  const userDataDir = await mkdtemp(join(tmpdir(), 'poker-review-'));
  const debugPort = await uniquePort();
  const chrome = spawn(
    chromeBin,
    [
      '--headless=new',
      `--remote-debugging-port=${debugPort}`,
      '--no-sandbox',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ],
    { stdio: 'ignore' },
  );

  let socket;
  try {
    await waitForUrl(`http://127.0.0.1:${debugPort}/json/version`);
    const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((response) =>
      response.json(),
    );
    const page = targets.find((target) => target.type === 'page');
    if (!page) throw new Error('Chromium did not open a page target');
    socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolveOpen, rejectOpen) => {
      socket.onopen = resolveOpen;
      socket.onerror = rejectOpen;
    });
    const cdp = new Cdp(socket);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', viewport);
    if (has('--throttle')) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 400,
        downloadThroughput: (50 * 1024) / 8,
        uploadThroughput: (50 * 1024) / 8,
        connectionType: 'cellular3g',
      });
    }
    if (has('--no-js')) {
      await cdp.send('Emulation.setScriptExecutionDisabled', { value: true });
    }

    await cdp.send('Page.navigate', { url: String(url) });
    await waitFor(cdp, `document.readyState === 'complete'`, 'page load');
    if (!has('--no-js') && String(url).includes('127.0.0.1:4173')) {
      await waitFor(
        cdp,
        `document.querySelector('main') !== null`,
        'app or book main element',
        120,
      );
      await sleep(400);
    }

    for (const step of steps) await applyStep(cdp, step);

    if (has('--text')) {
      const text = await cdp.evaluate(`document.body.innerText`);
      console.log('\n--- TEXT ---');
      console.log(String(text).slice(0, 8000));
    }

    const controls = await cdp.evaluate(`(() => {
      const rows = [...document.querySelectorAll('[data-control-id], [data-output-id]')].map((el) => ({
        id: el.getAttribute('data-control-id') || el.getAttribute('data-output-id'),
        tag: el.tagName.toLowerCase(),
        text: (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 100),
      }));
      const counts = new Map();
      for (const row of rows) {
        const key = row.id + '|' + row.tag;
        const current = counts.get(key) ?? { ...row, count: 0 };
        current.count++;
        counts.set(key, current);
      }
      return [...counts.values()].sort((a, b) => a.id.localeCompare(b.id));
    })()`);
    console.log('\n--- CONTROLS ---');
    for (const row of controls ?? [])
      console.log(`${row.id}  <${row.tag}>  x${row.count}  ${row.text}`);

    if (has('--ax')) {
      await cdp.send('Accessibility.enable');
      const tree = await cdp.send('Accessibility.getFullAXTree', {});
      const interesting = new Set([
        'button',
        'link',
        'heading',
        'textbox',
        'slider',
        'combobox',
        'checkbox',
        'radio',
        'tab',
        'listbox',
        'option',
        'img',
        'alert',
        'status',
        'region',
        'navigation',
        'main',
        'form',
        'fieldset',
      ]);
      console.log('\n--- ACCESSIBILITY ---');
      let shown = 0;
      for (const node of tree.result?.nodes ?? []) {
        if (node.ignored) continue;
        const role = node.role?.value;
        const name = node.name?.value;
        const value = node.value?.value;
        if (!role || (!interesting.has(role) && !name)) continue;
        if (!name && !value && role !== 'main' && role !== 'navigation') continue;
        console.log(`${role}: ${name ?? ''}${value !== undefined ? ` = ${value}` : ''}`);
        if (++shown >= 250) break;
      }
    }

    if (has('--dom')) {
      const selector = String(arg('--dom'));
      const html = await cdp.evaluate(
        `document.querySelector(${JSON.stringify(selector)})?.outerHTML ?? 'missing'`,
      );
      console.log('\n--- DOM ---');
      console.log(String(html).slice(0, 8000));
    }

    if (has('--screenshot')) {
      const file = String(arg('--screenshot'));
      const result = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const bytes = Buffer.from(result.result.data, 'base64');
      const target = join(outDir, file);
      await writeFile(target, bytes);
      console.log(`\n--- SCREENSHOT ---\n${target}`);
    }
  } finally {
    socket?.close();
    chrome.kill('SIGTERM');
    await sleep(200);
    await rm(userDataDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
