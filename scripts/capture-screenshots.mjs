import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { preview } from 'vite';

const root = resolve(new URL('..', import.meta.url).pathname);
const outDir = resolve(root, 'book/src/images/app');
const port = 4173;
const debugPort = 9333;

const SHOTS = [
  {
    file: '01-hand-setup.png',
    example: 'holdem-aa-vs-kk',
    tab: 'range',
    setup: '1',
    caption: 'Hand setup and the Book button',
  },
  {
    file: '02-seat-strip.png',
    example: 'holdem-aa-vs-kk',
    tab: 'range',
    setup: '0',
    caption: 'Seat strip, positions, and ranges',
  },
  {
    file: '03-range-tab.png',
    example: 'holdem-turn-semi-bluff',
    tab: 'range',
    setup: '0',
    caption: 'Hold’em range grid after the turn check',
  },
  {
    file: '04-composition-tab.png',
    example: 'holdem-turn-semi-bluff',
    tab: 'composition',
    setup: '0',
    caption: 'Bucket composition before and after an action',
  },
  {
    file: '05-profile-tab.png',
    example: 'holdem-turn-semi-bluff',
    tab: 'policy',
    setup: '0',
    caption: 'Profile frequencies, the trust slider, and the live response chart',
  },
  {
    file: '06-equity-tab.png',
    example: 'holdem-sidepot-river-seven',
    tab: 'equity',
    setup: '0',
    run: 'equity',
    caption: 'Equity and side-pot results after a run',
  },
  {
    file: '07-ev-tab.png',
    example: 'holdem-turn-semi-bluff',
    tab: 'ev',
    setup: '0',
    run: 'ev',
    caption: 'EV candidates, fold equity, and required equity after a run',
  },
  {
    file: '08-pots-tab.png',
    example: 'holdem-sidepot-river-seven',
    tab: 'pots',
    setup: '0',
    caption: 'Main pot, side pot, and uncalled returns',
  },
  {
    file: '09-coverage-tab.png',
    example: 'holdem-turn-semi-bluff',
    tab: 'coverage',
    setup: '0',
    caption: 'Coverage: how the range connects with the next card',
  },
];

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

async function waitFor(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      // Server not ready yet.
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

async function waitForExpression(cdp, expression, label, tries = 80) {
  for (let i = 0; i < tries; i++) {
    if (await cdp.evaluate(expression)) return;
    await sleep(150);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function main() {
  const index = await readFile(resolve(root, 'dist/index.html')).catch(() => null);
  if (!index) throw new Error('Run `npm run build:all` before capturing screenshots.');

  await mkdir(outDir, { recursive: true });
  const userDataDir = await mkdtemp(join(tmpdir(), 'poker-shots-'));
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

  const previewServer = await preview({
    root,
    preview: { host: '127.0.0.1', port, strictPort: true },
    logLevel: 'error',
  });

  let ws;
  try {
    await waitFor(`http://127.0.0.1:${port}/`);
    await waitFor(`http://127.0.0.1:${debugPort}/json/version`);
    const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then((r) => r.json());
    const page = targets.find((target) => target.type === 'page');
    if (!page) throw new Error('No Chromium page target.');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolveOpen, rejectOpen) => {
      ws.onopen = resolveOpen;
      ws.onerror = rejectOpen;
    });
    const cdp = new Cdp(ws);
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 1000,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: 'dark' }],
    });
    // Pin the committed screenshots to Midnight regardless of the capture machine's OS theme.
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', {
      source: `try { localStorage.setItem('poker.theme.v1', 'midnight'); } catch (error) {}`,
    });

    const manifest = {
      capturedAt: new Date().toISOString(),
      appTree: null,
      dirty: false,
      viewport: { width: 1440, height: 1000, deviceScaleFactor: 2 },
      userAgent: null,
      shots: [],
    };
    try {
      manifest.appTree = execFileSync('git', ['rev-parse', 'HEAD:src'], {
        cwd: root,
        encoding: 'utf8',
      }).trim();
      manifest.dirty =
        execFileSync('git', ['status', '--porcelain', '--', 'src'], {
          cwd: root,
          encoding: 'utf8',
        }).trim().length > 0;
    } catch {
      // Git metadata is optional.
    }

    for (const shot of SHOTS) {
      const url = `http://127.0.0.1:${port}/?example=${encodeURIComponent(shot.example)}&tab=${shot.tab}&setup=${shot.setup}`;
      await cdp.send('Page.navigate', { url });
      await waitForExpression(
        cdp,
        `document.querySelector('main')?.dataset.loadedExample === ${JSON.stringify(shot.example)}`,
        `${shot.example} to load`,
      );
      await cdp.evaluate(`document.fonts.ready.then(() => true)`);
      await sleep(350);
      if (shot.run) {
        const label = shot.run === 'equity' ? 'Run equity' : 'Run EV';
        const clicked = await cdp.evaluate(
          `(() => { const b = [...document.querySelectorAll('button')].find((button) => button.textContent.trim() === ${JSON.stringify(label)}); if (!b) return 'missing'; if (b.disabled) return 'disabled'; b.click(); return 'clicked'; })()`,
        );
        if (clicked !== 'clicked') throw new Error(`${label} was ${clicked} for ${shot.file}`);
        await waitForExpression(
          cdp,
          `document.querySelectorAll('table.data-table tbody tr').length >= 2`,
          `${shot.file} results`,
          240,
        );
        await sleep(350);
      }
      await cdp.evaluate(`(() => {
        const style = document.createElement('style');
        style.textContent = '* { animation: none !important; transition: none !important; }';
        document.head.appendChild(style);
      })()`);
      await sleep(100);
      const result = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const bytes = Buffer.from(result.result.data, 'base64');
      const target = join(outDir, shot.file);
      await writeFile(target, bytes);
      const width = bytes.readUInt32BE(16);
      const height = bytes.readUInt32BE(20);
      manifest.shots.push({
        file: shot.file,
        example: shot.example,
        tab: shot.tab,
        setup: shot.setup,
        caption: shot.caption,
        width,
        height,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      });
      console.log(`captured ${shot.file} (${width}×${height})`);
    }

    manifest.userAgent = await cdp.evaluate('navigator.userAgent');
    await writeFile(join(outDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    console.log('wrote book/src/images/app/manifest.json');
  } finally {
    ws?.close();
    chrome.kill('SIGTERM');
    await new Promise((resolveClose) => previewServer.httpServer.close(resolveClose));
    await rm(userDataDir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
