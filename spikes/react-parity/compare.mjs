// Opens an old and a new build in the same browser and compares pictures and speed.
// node spikes/react-parity/compare.mjs <old dist> <new dist> [pictures|pages|speed]
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { fitFile } from '../../apps/web/src/engine/testing/fit-file.ts';

const { chromium } = createRequire(
  new URL('../../apps/web/package.json', import.meta.url),
)('@playwright/test');
const [oldDist, newDist, only] = process.argv.slice(2);
const out = resolve('scratch/parity');
mkdirSync(out, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const serve = (dist) =>
  new Promise((done) => {
    const packed = {};
    const server = createServer((request, answer) => {
      const path = new URL(request.url, 'http://x').pathname;
      try {
        const body = readFileSync(join(dist, path === '/' ? 'index.html' : path));
        const small = /wasm|woff2/.test(path) ? body : (packed[path] ??= gzipSync(body)); // as the real server does
        answer.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html', 'cache-control': 'no-store', ...(small !== body && { 'content-encoding': 'gzip' }) }).end(small);
      } catch {
        answer.writeHead(404).end();
      }
    }).listen(0, () => done({ url: `http://localhost:${server.address().port}/`, close: () => server.close() }));
  });
const servers = { old: await serve(oldDist), new: await serve(newDist) };
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] });
const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
const choose = (page, bytes, name = 'run.fit') => page.locator('input[type=file]').setInputFiles({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(bytes) });
const FILES = {
  normal: fitFile({ seconds: 1500 }),
  'no power': fitFile({ seconds: 1200, power: false }),
  'no GPS, no heart rate': fitFile({ seconds: 900, gps: false, hr: false }),
  long: fitFile({ seconds: 9000 }),
};
const START = Date.UTC(2026, 0, 2);
const SETS = ['sea', 'forest', 'lavender', 'sunset', 'earth', 'mist'];

/** Every picture of one build: name -> PNG. */
async function pictures(url) {
  const shots = {};
  for (const [name, bytes] of Object.entries(only === 'pages' ? {} : FILES)) {
    const page = await browser.newPage({ timezoneId: 'Asia/Bangkok', reducedMotion: 'reduce', acceptDownloads: true });
    await page.goto(url);
    await choose(page, bytes);
    await page.getByRole('button', { name: 'keep it' }).waitFor({ timeout: 90_000 });
    const keep = async (label) => {
      await page.waitForTimeout(700); // the page builds the file before the tap
      const [download] = await Promise.all([page.waitForEvent('download'), click(page, 'keep it')]);
      shots[label] = readFileSync(await download.path());
    };
    await keep(`PNG ${name}`);
    if (name === 'normal') {
      for (const paper of ['white', 'black']) {
        await click(page, `${paper} paper`);
        for (const set of SETS) {
          await click(page, set);
          await keep(`PNG ${set} on ${paper}`);
        }
      }
      await click(page, 'map');
      await keep('PNG map off');
    }
    await page.close();
  }
  for (const [size, viewport] of Object.entries({ phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 800 } })) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 2, timezoneId: 'Asia/Bangkok' });
    await page.clock.install({ time: START });
    await page.goto(url);
    const again = page.getByRole('button', { name: 'play again' });
    // Workers do not follow the fake clock, so give them real time.
    for (let i = 0; i < 200 && !(await again.isVisible()); i++) {
      await page.waitForTimeout(50);
      await page.clock.runFor(500);
    }
    await page.clock.runFor(2000);
    shots[`page ${size}: sample at the end`] = await page.screenshot({ fullPage: true });
    // From here the clock stands still, and a normal click waits for a frame that never comes.
    await page.clock.pauseAt(START + 3_600_000);
    const press = (name) => page.getByRole('button', { name, exact: true }).evaluate((b) => b.click());
    await press('play again');
    await page.clock.runFor(6000);
    shots[`page ${size}: middle of the film`] = await page.screenshot({ fullPage: true });
    await press('black paper');
    await press('sunset');
    await press('map');
    await page.clock.runFor(12_000);
    shots[`page ${size}: other look`] = await page.screenshot({ fullPage: true });
    await choose(page, Buffer.from('hello, this is not a run'));
    await page.getByText('That is not a FIT file.').waitFor({ state: 'attached' });
    await page.clock.runFor(500);
    shots[`page ${size}: a wrong file`] = await page.screenshot({ fullPage: true });
    await page.close();
  }
  return shots;
}

