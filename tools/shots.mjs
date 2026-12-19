// Screenshots of the running site at chosen scroll positions.
//   node tools/shots.mjs [--url=...] [--out=shots] [--sizes=1440x900,390x844] [--only=hero,long] [--wait=900]
// Each shot names a room (element id) and a progress 0..1 through its pinned track.

import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates =
    process.platform === 'win32'
      ? [
          'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
          'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        ]
      : process.platform === 'darwin'
        ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
        : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  const found = candidates.find((p) => existsSync(p));
  if (!found) throw new Error('Chrome/Chromium not found. Set CHROME_PATH environment variable.');
  return found;
}

const arg = (k, d) => {
  const a = process.argv.find((x) => x.startsWith(`--${k}=`));
  return a ? a.slice(k.length + 3) : d;
};

const URL = arg('url', 'http://127.0.0.1:5173/');
const OUT = arg('out', 'shots');
const ONLY = arg('only', '');
const WAIT = Number(arg('wait', '900'));
const SIZES = arg('sizes', '1440x900,390x844')
  .split(',')
  .map((s) => s.split('x').map(Number));

const DESKTOP = [
  ['hero-0', 'threshold', 0],
  ['hero-1', 'threshold', 0.42],
  ['hero-2', 'threshold', 0.8],
  ['thesis', 'first-room', 0.3],
  ['thesis-b', 'first-room', 1],
  ['house-0', 'house', 0],
  ['house-1', 'house', 0.34],
  ['house-2', 'house', 0.67],
  ['house-3', 'house', 1],
  ['window', 'window', 0.3],
  ['window-0', 'window', 0.04],
  ['window-1', 'window', 0.3],
  ['window-2', 'window', 0.6],
  ['window-3', 'window', 0.878],
  ['window-4', 'window', 1],
  ['index', 'index-cards', 0.35],
  ['pal-0', 'palimpsest', 0.05],
  ['pal-1', 'palimpsest', 0.5],
  ['pal-2', 'palimpsest', 1],
  ['rooms-0', 'rooms', 0],
  ['rooms-1', 'rooms', 0.3],
  ['rooms-2', 'rooms', 0.6],
  ['rooms-3', 'rooms', 1],
  ['long-0', 'long-room', 0],
  ['long-1', 'long-room', 0.3],
  ['long-2', 'long-room', 0.62],
  ['long-3', 'long-room', 0.97],
  ['white', 'white-room', 0.25],
  ['exit', 'exit', 0],
];
const MOBILE = [
  ['hero-0', 'threshold', 0],
  ['hero-1', 'threshold', 0.5],
  ['thesis', 'first-room', 0.15],
  ['house-1', 'house', 0.5],
  ['window', 'window', 0.3],
  ['index', 'index-cards', 0.3],
  ['pal-1', 'palimpsest', 0.5],
  ['rooms-1', 'rooms', 0.3],
  ['long-1', 'long-room', 0.3],
  ['white', 'white-room', 0.2],
  ['exit', 'exit', 0],
];

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: 'new',
  args: ['--hide-scrollbars', '--force-color-profile=srgb'],
});

let failed = false;
for (const [w, h] of SIZES) {
  const mobile = w < 700;
  const dir = path.join(OUT, `${w}x${h}`);
  await mkdir(dir, { recursive: true });
  const page = await browser.newPage();
  await page.setViewport({ width: w, height: h, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(`[${w}] console.${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => {
    failed = true;
    console.log(`[${w}] PAGE ERROR: ${e.message}`);
  });
  page.on('requestfailed', (r) => console.log(`[${w}] request failed: ${r.url()}`));
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 60000 });
  await new Promise((r) => setTimeout(r, 1200));

  const list = (mobile ? MOBILE : DESKTOP).filter(([name]) => !ONLY || ONLY.split(',').some((o) => name.startsWith(o)));
  for (const [name, room, p] of list) {
    const y = await page.evaluate(
      (id, prog) => {
        const el = document.getElementById(id);
        if (!el) return -1;
        const t = el.querySelector('.track') || el;
        const r = t.getBoundingClientRect();
        return r.top + window.scrollY + Math.max(0, r.height - window.innerHeight) * prog;
      },
      room,
      p,
    );
    if (y < 0) {
      console.log(`[${w}] missing #${room}`);
      continue;
    }
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await new Promise((r) => setTimeout(r, WAIT));
    await page.screenshot({ path: path.join(dir, `${name}.jpg`), type: 'jpeg', quality: 80 });
    console.log(`[${w}] ${name} @ ${Math.round(y)}`);
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
