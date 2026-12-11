import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const root = resolve(new URL('..', import.meta.url).pathname);
const port = 4174;
const debugPort = 9334;
const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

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

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    this.events = [];
    socket.onmessage = (event) => {
      const message = JSON.parse(event.data);
      if (message.id) this.pending.get(message.id)?.(message);
      else this.events.push(message);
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
    });
    if (response.result?.exceptionDetails) {
      throw new Error(response.result.exceptionDetails.text ?? 'evaluate failed');
    }
    return response.result?.result?.value;
  }
}

async function waitFor(cdp, expression, label, tries = 400) {
  for (let index = 0; index < tries; index++) {
    if (await cdp.evaluate(expression)) return;
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function clickText(cdp, text) {
  const result = await cdp.evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((candidate) =>
      candidate.textContent.trim().includes(${JSON.stringify(text)}),
    );
    if (!button) return 'missing';
    button.click();
    return 'clicked';
  })()`);
  if (result !== 'clicked') throw new Error(`Button not found: ${text}`);
}

async function setSeatCount(cdp, count) {
  const result = await cdp.evaluate(`(() => {
    const field = [...document.querySelectorAll('.sim-setup .field')].find((candidate) =>
      candidate.textContent.trim().startsWith('Seats'),
    );
    const input = field?.querySelector('input');
    if (!input) return 'missing';
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '${count}');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  })()`);
  if (result !== 'ok') throw new Error('Seat count input not found');
}

async function setSeed(cdp, seed) {
  const result = await cdp.evaluate(`(() => {
    const field = [...document.querySelectorAll('.sim-setup .field')].find((candidate) =>
      candidate.textContent.trim().startsWith('Seed'),
    );
    const input = field?.querySelector('input[type="number"]');
    if (!input) return 'missing';
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '${seed}');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  })()`);
  if (result !== 'ok') throw new Error('Seed input not found');
}

async function setVariant(cdp, variant) {
  const result = await cdp.evaluate(`(() => {
    const select = document.querySelector('.sim-setup select');
    if (!select) return 'missing';
    select.value = ${JSON.stringify(variant)};
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  })()`);
  if (result !== 'ok') throw new Error('Game select not found');
}

async function setFastSpeed(cdp) {
  await cdp.evaluate(`(() => {
    const select = document.querySelector('select[aria-label="Opponent action speed"]');
    if (!select) return 'missing';
    select.value = '150';
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  })()`);
}

async function setAutoPlay(cdp, value) {
  const pressed = await cdp.evaluate(`(() => {
    const button = [...document.querySelectorAll('button')].find((candidate) =>
      candidate.textContent.includes('Auto-play hero'),
    );
    return button?.getAttribute('aria-pressed');
  })()`);
  if ((pressed === 'true') !== value) {
    await clickText(cdp, 'Auto-play hero');
  }
}

async function setSeatStacks(cdp, stacks) {
  const result = await cdp.evaluate(`(() => {
    const rows = [...document.querySelectorAll('.sim-seat-config-row')].filter((row) =>
      row.querySelectorAll('input').length >= 2,
    );
    if (rows.length < ${stacks.length}) return 'missing';
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    ${JSON.stringify(stacks)}.forEach((stack, index) => {
      const input = rows[index].querySelectorAll('input')[1];
      setter.call(input, String(stack));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    return 'ok';
  })()`);
  if (result !== 'ok') throw new Error('Seat stack inputs not found');
}

async function startHand(cdp, first) {
  await clickText(cdp, first ? 'Deal first hand' : 'Start new session');
  await waitFor(
    cdp,
    `document.querySelector('main')?.dataset.simPhase && document.querySelector('main')?.dataset.simPhase !== 'setup'`,
    'dealt hand',
  );
  await setFastSpeed(cdp);
  await setAutoPlay(cdp, true);
  await waitFor(
    cdp,
    `document.querySelector('main')?.dataset.simPhase === 'complete' && !!document.querySelector('.sim-result')`,
    'completed hand',
  );
}

async function review(cdp, reveal) {
  await clickText(cdp, reveal ? 'Review revealed' : 'Review hidden');
  await waitFor(
    cdp,
    `document.querySelector('main')?.dataset.appMode === 'analyzer' && document.querySelector('main')?.dataset.loadedExample?.startsWith('sim-')`,
    'simulator review',
  );
  await waitFor(
    cdp,
    `document.querySelector('.sim-review-banner')?.dataset.reviewReveal === '${reveal}'`,
    'review reveal state',
  );
}

async function main() {
  const index = await readFile(resolve(root, 'dist/index.html')).catch(() => null);
  if (!index) throw new Error('Run `npm run build` before the simulator smoke test.');

  const userDataDir = await mkdtemp(join(tmpdir(), 'poker-sim-smoke-'));
  const chrome = spawn(
    process.env.CHROME_BIN ?? '/snap/bin/chromium',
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
  const server = await preview({
    root,
    preview: { host: '127.0.0.1', port, strictPort: true },
    logLevel: 'error',
  });

  let ws;
  try {
    await waitForUrl(`http://127.0.0.1:${port}/`);
    await waitForUrl(`http://127.0.0.1:${debugPort}/json/version`);
    const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((response) =>
      response.json(),
    );
    const page = targets.find((target) => target.type === 'page');
    if (!page) throw new Error('Chromium did not open a page target');

    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolveOpen) => (ws.onopen = resolveOpen));
    const cdp = new Cdp(ws);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${port}/?mode=sim` });
    await waitFor(
      cdp,
      `document.querySelector('main')?.dataset.appMode === 'simulator'`,
      'simulator mode',
    );
    await waitFor(cdp, `document.body.innerText.includes('Simulator setup')`, 'setup panel');

    await setSeatCount(cdp, 3);
    await startHand(cdp, true);
    await review(cdp, false);
    const hidden = await cdp.evaluate(`(() => ({
      reveal: document.querySelector('.sim-review-banner')?.dataset.reviewReveal,
      cards: document.querySelectorAll('.analyzer-seat-hand .card').length,
      actions: document.querySelectorAll('.timeline-row').length,
    }))()`);
    if (hidden.reveal !== 'false') throw new Error('Hidden review showed revealed cards');
    if (hidden.cards !== 0) throw new Error('Hidden review rendered revealed cards');
    if (!(hidden.actions > 0)) throw new Error('Review loaded no actions');
    await clickText(cdp, 'Reveal opponents');
    await waitFor(
      cdp,
      `document.querySelector('.sim-review-banner')?.dataset.reviewReveal === 'true'`,
      'revealed review',
    );
    const revealedCards = await cdp.evaluate(
      `document.querySelectorAll('.analyzer-seat-hand .card').length`,
    );
    if (!(revealedCards > 0)) throw new Error('Revealed review rendered no cards');

    await clickText(cdp, 'Back to simulator');
    await waitFor(
      cdp,
      `document.querySelector('main')?.dataset.appMode === 'simulator'`,
      'back to simulator',
    );
    await clickText(cdp, 'New session');
    await sleep(250);
    await setSeatCount(cdp, 2);
    await sleep(250);
    await setVariant(cdp, 'five-card-draw');
    await sleep(250);
    await setSeatStacks(cdp, [20, 20]);
    await setSeed(cdp, 1);
    await sleep(250);
    await startHand(cdp, false);
    await review(cdp, false);
    const draw = await cdp.evaluate(`(() => ({
      reveal: document.querySelector('.sim-review-banner')?.dataset.reviewReveal,
      actions: document.querySelectorAll('.timeline-row').length,
      drawRows: [...document.querySelectorAll('.timeline-row')].filter((row) =>
        row.innerText.includes('Draw') || row.innerText.includes('Stand pat'),
      ).length,
    }))()`);
    if (draw.reveal !== 'false') throw new Error('Draw review reveal state is wrong');
    if (draw.drawRows < 1) throw new Error('Draw review has no draw actions');

    await clickText(cdp, 'Back to simulator');
    await waitFor(
      cdp,
      `document.querySelector('main')?.dataset.appMode === 'simulator'`,
      'back after draw',
    );
    await clickText(cdp, 'History');
    const historyRows = await cdp.evaluate(`document.querySelectorAll('.sim-history-row').length`);
    if (historyRows < 2) throw new Error(`Expected two saved hands, got ${historyRows}`);

    const errors = cdp.events
      .filter(
        (event) =>
          event.method === 'Runtime.exceptionThrown' ||
          (event.method === 'Log.entryAdded' && event.params.entry.level === 'error'),
      )
      .map((event) => JSON.stringify(event.params).slice(0, 400));
    if (errors.length > 0) throw new Error(`Console errors: ${errors.join(' | ')}`);
    console.log(
      `simulator smoke passed: hidden review ${hidden.actions} actions, ${revealedCards} revealed cards, ${draw.drawRows} draw actions, ${historyRows} history rows`,
    );
  } finally {
    ws?.close();
    await server.close();
    chrome.kill('SIGTERM');
    await rm(userDataDir, { recursive: true, force: true }).catch(() => {});
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