async function difference(page, a, b) {
  return page.evaluate(async ([a, b]) => {
    const pixels = async (data) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = new OffscreenCanvas(image.width, image.height);
      const g = canvas.getContext('2d');
      g.drawImage(image, 0, 0);
      return g.getImageData(0, 0, image.width, image.height);
    };
    const [x, y] = [await pixels(a), await pixels(b)];
    if (x.width !== y.width || x.height !== y.height) return `size ${x.width}x${x.height} and ${y.width}x${y.height}`;
    let n = 0, most = 0;
    for (let i = 0; i < x.data.length; i += 4) {
      const d = Math.max(...[0, 1, 2, 3].map((k) => Math.abs(x.data[i + k] - y.data[i + k])));
      if (d) n++;
      most = Math.max(most, d);
    }
    return n && `${n} pixels (${((n * 400) / x.data.length).toFixed(3)}%), at most ${most} of 255`;
  }, [a.toString('base64'), b.toString('base64')]);
}

const PROBE = () => {
  const mark = (window.marks = { work: [], commits: [] });
  const say = (key) => (mark[key] ??= Math.round(performance.now()));
  const drawImage = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (...a) {
    if (this.canvas.isConnected) say('sheet');
    return drawImage.apply(this, a);
  };
  const uniform1f = WebGLRenderingContext.prototype.uniform1f;
  WebGLRenderingContext.prototype.uniform1f = function (at, p) {
    if (p > 0.004) say('dust');
    if (p > 0.004 && p < 1) mark.moving = true;
    if (p >= 1) mark.moving = false;
    return uniform1f.call(this, at, p);
  };
  const frame = window.requestAnimationFrame;
  window.requestAnimationFrame = (f) => frame((now) => {
    const from = performance.now();
    f(now);
    if (mark.moving) mark.work.push(performance.now() - from);
  });
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject: () => 1, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, onCommitFiberRoot: () => mark.commits.push(mark.moving ? 'moving' : 'still') };
};
const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
async function load(url, whole) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const page = await context.newPage();
  await page.addInitScript(PROBE);
  const session = await context.newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 1.25e6, uploadThroughput: 6e5 });
  await page.goto(url);
  await page.waitForFunction(() => window.marks.dust, null, { timeout: 30_000 });
  if (whole) await page.getByRole('button', { name: 'play again' }).waitFor({ timeout: 40_000 });
  const marks = await page.evaluate(() => ({ ...window.marks, painted: Math.round(performance.getEntriesByName('first-contentful-paint')[0].startTime) }));
  await context.close();
  return marks;
}

if (only !== 'speed') {
  const page = await browser.newPage();
  // Old against old first: any difference there is noise of the method.
  const [a, b, c] = await Promise.all([servers.old, servers.old, servers.new].map(({ url }) => pictures(url)));
  let bad = 0;
  for (const name of Object.keys(a)) {
    const noise = await difference(page, a[name], b[name]);
    const found = await difference(page, a[name], c[name]);
    if (found) {
      bad++;
      const file = name.replace(/\W+/g, '-');
      writeFileSync(join(out, `${file}-old.png`), a[name]);
      writeFileSync(join(out, `${file}-new.png`), c[name]);
    }
    console.log(`${found ? 'DIFFERENT' : 'same     '} ${name}${found ? `: ${found}` : ''}${noise ? ` (old against old: ${noise})` : ''}`);
  }
  console.log(`${Object.keys(a).length - bad} of ${Object.keys(a).length} pictures are the same`);
}
if (!only || only === 'speed') {
  const rows = { old: [], new: [] };
  for (let i = 0; i < 10; i++) for (const name of ['old', 'new']) rows[name].push(await load(servers[name].url));
  for (const name of ['old', 'new']) {
    const film = await load(servers[name].url, true);
    const work = film.work.sort((a, b) => a - b);
    console.log(name, { painted: median(rows[name].map((r) => r.painted)), sheet: median(rows[name].map((r) => r.sheet)), dust: median(rows[name].map((r) => r.dust)) },
      `work for a frame p95 ${work[Math.floor(work.length * 0.95)].toFixed(2)} ms, max ${work.at(-1).toFixed(1)} ms, ${work.length} frames; React commits: ${film.commits.length}, while dust moves: ${film.commits.filter((c) => c === 'moving').length}`);
  }
}
await browser.close();
for (const server of Object.values(servers)) server.close();
