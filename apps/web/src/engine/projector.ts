// Runs the film on two canvases: the card with its text below, and the dust on top.
import { drawCard, drawSheet, END, FULL, shareAt, VIEW } from './card.ts';
import { PARTS } from './constants.ts';
import { createDust, type Dust } from './dust.ts';
import type { PaperName } from './palette.ts';
import { drawPicture, keepFile } from './picture.ts';
import { loadSample } from './sample.ts';
import { createShaker, share, strength } from './shake.ts';
import type { CardData, FilmState, Look, Notice, Run } from './types.ts';

export type Projector = ReturnType<typeof project>;

/** What is on the sheet now. */
interface Showing {
  source: 'sample' | 'file';
  card: CardData;
  /** When each part of the physics arrived. */
  arrived: number[];
}

export function project(
  stage: HTMLCanvasElement,
  dustCanvas: HTMLCanvasElement,
  firstLook: Look,
  publish: (change: Partial<FilmState>) => void,
) {
  const g = stage.getContext('2d')!;
  const shaker = createShaker();
  const life = new AbortController();
  const { signal } = life;
  const grainOf: Partial<Record<PaperName, HTMLCanvasElement>> = {};

  let look = firstLook;
  let dust: Dust | null = null;
  let showing: Showing | null = null;
  let notice: Notice | null = null;
  let hasFont = false;
  let sheet: { key: string; canvas: HTMLCanvasElement } | null = null;

  // The clock.
  let T = 0;
  let last = performance.now();
  let frame = 0;
  let held = false;
  let failed = false;
  let noPaint = false; // the paint worker is gone, so no file can be shown
  let toEnd = false;
  let flowing = false; // the physics is far enough ahead to start

  // The file for "keep it". It is ready before the tap, because phones allow sharing only right after a tap.
  let picture: File | null = null;
  let pictureTimer = 0;
  let pictureNumber = 0;

  let openNumber = 0;

  function say(next: Notice | null) {
    const same =
      next?.code === notice?.code &&
      (next?.code !== 'shaking' ||
        next.ready === (notice as typeof next).ready);
    if (same && next?.code !== 'file-problem') return;
    notice = next;
    publish({ notice });
  }

  function report() {
    const done = T >= FULL;
    publish({
      source: showing?.source ?? 'none',
      phase: done ? 'done' : held ? 'held' : 'playing',
      hasRoute: !showing || showing.card.route.length > 0,
      canKeep: done && showing?.source === 'file' && !dust?.isLost,
    });
  }

  function draw() {
    const grain = dust?.hasPaper
      ? (grainOf[look.paper] ??= dust.blank(look.paper))
      : null;
    const key = [look.paper, stage.width, grain !== null].join();
    if (sheet?.key !== key)
      sheet = { key, canvas: drawSheet(stage.width, grain, look.paper) };
    drawCard(
      g,
      T,
      sheet.canvas,
      hasFont && showing ? showing.card : null,
      look,
    );
    if (grain) dust?.show(shareAt(T), look);
    report();
  }

  function resize() {
    const width = Math.round(
      stage.clientWidth * Math.min(2, devicePixelRatio || 1),
    );
    stage.width = width;
    stage.height = Math.round((width * VIEW.height) / VIEW.width);
    draw();
  }

  /** Starts the film only when the physics will stay ahead of it, so it does not stop in the middle. */
  function canFlow({ arrived }: Showing, ready: number, now: number) {
    if (ready === PARTS) return true;
    const times = arrived.filter(Boolean);
    if (ready < 3 || times.length < 6) return false;
    const each = (now - Math.min(...times)) / (times.length - 1);
    return (PARTS - times.length) * each < 8000;
  }

  function advance(film: Showing, now: number, dt: number) {
    const ready = dust?.ready ?? 0;
    flowing ||= canFlow(film, ready, now);
    let next = T;
    if (flowing && !toEnd) next = Math.min(END, T + dt);
    else if (flowing && ready === PARTS) next = END;
    if (next > T && shareAt(next) * PARTS <= ready) {
      // Never ahead of the physics.
      T = next;
      if (notice?.code === 'shaking') say(null);
      draw();
      if (T >= END) preparePicture();
    } else if (
      film.source === 'file' &&
      (!notice || notice.code === 'shaking')
    ) {
      const done = film.arrived.filter(Boolean).length;
      say({ code: 'shaking', ready: done, parts: PARTS });
    }
  }

  function tick(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (showing && !held && !failed && T < END) advance(showing, now, dt);
    // New grains can arrive while the film waits or after it ends.
    if (dust?.hasPaper) {
      if (!grainOf[look.paper]) draw();
      else dust.show(shareAt(T), look);
    }
    frame = requestAnimationFrame(tick);
  }

  function play(next: Showing, from = 0) {
    showing = next;
    failed = false;
    flowing = false;
    restart(from);
  }

  function restart(from = 0) {
    T = from;
    held = false;
    toEnd = matchMedia('(prefers-reduced-motion: reduce)').matches;
    dropPicture();
    draw();
  }

  function dropPicture() {
    picture = null;
    pictureNumber++;
    clearTimeout(pictureTimer);
  }

  function preparePicture() {
    dropPicture();
    if (showing?.source !== 'file' || T < END) return;
    pictureTimer = window.setTimeout(() => {
      const number = pictureNumber;
      void makePicture().then((file) => {
        // The visitor may have changed the look while the file was made.
        if (number === pictureNumber) picture = file;
      });
    }, 200);
  }

  async function makePicture() {
    const grain = grainOf[look.paper];
    if (!showing || !dust || dust.isLost || !grain) return null;
    return drawPicture(showing.card, look, grain, dust);
  }

  function setUpDust() {
    try {
      dust = createDust(dustCanvas, {
        onError() {
          failed = noPaint = true;
          say({ code: 'no-paint' });
        },
        onContext() {
          report();
          if (!dust?.isLost) preparePicture();
        },
      });
    } catch {
      say({ code: 'no-webgl' });
    }
  }

  async function playSample() {
    try {
      const { card, parts } = await loadSample(signal);
      if (signal.aborted || showing || !dust || noPaint) return;
      dust.start(0.3, 1);
      parts.forEach((part, i) => dust?.part(i, part));
      // Skips the empty start.
      play({ source: 'sample', card, arrived: parts.map(() => 1) }, 1.8);
    } catch (error) {
      if (signal.aborted) return;
      console.error(error);
      if (!showing) say({ code: 'no-sample' });
    }
  }

  function playRun(run: Run) {
    if (!dust) return;
    dust.start(share(run.seconds), strength(run));
    const next: Showing = { source: 'file', card: run.card, arrived: [] };
    shaker.start(
      run,
      (index, part) => {
        if (showing !== next) return; // a late part of an older run
        next.arrived[index] = performance.now();
        dust?.part(index, part);
      },
      (error) => {
        console.error(error);
        if (showing !== next) return;
        failed = true;
        say({ code: 'no-physics' });
      },
    );
    say(null);
    play(next);
  }

  setUpDust();
  resize(); // the sheet is there before anything else
  addEventListener('resize', resize, { signal });
  const write = () => {
    if (signal.aborted) return;
    hasFont = true;
    draw();
  };
  // With no hand font, the numbers are in the next font of the list.
  document.fonts.load('500 20px Hand').then(write, write);
  frame = requestAnimationFrame(tick);
  if (dust) void playSample();

  return {
    setLook(next: Look) {
      if (next === look) return;
      look = next;
      draw();
      preparePicture();
    },
    warm() {
      if (dust) shaker.warm();
    },
    /** The film on the sheet plays on until the new file is read. */
    async open(file: File) {
      if (!dust || noPaint) return;
      const number = ++openNumber;
      const isOld = () => signal.aborted || number !== openNumber;
      say({ code: 'reading' });
      try {
        const { readRun, RunError } = await import('./fit.ts');
        try {
          const run = await readRun(file);
          if (!isOld()) playRun(run);
        } catch (error) {
          if (isOld()) return;
          if (!(error instanceof RunError)) throw error;
          say({ code: 'file-problem', problem: error.problem });
        }
      } catch (error) {
        console.error(error);
        if (!isOld()) say({ code: 'file-problem', problem: 'unreadable' });
      }
    },
    replay() {
      if (notice?.code === 'file-problem') say(null);
      restart();
    },
    toggleHold() {
      held = !held;
      draw();
    },
    skip() {
      held = false;
      toEnd = true;
      report();
    },
    async keep() {
      const file = picture ?? (await makePicture());
      if (file) await keepFile(file);
    },
    stop() {
      life.abort();
      cancelAnimationFrame(frame);
      dropPicture();
      shaker.stop();
      dust?.stop();
    },
  };
}
