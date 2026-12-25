// Makes the picture and the clip of the README again. Needs ffmpeg, and Chromium for Playwright.
// Usage: node docs/showcase/record.mjs <address of the built app>
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fitFile } from '../../apps/web/src/engine/testing/fit-file.ts';

const { chromium } = createRequire(
  new URL('../../apps/web/package.json', import.meta.url),
)('@playwright/test');

// A made-up run of 40 minutes round a park that does not exist. The start is a point in the middle of nowhere.
const SECONDS = 2400;
const loop = (s) => {
  const a = (2 * Math.PI * s) / SECONDS;
  const r = 900 + 260 * Math.sin(3 * a) + 120 * Math.cos(5 * a);
  return [1.25 * r * Math.cos(a), r * Math.sin(a)];
};
const RUN = {
  name: 'morning-run.fit',
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(
    fitFile({
      seconds: SECONDS,
      place: loop,
      beats: (s) => 152 - 40 * Math.exp(-s / 240) + 5 * Math.sin(s / 170),
      watts: (s) => 125 + 25 * Math.sin(s / 210),
    }),
  ),
};
const button = (page, name) => page.getByRole('button', { name, exact: true });

/** Chooses the run, and waits until its film can start. */
async function choose(page, press) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    press(),
  ]);
  await chooser.setFiles(RUN);
}

async function prepare(page) {
  await choose(page, () => button(page, 'choose a run file').click());
  await button(page, 'keep it').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500); // the dot on the route fades
}

async function play({ page, run, tap }) {
  // Start on the finished sample.
  await button(page, 'skip').click();
  while (!(await button(page, 'play again').count())) {
    await page.waitForTimeout(50);
    await page.clock.runFor(16);
  }
  await run(400);
  await choose(page, () => tap(button(page, 'choose a run file')));
  // The workers need real time, and the clock of the page stands still. So the clip leaves out the wait.
  const wait = page.getByText(/Reading|Shaking/);
  do {
    await page.waitForTimeout(100);
    await page.clock.runFor(16);
  } while (await wait.count());
  await run(12_800);
  await run(700);
  await tap(button(page, 'sunset'));
  await run(900);
  await tap(button(page, 'black paper'));
  await run(1500);
}

const URL_OF_APP = process.argv[2];
if (!URL_OF_APP)
  throw new Error(
    'Give the address of the app, such as http://localhost:4173/',
  );
const HERE = import.meta.dirname;
const FRAME_MS = 80;
const WIDTH = 390;
const HEIGHT = 700;
const made = [];

async function still(browser) {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 760 },
    deviceScaleFactor: 2,
  });
  page.setDefaultTimeout(5000);
  await page.goto(URL_OF_APP);
  await page.evaluate(() => document.fonts.ready);
  await prepare(page);
  const path = join(HERE, 'papermile.png');
  await page.screenshot({ path });
  made.push(path);
  await page.close();
}

async function clip(browser, frames) {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 2,
    colorScheme: 'light',
  });
  page.setDefaultTimeout(5000);
  // The page's clock stands still between pictures, so a slow computer makes the same clip.
  await page.clock.install({ time: new Date('2026-01-01T09:00:00') });
  await page.goto(URL_OF_APP);
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(new Date('2026-01-01T09:01:00'));
  await page.evaluate(() => {
    const finger = document.createElement('div'); // a recording has no finger
    finger.id = 'clip-finger';
    finger.style.cssText =
      'position:fixed;left:0;top:0;width:36px;height:36px;margin:-18px;border-radius:50%;background:rgba(40,40,40,.35);box-shadow:0 0 0 2px rgba(255,255,255,.8);display:none;pointer-events:none;z-index:2147483647';
    document.body.append(finger);
  });

  let count = 0;
  const run = async (ms) => {
    for (let t = 0; t < ms; t += FRAME_MS) {
      await page.clock.runFor(FRAME_MS);
      // The fake clock does not move CSS and element.animate() animations, so move them by hand.
      await page.evaluate((step) => {
        for (const a of document.getAnimations()) {
          if (a.timeline !== document.timeline) continue; // scroll animations have no time
          a.pause();
          const at = (a.currentTime ?? 0) + step;
          if (at >= a.effect.getComputedTiming().endTime) a.finish();
          else a.currentTime = at;
        }
      }, FRAME_MS);
      await page.screenshot({
        path: join(frames, String(count++).padStart(5, '0') + '.png'),
      });
    }
  };

  const finger = async (point) => {
    await page.evaluate((p) => {
      const { style } = document.getElementById('clip-finger');
      style.display = p ? 'block' : 'none';
      if (p) style.transform = `translate(${p.x}px,${p.y}px)`;
    }, point);
    if (point) await page.mouse.move(point.x, point.y);
  };
  const middle = async (locator) => {
    const box = await locator.first().boundingBox();
    if (!box) throw new Error(`Not on the page: ${locator}`);
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    if (point.x < 0 || point.x > WIDTH || point.y < 0 || point.y > HEIGHT)
      throw new Error(`Outside the screen, scroll first: ${locator}`);
    return point;
  };

  const tap = async (locator) => {
    await finger(await middle(locator));
    await run(240);
    await page.mouse.down();
    await run(80);
    await page.mouse.up();
    await run(120);
    await finger(null);
  };
  /** Moves like a hand: slow at both ends. */
  const drag = async (locator, dx, dy, ms = 900) => {
    const from = await middle(locator);
    await finger(from);
    await page.mouse.down();
    await run(160);
    const steps = Math.ceil(ms / FRAME_MS);
    for (let i = 1; i <= steps; i++) {
      const t = (1 - Math.cos((Math.PI * i) / steps)) / 2;
      await finger({ x: from.x + dx * t, y: from.y + dy * t });
      await run(FRAME_MS);
    }
    await run(240);
    await page.mouse.up();
    await finger(null);
  };

  await play({ page, run, tap, drag });
  await page.close();
  const path = join(HERE, 'phone.gif');
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-framerate',
      String(1000 / FRAME_MS),
      '-i',
      join(frames, '%05d.png'),
      '-vf',
      `scale=${WIDTH}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle`,
      path,
    ],
    { stdio: 'inherit' },
  );
  made.push(path);
}

const frames = mkdtempSync(join(tmpdir(), 'readme-clip-'));
const browser = await chromium.launch();
try {
  await still(browser);
  await clip(browser, frames);
} finally {
  await browser.close();
  rmSync(frames, { recursive: true });
}
for (const path of made) console.log(path, statSync(path).size);
